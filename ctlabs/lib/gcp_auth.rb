# -----------------------------------------------------------------------------
# File    : ctlabs/lib/gcp_auth.rb
# Purpose : Single dispatch point for GCP OAuth2 token acquisition, used by
#           every place that execs into the ansible/ctrl container to run
#           Terraform or gcloud (terraform apply, background auto-provision,
#           interactive terminal). Supports multiple `terraform.auth.method`
#           values so new GCP auth methods only need to be added here:
#             - "vault" : Vault GCP secrets engine (dynamic/static-account
#                         tokens), via VaultAuth.get_gcp_token.
#             - "wif"   : Workload Identity Federation. Vault signs a short-
#                         lived OIDC identity token, which is exchanged
#                         directly with Google's STS endpoint and then used
#                         to impersonate a target service account. No
#                         service-account key is ever stored in Vault or GCP,
#                         and no gcloud/SDK install is required - just three
#                         plain HTTPS calls.
# -----------------------------------------------------------------------------
require 'net/http'
require 'uri'
require 'json'
require 'openssl'
require 'time'
require 'yaml'
require 'securerandom'
require 'base64'
require 'fileutils'
require_relative 'vault_auth'

class GcpAuth
  DEFAULT_VAULT_ROLESET = 'terraform-runner'
  GCP_SCOPE             = 'https://www.googleapis.com/auth/cloud-platform'
  ENV_DIR_NAME          = (ENV['CTLABS_ENV_DIR'] || ENV['CTLABS_ENV_DIR_NAME'] || '.ctlabs_env').to_s.sub(%r{\A/+}, '')
  OAUTH_FILE            = '/var/lib/ctlabs/controller/gcp_oauth.json'
  GOOGLE_AUTH_URL       = 'https://accounts.google.com/o/oauth2/v2/auth'
  GOOGLE_TOKEN_URL      = 'https://oauth2.googleapis.com/token'
  GOOGLE_USERINFO_URL   = 'https://openidconnect.googleapis.com/v1/userinfo'
  OAUTH_SCOPES          = [GCP_SCOPE, 'openid', 'email'].freeze

  def self.env_dir_name
    ENV_DIR_NAME
  end

  def self.resolve_home_for(target_container: nil, target_user: nil)
    if target_user && !target_user.to_s.strip.empty?
      u = target_user.to_s.strip
      return u == 'root' ? '/root' : "/home/#{u}"
    end

    if target_container && !target_container.to_s.strip.empty?
      ctr = target_container.to_s.strip
      return '/root' if ctr == 'ctl-ctrl'

      engine = system('command -v podman >/dev/null 2>&1') ? 'podman' : 'docker'
      begin
        out = `#{engine} exec #{ctr} sh -c 'echo -n "$HOME"' 2>/dev/null`.to_s.strip
        return out if out.start_with?('/') && !out.include?(' ')
      rescue
      end
    end

    '/home/ansible'
  end

  # tf_cfg    : the node's `terraform` config hash (reads tf_cfg['auth'], with
  #             a fallback to the legacy tf_cfg['vault'] shape).
  # vault_ctx : { addr:, token: } - the caller's already-authenticated Vault session.
  # scope     : 'lab' (default) or 'ctl' - which automation profile set
  #             terraform.profile names resolve against.
  #
  # Returns the env vars to inject into the container, or {} when this node
  # has no GCP auth configured at all.
  def self.env_vars(tf_cfg, vault_ctx = nil, scope: 'lab', repo_dir_ctl: nil, target_container: nil, target_user: nil)
    auth_cfg = resolve_auth_cfg(tf_cfg, scope: scope)
    return {} unless auth_cfg

    # Method: env (Environment variables, e.g. GOOGLE_APPLICATION_CREDENTIALS)
    if auth_cfg['method'] == 'env'
      vars = {}
      cred_file = auth_cfg['credentials_file'].to_s.strip
      unless cred_file.empty?
        # Determine in-container terraform root dir
        tf_repo = repo_dir_ctl || tf_cfg['root_dir_ctl']
        if tf_repo.to_s.empty?
          tf_repo_host = tf_cfg['root_dir'].to_s.strip
          tf_repo = if tf_repo_host.empty? || tf_repo_host == '/root/ctlabs-terraform'
                      '/srv/ctlabs/ctlabs-terraform'
                    elsif tf_repo_host.start_with?('/srv/ctlabs/')
                      tf_repo_host
                    else
                      tf_repo_host
                    end
        end

        # Resolve path: ~/ points to in-container user's home (/home/ansible or /root),
        # absolute paths stay absolute, relative paths resolve against repo root
        if cred_file.start_with?('~/')
          user_home = resolve_home_for(target_container: target_container, target_user: target_user)
          resolved_path = cred_file.sub(%r{\A~/}, "#{user_home}/")
        elsif cred_file.start_with?('/')
          resolved_path = cred_file
        else
          resolved_path = "#{tf_repo}/#{cred_file}"
        end
        vars['GOOGLE_APPLICATION_CREDENTIALS'] = resolved_path
      end

      project = auth_cfg['project'].to_s.strip
      unless project.empty?
        vars['GOOGLE_CLOUD_PROJECT'] = project
        vars['CLOUDSDK_CORE_PROJECT'] = project
      end

      extra = auth_cfg['extra_vars']
      if extra.is_a?(Array)
        extra.each do |line|
          k, v = line.to_s.split('=', 2)
          vars[k.strip] = v.to_s.strip if k && !k.strip.empty?
        end
      elsif extra.is_a?(Hash)
        extra.each { |k, v| vars[k.to_s.strip] = v.to_s.strip unless k.to_s.strip.empty? }
      elsif extra.is_a?(String)
        extra.split(/\r?\n/).each do |line|
          k, v = line.to_s.split('=', 2)
          vars[k.strip] = v.to_s.strip if k && !k.strip.empty?
        end
      end

      return vars
    end

    if auth_cfg['method'] == 'oauth'
      token = fetch_oauth_token(auth_cfg)
      vars  = { 'GOOGLE_OAUTH_ACCESS_TOKEN' => token, 'CLOUDSDK_AUTH_ACCESS_TOKEN' => token }
      project = auth_cfg['project'].to_s.strip
      project = oauth_store_read['project'].to_s.strip if project.empty?
      unless project.empty?
        vars['GOOGLE_CLOUD_PROJECT']  = project
        vars['CLOUDSDK_CORE_PROJECT'] = project
      end
      return vars
    end

    token = fetch_token(tf_cfg, vault_ctx, scope: scope)
    return {} unless token
    { 'GOOGLE_OAUTH_ACCESS_TOKEN' => token, 'CLOUDSDK_AUTH_ACCESS_TOKEN' => token }
  end

  def self.fetch_token(tf_cfg, vault_ctx, scope: 'lab')
    auth_cfg = resolve_auth_cfg(tf_cfg, scope: scope)
    return nil unless auth_cfg
    return nil if auth_cfg['method'] == 'env'
    return fetch_oauth_token(auth_cfg) if auth_cfg['method'] == 'oauth'

    vault_ctx ||= {}
    raise "Missing Vault Token for GCP Authentication." if vault_ctx[:token].to_s.empty?

    case auth_cfg['method']
    when 'wif'
      fetch_wif_token(auth_cfg, vault_ctx)
    else
      fetch_vault_token(auth_cfg, vault_ctx)
    end
  end

  # Normalizes the inline `terraform.auth` block, a named `terraform.profile`
  # (looked up in automation/<scope>/terraform_profiles.yml, all-or-nothing - a
  # profile is never merged with inline auth), and the legacy `terraform.vault`
  # block into one { 'method' => ..., ... } hash (or nil if GCP auth isn't
  # configured for this node).
  def self.resolve_auth_cfg(tf_cfg, scope: 'lab')
    tf_cfg = tf_cfg || {}

    auth = tf_cfg['auth']
    if auth && !auth.empty?
      method = auth['method'].to_s.strip
      return nil if method.empty?
      return auth.merge('method' => method)
    end

    profile_name = tf_cfg['profile'].to_s.strip
    unless profile_name.empty?
      profile = load_terraform_profile(profile_name, scope: scope)
      raise "Terraform auth profile '#{profile_name}' not found" unless profile
      method = profile['method'].to_s.strip
      return nil if method.empty?
      return profile.merge('method' => method)
    end

    legacy_vault = tf_cfg['vault']
    if legacy_vault && !legacy_vault['project'].to_s.strip.empty?
      return legacy_vault.merge('method' => 'vault')
    end

    # Fallback: if no per-lab auth is configured, use active global Google OAuth session when signed in.
    return { 'method' => 'oauth' } if oauth_status[:signed_in]
    nil
  end

  def self.load_terraform_profile(name, scope: 'lab')
    path = Automation.automation_profiles_path(scope, 'terraform_profiles.yml')
    return nil unless File.file?(path)
    profiles = YAML.load_file(path)['profiles'] || {}
    profiles[name]
  end

  # ------------------------------------------------------------------------
  # Method: vault (GCP secrets engine)
  # ------------------------------------------------------------------------
  def self.fetch_vault_token(cfg, vault_ctx)
    project = cfg['project'].to_s.strip
    return nil if project.empty?

    roleset = cfg['roleset'].to_s.strip
    roleset = DEFAULT_VAULT_ROLESET if roleset.empty?

    VaultAuth.get_gcp_token(vault_ctx[:addr], vault_ctx[:token], project, roleset)
  end

  # ------------------------------------------------------------------------
  # Method: wif (Workload Identity Federation via Vault OIDC identity tokens)
  # ------------------------------------------------------------------------
  def self.fetch_wif_token(cfg, vault_ctx)
    vault_role = cfg['vault_role'].to_s.strip
    audience   = cfg['audience'].to_s.strip
    sa_email   = cfg['service_account'].to_s.strip
    scopes     = Array(cfg['scopes']).map(&:to_s).map(&:strip).reject(&:empty?)
    scopes     = [GCP_SCOPE] if scopes.empty?

    if vault_role.empty? || audience.empty? || sa_email.empty?
      raise "WIF auth requires vault_role, audience and service_account to be set."
    end

    @wif_cache ||= {}
    cache_key = "#{vault_ctx[:addr]}_#{vault_role}_#{audience}_#{sa_email}_#{scopes.join(',')}"
    cached = @wif_cache[cache_key]
    return cached[:token] if cached && cached[:expires_at] > Time.now.to_i

    oidc_token      = fetch_vault_oidc_token(vault_ctx[:addr], vault_ctx[:token], vault_role)
    federated_token = exchange_for_federated_token(audience, oidc_token)
    access_token, expires_in = generate_access_token(sa_email, federated_token, scopes)

    safe_ttl = [expires_in - 60, 60].max
    @wif_cache[cache_key] = {
      token: access_token,
      expires_at: Time.now.to_i + safe_ttl,
      addr: vault_ctx[:addr],
      vault_role: vault_role,
      audience: audience,
      service_account: sa_email,
      scopes: scopes
    }
    access_token
  end

  # Returns all currently cached and valid WIF tokens for a specific Vault
  # server (mirrors VaultAuth.get_active_gcp_tokens)
  def self.get_active_tokens(addr)
    @wif_cache ||= {}
    now = Time.now.to_i
    @wif_cache.values.select { |c| c[:addr] == addr && c[:expires_at] > now }
  end

  # 1. Ask Vault to sign a short-lived OIDC identity token for `role`.
  #    (Built into Vault's core identity/oidc engine - no GCP credential of
  #    any kind is stored in Vault for this method.)
  def self.fetch_vault_oidc_token(addr, vault_token, role)
    uri = URI.parse("#{addr.sub(/\/$/, '')}/v1/identity/oidc/token/#{role}")
    http = Net::HTTP.new(uri.host, uri.port)
    if uri.scheme == 'https'
      http.use_ssl = true
      http.verify_mode = OpenSSL::SSL::VERIFY_NONE
    end

    request = Net::HTTP::Get.new(uri.request_uri)
    request['X-Vault-Token'] = vault_token
    response = http.request(request)
    data = JSON.parse(response.body)

    unless response.is_a?(Net::HTTPSuccess) && data.dig('data', 'token')
      error_msg = data['errors'] ? data['errors'].join(', ') : response.message
      raise "Vault OIDC Error: #{error_msg}"
    end
    data['data']['token']
  end

  # 2. Exchange the Vault-signed JWT for a federated GCP token via GCP's STS
  #    token-exchange endpoint. Google trusts Vault's signature directly (the
  #    Workload Identity Pool provider is configured with Vault as issuer),
  #    so this is a plain HTTPS call - no gcloud/SDK required.
  def self.exchange_for_federated_token(audience, subject_jwt)
    uri = URI.parse('https://sts.googleapis.com/v1/token')
    http = Net::HTTP.new(uri.host, uri.port)
    http.use_ssl = true

    request = Net::HTTP::Post.new(uri.request_uri, { 'Content-Type' => 'application/json' })
    request.body = {
      audience:           audience,
      grantType:          'urn:ietf:params:oauth:grant-type:token-exchange',
      requestedTokenType: 'urn:ietf:params:oauth:token-type:access_token',
      scope:              GCP_SCOPE,
      subjectTokenType:   'urn:ietf:params:oauth:token-type:jwt',
      subjectToken:       subject_jwt
    }.to_json

    response = http.request(request)
    data = JSON.parse(response.body)

    unless response.is_a?(Net::HTTPSuccess) && data['access_token']
      raise "GCP STS Token Exchange Error: #{data['error_description'] || data['error'] || response.message}"
    end
    data['access_token']
  end

  # 3. Impersonate the target service account with the federated token to
  #    obtain a normal OAuth2 access token scoped to that SA's IAM roles.
  #    The service account itself lives only in GCP - no key is ever created.
  #    `scopes` controls what the FINAL token can actually be used for (e.g.
  #    Workspace APIs like Sheets/Drive) - note this only grants access to
  #    Workspace resources explicitly shared with the SA's own email, NOT
  #    domain-wide access to any user's data (that's a separate, unrelated
  #    Domain-Wide Delegation flow that doesn't compose with WIF this way).
  def self.generate_access_token(sa_email, federated_token, scopes = [GCP_SCOPE])
    uri = URI.parse("https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/#{sa_email}:generateAccessToken")
    http = Net::HTTP.new(uri.host, uri.port)
    http.use_ssl = true

    request = Net::HTTP::Post.new(uri.request_uri, {
      'Content-Type'  => 'application/json',
      'Authorization' => "Bearer #{federated_token}"
    })
    request.body = { scope: scopes }.to_json

    response = http.request(request)
    data = JSON.parse(response.body)

    unless response.is_a?(Net::HTTPSuccess) && data['accessToken']
      error_msg = data.dig('error', 'message') || response.message
      raise "GCP IAM Credentials Error: #{error_msg}"
    end

    expires_in = begin
      data['expireTime'] ? [(Time.parse(data['expireTime']) - Time.now).to_i, 60].max : 3600
    rescue
      3600
    end

    [data['accessToken'], expires_in]
  end

  # Safely wipe cached WIF tokens for a Vault address (mirrors VaultAuth.clear_gcp_cache)
  def self.clear_wif_cache(addr)
    @wif_cache ||= {}
    @wif_cache.reject! { |key, _| key.start_with?("#{addr}_") }
  end

  # ------------------------------------------------------------------------
  # Method: oauth (Google OAuth2 Authorization Code + PKCE, no gcloud SDK)
  # ------------------------------------------------------------------------
  def self.oauth_store_read
    return {} unless File.file?(OAUTH_FILE)
    JSON.parse(File.read(OAUTH_FILE))
  rescue
    {}
  end

  def self.oauth_store_write(data)
    FileUtils.mkdir_p(File.dirname(OAUTH_FILE))
    File.write(OAUTH_FILE, JSON.pretty_generate(data))
    File.chmod(0o600, OAUTH_FILE)
    data
  end

  def self.oauth_status(verify: false)
    store = oauth_store_read
    has_refresh = !store['refresh_token'].to_s.empty?
    has_access  = !store['access_token'].to_s.empty? && store['expires_at'].to_i > Time.now.to_i + 60
    error_msg   = nil
    expired     = false

    if verify && has_refresh && !has_access
      begin
        fetch_oauth_token
        store = oauth_store_read
        has_refresh = !store['refresh_token'].to_s.empty?
        has_access  = !store['access_token'].to_s.empty? && store['expires_at'].to_i > Time.now.to_i
      rescue => e
        store = oauth_store_read
        has_refresh = !store['refresh_token'].to_s.empty?
        has_access  = false
        expired     = true
        error_msg   = e.message
      end
    end

    {
      signed_in:     has_refresh || has_access,
      expired:       expired,
      error:         error_msg,
      email:         store['email'].to_s,
      project:       store['project'].to_s,
      client_id:     store['client_id'].to_s,
      client_secret_set: !store['client_secret'].to_s.empty?,
      redirect_uri:  store['redirect_uri'].to_s,
      expires_at:    store['expires_at'].to_i
    }
  end

  def self.oauth_start(client_id:, redirect_uri:, client_secret: nil, project: nil)
    store = oauth_store_read
    cid   = client_id.to_s.strip
    cid   = store['client_id'].to_s.strip if cid.empty?
    raise 'OAuth Client ID is required.' if cid.empty?

    ruri  = redirect_uri.to_s.strip
    raise 'Redirect URI is required.' if ruri.empty?

    csec  = client_secret.to_s.strip
    csec  = store['client_secret'].to_s.strip if csec.empty?

    proj  = project.to_s.strip
    proj  = store['project'].to_s.strip if proj.empty?

    store['client_id']     = cid
    store['client_secret'] = csec unless csec.empty?
    store['redirect_uri']  = ruri
    store['project']       = proj unless proj.empty?
    oauth_store_write(store)

    verifier  = SecureRandom.urlsafe_base64(48)
    challenge = Base64.urlsafe_encode64(OpenSSL::Digest::SHA256.digest(verifier), padding: false)
    state     = SecureRandom.hex(24)

    @oauth_pending ||= {}
    now = Time.now.to_i
    @oauth_pending.reject! { |_, v| now - v[:created_at] > 900 }
    @oauth_pending[state] = {
      state:         state,
      code_verifier: verifier,
      client_id:     cid,
      client_secret: csec,
      redirect_uri:  ruri,
      project:       proj,
      created_at:    now
    }

    query = URI.encode_www_form(
      client_id:             cid,
      redirect_uri:          ruri,
      response_type:         'code',
      scope:                 OAUTH_SCOPES.join(' '),
      access_type:           'offline',
      prompt:                'consent',
      code_challenge:        challenge,
      code_challenge_method: 'S256',
      state:                 state
    )
    { auth_url: "#{GOOGLE_AUTH_URL}?#{query}", state: state }
  end

  def self.oauth_exchange(code_or_url:, state: nil)
    raw = code_or_url.to_s.strip
    raise 'Authorization code or callback URL is required.' if raw.empty?

    code = raw
    parsed_state = state.to_s.strip
    if raw.start_with?('http://', 'https://') || raw.include?('code=')
      query_str = raw.include?('?') ? raw.split('?', 2).last : raw
      params = URI.decode_www_form(query_str).to_h
      raise "Google OAuth error: #{params['error']}" if params['error'] && !params['error'].empty?
      code = params['code'].to_s.strip
      parsed_state = params['state'].to_s.strip if parsed_state.empty? && params['state']
    end
    raise 'Authorization code not found.' if code.empty?

    @oauth_pending ||= {}
    pending = if !parsed_state.empty?
                @oauth_pending.delete(parsed_state)
              else
                last_k = @oauth_pending.keys.last
                last_k ? @oauth_pending.delete(last_k) : nil
              end
    raise 'OAuth session expired or invalid state. Please click Sign in with Google again.' unless pending

    form = {
      'grant_type'    => 'authorization_code',
      'code'          => code,
      'client_id'     => pending[:client_id],
      'redirect_uri'  => pending[:redirect_uri],
      'code_verifier' => pending[:code_verifier]
    }
    form['client_secret'] = pending[:client_secret] unless pending[:client_secret].to_s.empty?

    data = oauth_token_request(form)
    store = oauth_store_read
    store['client_id']     = pending[:client_id]
    store['client_secret'] = pending[:client_secret] unless pending[:client_secret].to_s.empty?
    store['redirect_uri']  = pending[:redirect_uri]
    store['project']       = pending[:project] unless pending[:project].to_s.empty?
    store['access_token']  = data['access_token']
    store['refresh_token'] = data['refresh_token'] if data['refresh_token'] && !data['refresh_token'].empty?
    store['expires_at']    = Time.now.to_i + [data['expires_in'].to_i, 60].max
    email = fetch_oauth_email(data['access_token'], data['id_token'])
    store['email'] = email unless email.to_s.empty?
    oauth_store_write(store)
    oauth_status
  end

  def self.oauth_logout
    store = oauth_store_read
    %w[access_token refresh_token expires_at email].each { |k| store.delete(k) }
    oauth_store_write(store)
    oauth_status
  end

  def self.fetch_oauth_token(_cfg = {})
    store = oauth_store_read
    now   = Time.now.to_i
    if !store['access_token'].to_s.empty? && store['expires_at'].to_i > now + 60
      return store['access_token']
    end

    refresh_token = store['refresh_token'].to_s.strip
    client_id     = store['client_id'].to_s.strip
    if refresh_token.empty? || client_id.empty?
      raise 'Google OAuth not signed in. Sign in via Control-Plane / Terraform GCP Auth.'
    end

    form = {
      'grant_type'    => 'refresh_token',
      'refresh_token' => refresh_token,
      'client_id'     => client_id
    }
    form['client_secret'] = store['client_secret'] unless store['client_secret'].to_s.empty?

    begin
      data = oauth_token_request(form)
    rescue => e
      if e.message =~ /invalid_rapt|invalid_grant|reauth|expired|revoked/i
        oauth_logout
        raise "Google OAuth session expired (#{e.message}). Please sign in again via Auth -> Google Cloud (OAuth)."
      end
      raise
    end
    store['access_token'] = data['access_token']
    store['expires_at']   = Time.now.to_i + [data['expires_in'].to_i, 60].max
    oauth_store_write(store)
    store['access_token']
  end

  def self.oauth_token_request(form)
    uri  = URI.parse(GOOGLE_TOKEN_URL)
    http = Net::HTTP.new(uri.host, uri.port)
    http.use_ssl = true
    req = Net::HTTP::Post.new(uri.request_uri)
    req.set_form_data(form)
    res  = http.request(req)
    data = JSON.parse(res.body)
    unless res.is_a?(Net::HTTPSuccess) && data['access_token']
      err = data['error_description'] || data['error'] || res.message
      raise "Google OAuth Token Error: #{err}"
    end
    data
  end

  def self.fetch_oauth_email(access_token, id_token = nil)
    if id_token && id_token.split('.').size >= 2
      begin
        payload = JSON.parse(Base64.urlsafe_decode64(id_token.split('.')[1] + '==='))
        return payload['email'].to_s if payload['email']
      rescue
      end
    end

    uri  = URI.parse(GOOGLE_USERINFO_URL)
    http = Net::HTTP.new(uri.host, uri.port)
    http.use_ssl = true
    req = Net::HTTP::Get.new(uri.request_uri, { 'Authorization' => "Bearer #{access_token}" })
    res = http.request(req)
    return '' unless res.is_a?(Net::HTTPSuccess)
    JSON.parse(res.body)['email'].to_s
  rescue
    ''
  end
end
