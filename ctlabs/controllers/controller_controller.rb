# -----------------------------------------------------------------------------
# File        : ctlabs/controllers/controller_controller.rb
# Description : WebUI routes for the GLOBAL control plane (ctl-ctrl + ctl-* plane).
#
#               The controller is not a lab, so none of the /labs/* routes apply.
#               Instead of duplicating the Ansible/Terraform editor modal + JS,
#               the lab-scoped endpoints under /labs/<x>/ansible|terraform are
#               mirrored here under /controller/... backed by the controller's
#               overlay store (see Controller.overlays). Playbook/terraform runs
#               go through Controller#lab (a standalone Lab view of the plane).
# License     : MIT License
# -----------------------------------------------------------------------------

class ControllerController < BaseController
  # ===================================================
  # Control-plane lifecycle (up / down)
  # ===================================================

  post '/controller/execute' do
    action = params[:action].to_s.strip
    halt 400, 'Invalid action' unless %w[up down].include?(action)

    if action == 'up'
      halt 400, 'Control-plane is already running.' if Controller.running?
    else
      if !Controller.running? && Controller.plane_containers.empty?
        halt 400, 'Control-plane is not running.'
      end
    end

    log     = LabLog.for_lab(lab_name: 'controller', action: action)
    v_token = session[:vault_token]
    v_addr  = session[:vault_addr]

    Thread.new do
      begin
        ctl = Controller.new(log: log)
        if action == 'up'
          ctl.up(v_token, v_addr)
          log.info '--- Control-Plane UP completed ---'
        else
          ctl.down
          log.info '--- Control-Plane DOWN completed ---'
        end
        log.info '--- Operation finished ---'
      rescue => e
        log.info "ERROR: #{e.message}"
        log.info e.backtrace.join("\n")
      ensure
        log.close
      end
    end

    log_id = register_log(log.path)
    redirect "/logs?id=#{log_id}"
  end

  # ===================================================
  # GCP OAuth2 (browser sign-in, zero gcloud SDK)
  # ===================================================

  get '/controller/gcp/oauth/status' do
    content_type :json
    verify = %w[1 true yes].include?(params[:verify].to_s.downcase)
    GcpAuth.oauth_status(verify: verify).to_json
  end

  post '/controller/gcp/oauth/start' do
    content_type :json
    begin
      res = GcpAuth.oauth_start(
        client_id:     params[:client_id],
        client_secret: params[:client_secret],
        redirect_uri:  params[:redirect_uri],
        project:       params[:project]
      )
      { success: true, auth_url: res[:auth_url], state: res[:state] }.to_json
    rescue => e
      status 400
      { success: false, error: e.message }.to_json
    end
  end

  get '/controller/gcp/oauth/callback' do
    content_type :html
    if params[:error] && !params[:error].to_s.empty?
      err = ERB::Util.h(params[:error].to_s)
      return "<!doctype html><html><body style='background:#0f172a;color:#f87171;font-family:sans-serif;padding:24px;'>" \
             "<h3>Google OAuth Failed</h3><p>#{err}</p></body></html>"
    end

    begin
      status_data = GcpAuth.oauth_exchange(code_or_url: params[:code], state: params[:state])
      payload_json = status_data.to_json.gsub('</', '<\\/')
      <<~HTML
        <!doctype html>
        <html>
        <body style="background:#0f172a;color:#e2e8f0;font-family:sans-serif;padding:24px;">
          <h3 style="color:#10b981;">Google OAuth Sign-In Complete</h3>
          <p>Signed in as <strong>#{ERB::Util.h(status_data[:email].to_s)}</strong>. You can close this window.</p>
          <script>
            try {
              if (window.opener) {
                window.opener.postMessage({ type: 'ctlabs_gcp_oauth_done', status: #{payload_json} }, '*');
              }
            } catch (e) {}
            setTimeout(function() { window.close(); }, 600);
          </script>
        </body>
        </html>
      HTML
    rescue => e
      status 400
      "<!doctype html><html><body style='background:#0f172a;color:#f87171;font-family:sans-serif;padding:24px;'>" \
      "<h3>Google OAuth Exchange Failed</h3><p>#{ERB::Util.h(e.message)}</p></body></html>"
    end
  end

  post '/controller/gcp/oauth/exchange' do
    content_type :json
    begin
      status_data = GcpAuth.oauth_exchange(code_or_url: params[:code_or_url], state: params[:state])
      { success: true, status: status_data }.to_json
    rescue => e
      status 400
      { success: false, error: e.message }.to_json
    end
  end

  post '/controller/gcp/oauth/logout' do
    content_type :json
    begin
      status_data = GcpAuth.oauth_logout
      { success: true, status: status_data }.to_json
    rescue => e
      status 400
      { success: false, error: e.message }.to_json
    end
  end

  # ===================================================
  # Control-plane nodes + exposed services
  # ===================================================

  post '/controller/nodes' do
    content_type :json
    begin
      node = Controller.add_node(params[:name], {
        'type' => params[:type],
        'ipv4' => params[:ipv4],
        'kind' => params[:kind]
      })
      msg = "Control-plane node '#{params[:name]}' added."
      msg << ' Restart the controller to apply (ctlabs.rb --controller=up).' if Controller.running?
      { success: true, message: msg, node: node }.to_json
    rescue => e
      status 400
      { success: false, error: e.message }.to_json
    end
  end

  post '/controller/nodes/delete' do
    content_type :json
    begin
      if Controller.remove_node(params[:name])
        msg = "Control-plane node '#{params[:name]}' removed."
        msg << ' Restart the controller to apply.' if Controller.running?
        { success: true, message: msg }.to_json
      else
        { success: false, error: "Node '#{params[:name]}' is a built-in control-plane node and cannot be removed." }.to_json
      end
    rescue => e
      status 400
      { success: false, error: e.message }.to_json
    end
  end

  post '/controller/services' do
    content_type :json
    begin
      svc = Controller.add_service(params[:node], params[:external_port], params[:internal_port], (params[:protocol] || 'tcp'), params[:name])
      applied = live_apply_services
      { success: true, service: svc,
        message: applied ? "Service #{svc[:node]}:#{svc[:ext]} -> #{svc[:int]}/#{svc[:proto]} added."
                         : "Service added. It takes effect on the next controller start." }.to_json
    rescue => e
      status 400
      { success: false, error: e.message }.to_json
    end
  end

  post '/controller/services/delete' do
    content_type :json
    begin
      node = params[:node].to_s
      ext  = params[:ext].to_i
      int  = params[:int].to_i
      proto = (params[:proto] || 'tcp').to_s.downcase

      # Best-effort live teardown first (no-op if not installed / controller down).
      begin
        Controller.new.lab.del_adhoc_dnat(node, ext, int, proto) if Controller.running?
      rescue => e
        content_type :json
        # continue: the overlay entry is still removed below
      end

      if Controller.remove_service(node, ext, proto)
        { success: true, message: 'Service removed.' }.to_json
      else
        { success: false, error: "Service #{node}:#{ext}/#{proto} is built-in and cannot be removed." }.to_json
      end
    rescue => e
      status 400
      { success: false, error: e.message }.to_json
    end
  end

  # ===================================================
  # DIRECTORIES & REPOSITORIES (controller-scoped)
  # ===================================================

  get '/controller/directories' do
    content_type :json
    AutomationService.container_directories(params[:path], container: controller_container).to_json
  rescue => e
    status 400
    { success: false, error: e.message }.to_json
  end

  get '/controller/repositories' do
    content_type :json
    AutomationService.container_repositories(container: controller_container).to_json
  rescue => e
    status 400
    { error: e.message }.to_json
  end

  # ===================================================
  # ANSIBLE (controller-scoped)
  # ===================================================

  get '/controller/ansible/config' do
    content_type :json
    begin
      play      = Controller.controller_play
      setup_yaml = (play['setup'] || {}).to_yaml.sub(/\A---\s*\n/, '')
      { json: { play: play, setup_yaml: setup_yaml, hosts: ['ctl-ctrl', 'localhost'] } }.to_json
    rescue => e
      status 400
      { error: e.message }.to_json
    end
  end

  get '/controller/ansible/file' do
    content_type :json
    filepath = params[:path].to_s.strip
    halt 400, { error: 'Invalid path' }.to_json if filepath.empty? || filepath.include?('..') || filepath.start_with?('/')
    root_dir = params[:root_dir].to_s.strip
    begin
      { content: AutomationService.read_ansible_file(filepath, root_dir.empty? ? nil : root_dir, container: controller_container) }.to_json
    rescue => e
      status 400
      { error: e.message }.to_json
    end
  end

  get '/controller/ansible/tree' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    AutomationService.ansible_tree(root_dir.empty? ? nil : root_dir, container: controller_container).to_json
  rescue => e
    status 400
    { error: e.message }.to_json
  end

  get '/controller/ansible/profiles' do
    content_type :json
    AutomationService.read_profile_files.to_json
  rescue => e
    status 400
    { error: e.message }.to_json
  end

  post '/controller/ansible/file/delete' do
    content_type :json
    filepath = params[:filepath].to_s.strip
    halt 400, { error: 'Invalid path' }.to_json if filepath.empty? || filepath.include?('..') || filepath.start_with?('/')
    root_dir = params[:root_dir].to_s.strip
    AutomationService.delete_ansible_file(filepath, root_dir.empty? ? nil : root_dir, container: controller_container)
    { success: true }.to_json
  rescue => e
    status 400
    { error: e.message }.to_json
  end

  post '/controller/ansible/edit' do
    content_type :json
    begin
      play_cfg = Controller.controller_play
      play_cfg = {} unless play_cfg.is_a?(Hash)

      # Workspaces support
      if params[:workspaces] && !params[:workspaces].to_s.strip.empty?
        begin
          parsed_ws = JSON.parse(params[:workspaces])
          play_cfg['workspaces'] = parsed_ws if parsed_ws.is_a?(Hash)
        rescue => _e
        end
      end

      active_ws = params[:workspace].to_s.strip
      active_ws = 'default' if active_ws.empty?
      play_cfg['workspace'] = active_ws

      play_cfg['workspaces'] ||= {}
      play_cfg['workspaces'][active_ws] ||= {}
      ws_obj = play_cfg['workspaces'][active_ws]

      params[:root_dir].to_s.strip.empty? ? ws_obj.delete('root_dir') : ws_obj['root_dir'] = params[:root_dir].strip
      params[:book].to_s.strip.empty? ? ws_obj.delete('book') : ws_obj['book'] = params[:book].strip

      if params[:inv] && !params[:inv].to_s.strip.empty?
        inv_list = params[:inv].to_s.split(/[,\n]+/).map(&:strip).reject(&:empty?)
        ws_obj['inv'] = inv_list.length > 1 ? inv_list : (inv_list.first || '')
      else
        ws_obj.delete('inv')
      end

      if params[:custom_inv] && !params[:custom_inv].to_s.strip.empty?
        ws_obj['custom_inv'] = params[:custom_inv].to_s.strip
      else
        ws_obj.delete('custom_inv')
      end

      params[:limit].to_s.strip.empty? ? ws_obj.delete('limit') : ws_obj['limit'] = params[:limit].strip
      params[:extra_args].to_s.strip.empty? ? ws_obj.delete('extra_args') : ws_obj['extra_args'] = params[:extra_args].strip
      params[:commands].to_s.strip.empty? ? ws_obj.delete('commands') : ws_obj['commands'] = params[:commands].strip

      env_str = params[:env].to_s.strip
      env_str.empty? ? ws_obj.delete('env') : ws_obj['env'] = env_str.split(/\r?\n/).map(&:strip).reject(&:empty?)

      if params[:tags] && !params[:tags].to_s.strip.empty?
        ws_obj['tags'] = params[:tags].to_s.split(',').map(&:strip).reject(&:empty?)
      else
        ws_obj.delete('tags')
      end

      setup_str = params[:setup].to_s.strip
      if setup_str.empty?
        ws_obj.delete('setup')
      else
        parsed = YAML.safe_load(setup_str, aliases: true)
        raise 'must be a mapping of role -> config' unless parsed.is_a?(Hash)
        ws_obj['setup'] = parsed
      end

      # Mirror active workspace keys to top level of play_cfg for backwards compatibility
      ['root_dir', 'book', 'inv', 'custom_inv', 'tags', 'limit', 'extra_args', 'env', 'commands', 'setup'].each do |k|
        if ws_obj.key?(k)
          play_cfg[k] = ws_obj[k]
        else
          play_cfg.delete(k)
        end
      end

      Controller.update_controller_play(play_cfg)

      ans_files = JSON.parse(params[:ans_files] || '{}')
      AutomationService.write_ansible_files(ans_files, play_cfg['root_dir'], container: controller_container)

      profile_files = {}
      profile_files['play_profiles_ctl.yml']  = params[:play_profiles]  if params[:play_profiles]  && !params[:play_profiles].to_s.strip.empty?
      profile_files['setup_profiles_ctl.yml'] = params[:setup_profiles] if params[:setup_profiles] && !params[:setup_profiles].to_s.strip.empty?
      AutomationService.write_profile_files(profile_files) unless profile_files.empty?

      { success: true, message: 'Configuration and files updated successfully.' }.to_json
    rescue Exception => e
      status 400
      { success: false, error: "Backend error: #{e.message}" }.to_json
    end
  end

  # =========================================================================
  # GIT OPERATIONS FOR CONTROLLER ANSIBLE REPOSITORY
  # =========================================================================

  get '/controller/ansible/git/status' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    AutomationService.git_status(root_dir.empty? ? nil : root_dir, container: controller_container).to_json
  end

  post '/controller/ansible/git/commit' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    message = params[:message].to_s.strip
    AutomationService.git_commit(message, root_dir.empty? ? nil : root_dir, container: controller_container).to_json
  end

  post '/controller/ansible/git/pull' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    AutomationService.git_pull(root_dir.empty? ? nil : root_dir, container: controller_container).to_json
  end

  post '/controller/ansible/git/push' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    AutomationService.git_push(root_dir.empty? ? nil : root_dir, container: controller_container).to_json
  end

  get '/controller/ansible/git/history' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    limit = (params[:limit] || 30).to_i
    AutomationService.git_history(root_dir.empty? ? nil : root_dir, limit: limit, container: controller_container).to_json
  end

  get '/controller/ansible/git/branches' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    AutomationService.git_branches(root_dir.empty? ? nil : root_dir, container: controller_container).to_json
  end

  post '/controller/ansible/git/branch' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    branch = params[:branch].to_s.strip
    create = params[:create] == 'true' || params[:create] == true
    AutomationService.git_checkout(branch, root_dir.empty? ? nil : root_dir, create: create, container: controller_container).to_json
  end

  get '/controller/ansible/git/diff/:hash' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    hash = params[:hash].to_s.strip
    if hash == 'working' || hash == 'workdir'
      AutomationService.git_diff_working(root_dir.empty? ? nil : root_dir, container: controller_container).to_json
    else
      AutomationService.git_diff(hash, root_dir.empty? ? nil : root_dir, container: controller_container).to_json
    end
  end

  post '/controller/playbook' do
    content_type :json
    halt 400, { error: 'Controller is not running. Start it with ctlabs.rb --controller=up' }.to_json unless Controller.running?
    halt 400, { error: 'Playbook already running for the controller' }.to_json if Automation.playbook_running?(controller_lab_name)

    log_path = LabLog.for_lab(lab_name: 'controller', action: 'run').path
    initial_offset = (log_path && File.file?(log_path)) ? File.size(log_path) : 0
    playbook_lock = Automation.acquire_playbook_lock!(controller_lab_name)

    Thread.new do
      begin
        controller = Controller.new(log: LabLog.append_to(log_path))
        overrides = {}
        overrides['workspace']  = params[:workspace].strip if params[:workspace] && !params[:workspace].to_s.strip.empty?
        overrides['inv']        = params[:inv].strip if params[:inv] && !params[:inv].to_s.strip.empty?
        overrides['limit']      = params[:limit].to_s.strip if params.key?(:limit)
        if params.key?(:tags)
          overrides['tags']     = params[:tags].to_s.split(',').map(&:strip).reject(&:empty?)
        end
        overrides['book']       = params[:book].strip if params[:book] && !params[:book].to_s.strip.empty?
        overrides['commands']   = params[:commands].to_s.strip if params.key?(:commands)
        overrides['extra_args'] = params[:extra_args].to_s.strip if params.key?(:extra_args)

        run_arg = overrides.empty? ? nil : overrides
        trigger_label = (overrides['commands'] || overrides['limit'] || overrides['inv'] || overrides['tags']) ? "Manual Controller Ansible ad-hoc execution triggered" : "Manual Controller Ansible playbook run triggered"
        File.open(log_path, 'a') { |f| f.puts "\n--- #{trigger_label} ---\n" }
        controller.lab.run_playbook(run_arg, log_path, lock: playbook_lock)
      rescue => e
        File.open(log_path, 'a') { |f| f.puts "\n⚠️ Controller playbook failed: #{e.message}\n" }
      ensure
        Automation.release_playbook_lock!(playbook_lock)
      end
    end
    log_id = register_log(log_path) if log_path
    { success: true, log_id: log_id, offset: initial_offset, log_url: (log_id ? "/logs?id=#{log_id}" : "/logs/current") }.to_json
  end

  get '/controller/playbook/status' do
    running = Controller.playbook_running? rescue false
    log_path = Controller.latest_playbook_log rescue nil
    log_id = log_path ? register_log(log_path) : nil
    content_type :json
    { running: running, log_id: log_id }.to_json
  end

  post '/controller/playbook/stop' do
    content_type :json
    ok, message = Automation.stop_playbook!(controller_lab_name, request.env['REMOTE_USER'])
    content_type :json
    { success: ok, message: message }.to_json
  end

  # ===================================================
  # TERRAFORM (controller-scoped)
  # ===================================================

  get '/controller/terraform/config' do
    content_type :json
    { json: { tf: Controller.controller_terraform } }.to_json
  rescue => e
    status 400
    { error: e.message }.to_json
  end

  get '/controller/terraform/profiles' do
    content_type :json
    AutomationService.read_profile_files.to_json
  rescue => e
    status 400
    { error: e.message }.to_json
  end

  get '/controller/terraform/tree' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    AutomationService.terraform_tree(root_dir.empty? ? nil : root_dir, container: controller_container).to_json
  rescue => e
    status 400
    { error: e.message }.to_json
  end

  get '/controller/terraform/file' do
    content_type :json
    filepath = params[:path].to_s.strip
    halt 400, { error: 'Invalid path' }.to_json if filepath.empty? || filepath.include?('..') || filepath.start_with?('/')
    root_dir = params[:root_dir].to_s.strip
    { content: AutomationService.read_terraform_file(filepath, root_dir.empty? ? nil : root_dir, container: controller_container) }.to_json
  rescue => e
    status 400
    { error: e.message }.to_json
  end

  get '/controller/terraform/files' do
    content_type :json
    work_dir = params[:work_dir].to_s.strip
    halt 400, { error: 'Invalid working directory' }.to_json if work_dir.empty? || work_dir.include?('..')
    root_dir = params[:root_dir].to_s.strip
    AutomationService.read_terraform_workdir_files(work_dir, root_dir.empty? ? nil : root_dir, container: controller_container).to_json
  rescue => e
    status 400
    { error: e.message }.to_json
  end

  post '/controller/terraform/file/delete' do
    content_type :json
    filepath = params[:filepath].to_s.strip
    halt 400, { error: 'Invalid path' }.to_json if filepath.empty? || filepath.include?('..') || filepath.start_with?('/')
    root_dir = params[:root_dir].to_s.strip
    AutomationService.delete_terraform_file(filepath, root_dir.empty? ? nil : root_dir, container: controller_container)
    { success: true }.to_json
  rescue => e
    status 400
    { error: e.message }.to_json
  end

  post '/controller/terraform/edit' do
    content_type :json
    begin
      tf_cfg = Controller.controller_terraform
      tf_cfg = {} unless tf_cfg.is_a?(Hash)

      params[:root_dir].to_s.strip.empty? ? tf_cfg.delete('root_dir') : tf_cfg['root_dir'] = params[:root_dir].strip
      params[:work_dir].to_s.strip.empty? ? tf_cfg.delete('work_dir') : tf_cfg['work_dir'] = params[:work_dir].strip
      params[:workspace].to_s.strip.empty? ? tf_cfg.delete('workspace') : tf_cfg['workspace'] = params[:workspace].strip

      vars_str = params[:vars].to_s.strip
      vars_str.empty? ? tf_cfg.delete('vars') : tf_cfg['vars'] = vars_str.split(/\r?\n/).map(&:strip).reject(&:empty?)

      commands_str = params[:commands].to_s.strip
      commands_str.empty? ? tf_cfg.delete('commands') : tf_cfg['commands'] = commands_str

      auth_method = params[:auth_method].to_s.strip
      tf_cfg.delete('auth')
      tf_cfg.delete('profile')

      case auth_method
      when 'env'
        cred_file = params[:env_credentials].to_s.strip
        project   = params[:env_project].to_s.strip
        extra_raw = params[:env_extra].to_s.split(/\r?\n/).map(&:strip).reject(&:empty?)

        unless cred_file.empty? && project.empty? && extra_raw.empty?
          tf_cfg['auth'] = {
            'method'           => 'env',
            'credentials_file' => cred_file,
            'project'          => project
          }
          tf_cfg['auth']['extra_vars'] = extra_raw unless extra_raw.empty?
        end
      when 'vault'
        v_project = params[:vault_project].to_s.strip
        v_roleset = params[:vault_roleset].to_s.strip
        unless v_project.empty?
          tf_cfg['auth'] = { 'method' => 'vault', 'project' => v_project,
                             'roleset' => v_roleset.empty? ? 'terraform-runner' : v_roleset }
        end
      when 'wif'
        wif_scopes = params[:wif_scopes].to_s.split(/\r?\n/).map(&:strip).reject(&:empty?)
        unless params[:wif_vault_role].to_s.strip.empty?
          tf_cfg['auth'] = {
            'method'          => 'wif',
            'vault_role'      => params[:wif_vault_role].to_s.strip,
            'audience'        => params[:wif_audience].to_s.strip,
            'service_account' => params[:wif_service_account].to_s.strip
          }
          tf_cfg['auth']['scopes'] = wif_scopes unless wif_scopes.empty?
        end
      when 'profile'
        profile_name = params[:auth_profile].to_s.strip
        tf_cfg['profile'] = profile_name unless profile_name.empty?
      when 'oauth'
        oauth_project = params[:oauth_project].to_s.strip
        tf_cfg['auth'] = { 'method' => 'oauth' }
        tf_cfg['auth']['project'] = oauth_project unless oauth_project.empty?
      end

      tf_cfg.delete('vault')

      tf_auth_profiles = params[:tf_auth_profiles]
      AutomationService.write_profile_files('terraform_profiles_ctl.yml' => tf_auth_profiles) if tf_auth_profiles && !tf_auth_profiles.to_s.strip.empty?

      Controller.update_controller_terraform(tf_cfg)

      tf_files = JSON.parse(params[:tf_files] || '{}')
      AutomationService.write_terraform_files(tf_files, tf_cfg['root_dir'], container: controller_container)

      { success: true, message: 'Configuration and all files saved successfully.' }.to_json
    rescue Exception => e
      status 400
      { success: false, error: "Backend error: #{e.message}" }.to_json
    end
  end

  post '/controller/terraform' do
    content_type :json
    halt 400, { error: 'Controller is not running. Start it with ctlabs.rb --controller=up' }.to_json unless Controller.running?

    action = params[:action] || 'apply'
    tf_cfg = Controller.controller_terraform
    if tf_cfg['work_dir'].to_s.strip.empty?
      halt 400, { error: 'No terraform working directory configured for the controller. Use the Edit (gear) button.' }.to_json
    end

    log_path = LabLog.for_lab(lab_name: 'controller', action: 'tf').path
    Thread.new do
      begin
        controller = Controller.new(log: LabLog.append_to(log_path))
        controller.lab.run_terraform(
          Controller::NAME,
          log_path,
          session[:vault_token],
          session[:vault_addr],
          action
        )
      rescue => e
        File.open(log_path, 'a') { |f| f.puts "\n⚠️ Controller terraform failed: #{e.message}\n" }
      end
    end
    { success: true, log_url: "/logs?id=#{register_log(log_path)}" }.to_json
  end

  # ---------------------------------------------------------------------------
  # SSH Agent Endpoints
  # ---------------------------------------------------------------------------
  get '/controller/ssh_agent' do
    content_type :json
    ctl_name = defined?(Controller::NAME) ? Controller::NAME : 'ctl-ctrl'
    Automation.ssh_agent_status(ctl_name, 'root').to_json
  end

  post '/controller/ssh_agent/add' do
    content_type :json
    ctl_name = defined?(Controller::NAME) ? Controller::NAME : 'ctl-ctrl'
    payload = (JSON.parse(request.body.read) rescue {}) || {}
    key_content  = (payload['key_content'] || params['key_content']).to_s
    key_name     = (payload['key_name'] || params['key_name']).to_s
    key_path     = (payload['key_path'] || params['key_path']).to_s.strip
    passphrase   = (payload['passphrase'] || params['passphrase']).to_s
    save_to_disk = payload.key?('save_to_disk') ? !!payload['save_to_disk'] : true
    lifetime     = (payload['lifetime'] || params['lifetime']).to_s.strip
    lifetime     = nil if lifetime.empty?

    result = if !key_content.strip.empty?
      Automation.ssh_agent_load_raw_key(ctl_name, key_content, key_name: key_name, passphrase: passphrase, save_to_disk: save_to_disk, user: 'root', lifetime: lifetime)
    elsif !key_path.empty?
      Automation.ssh_agent_add_key(ctl_name, key_path, passphrase, 'root', lifetime: lifetime)
    else
      { success: false, error: 'Key file/content or key path is required' }
    end

    status(result[:success] ? 200 : 400)
    result.to_json
  end

  post '/controller/ssh_agent/clear' do
    content_type :json
    ctl_name = defined?(Controller::NAME) ? Controller::NAME : 'ctl-ctrl'
    result = Automation.ssh_agent_clear(ctl_name, 'root')
    status(result[:success] ? 200 : 400)
    result.to_json
  end

  helpers do
    def controller_container
      defined?(Controller::NAME) ? Controller::NAME : 'ctl-ctrl'
    end

    # Identity used for the controller's playbook run-state / lock files. Must
    # match what Automation.run_playbook records for the standalone Lab, whose
    # relative_path is 'controller/topology.yml'.
    def controller_lab_name
      'controller/topology.yml'
    end

    # Re-run add_dnat against the merged topology so a service added while the
    # controller is up is forwarded immediately. add_dnat is idempotent (it
    # `-C`s each rule first), so existing base rules are untouched. Returns
    # whether it applied live.
    def live_apply_services
      return false unless Controller.running?
      begin
        Controller.new.lab.add_dnat
        true
      rescue => e
        false
      end
    end
  end
end
