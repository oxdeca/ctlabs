# -----------------------------------------------------------------------------
# File        : ctlabs/controllers/automation_controller.rb
# Description : Controller for Ansible and Terraform management
# License     : MIT License
# -----------------------------------------------------------------------------

class AutomationController < BaseController
  helpers do
    def resolve_lab_controller_container(lab_name)
      ctrl_name = 'ansible'
      begin
        lab_path = Lab.get_file_path(lab_name)
        if lab_path && File.file?(lab_path)
          full_yaml = YAML.load_file(lab_path)
          vm = full_yaml['topology']&.first || full_yaml
          name, _, _ = Automation.find_automation_controller(vm)
          ctrl_name = name if name && !name.empty?
        end
      rescue => e
      end
      ctrl_name
    end
  end

  # ===================================================
  # ANSIBLE
  # ===================================================

  # Fetch Ansible config for the Editor
  get '/labs/*/ansible/config' do
    content_type :json
    lab_name = params[:splat].first
    lab_path = Lab.get_file_path(lab_name)

    begin
      full_yaml = YAML.load_file(lab_path)
      vm = full_yaml['topology']&.first || {}
      name, base_data, _ = Automation.find_automation_controller(vm)
      
      raise "No controller node found in topology" unless name

      play = base_data['play'] || {}
      setup_yaml = LabRepository.extract_play_setup_raw(lab_path)

      hosts = []
      if vm['planes'].is_a?(Hash)
        vm['planes'].each_value do |pcfg|
          hosts.concat(pcfg['nodes'].keys) if pcfg['nodes'].is_a?(Hash)
        end
      end
      hosts.concat(vm['nodes'].keys) if vm['nodes'].is_a?(Hash)
      hosts = hosts.map(&:to_s).uniq.sort

      { json: { play: play, setup_yaml: setup_yaml, hosts: hosts } }.to_json
    rescue => e
      status 400
      { error: e.message }.to_json
    end
  end

  # Fetch a single specific Ansible file
  get '/labs/*/ansible/file' do
    content_type :json
    filepath = params[:path].to_s.strip
    halt 400, { error: "Invalid path" }.to_json if filepath.empty? || filepath.include?('..') || filepath.start_with?('/')

    root_dir = params[:root_dir].to_s.strip
    ctrl = resolve_lab_controller_container(params[:splat].first)
    begin
      content = AutomationService.read_ansible_file(filepath, root_dir.empty? ? nil : root_dir, container: ctrl)
      { content: content }.to_json
    rescue => e
      status 400
      { error: e.message }.to_json
    end
  end

  # Scan the directory to populate the File Browser Dropdown
  get '/labs/*/ansible/tree' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    ctrl = resolve_lab_controller_container(params[:splat].first)
    begin
      AutomationService.ansible_tree(root_dir.empty? ? nil : root_dir, container: ctrl).to_json
    rescue => e
      status 400
      { error: e.message }.to_json
    end
  end

  # Fetch the global role/setup profile files
  get '/labs/*/ansible/profiles' do
    content_type :json
    begin
      AutomationService.read_profile_files.to_json
    rescue => e
      status 400
      { error: e.message }.to_json
    end
  end

  post '/labs/*/ansible/profiles' do
    content_type :json
    begin
      params[:play_profiles]  = params[:play_profiles].read if params[:play_profiles].respond_to?(:read)
      params[:setup_profiles] = params[:setup_profiles].read if params[:setup_profiles].respond_to?(:read)

      files = {
        'play_profiles.yml'  => params[:play_profiles],
        'setup_profiles.yml' => params[:setup_profiles]
      }.select { |_, content| !content.nil? }

      AutomationService.write_profile_files(files)
      { success: true, message: "Profile files updated successfully." }.to_json
    rescue Exception => e
      status 400
      { success: false, error: "Backend error: #{e.message}" }.to_json
    end
  end

  post '/labs/*/ansible/edit' do
    lab_name = params[:splat].first
    lab_path = Lab.get_file_path(lab_name)

    begin
      full_yaml = YAML.load_file(lab_path)
      vm = full_yaml['topology']&.first || {}
      name, base_data, plane = Automation.find_automation_controller(vm)
      
      raise "No ansible controller node found in topology" unless name

      play_cfg = base_data['play'] || {}
      play_cfg = {} if play_cfg.is_a?(String)
      old_play = Marshal.load(Marshal.dump(play_cfg))

      # Workspace support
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
      if env_str.empty?
        ws_obj.delete('env')
      else
        ws_obj['env'] = env_str.split(/\r?\n/).map(&:strip).reject(&:empty?)
      end

      params[:tags] && !params[:tags].to_s.strip.empty? ? ws_obj['tags'] = params[:tags].to_s.split(",").map(&:strip).reject(&:empty?) : ws_obj.delete('tags')

      setup_str = params[:setup].to_s.strip
      if setup_str.empty?
        ws_obj.delete('setup')
      else
        begin
          parsed = YAML.safe_load(setup_str, aliases: true)
          raise "must be a mapping of role -> config" unless parsed.is_a?(Hash)
          ws_obj['setup'] = parsed
        rescue => e
          content_type :json
          env['sinatra.error'] = e
          halt 400, { success: false, error: "Invalid play.setup YAML: #{e.message}" }.to_json
        end
      end

      # Mirror active workspace keys to top level of play_cfg for backwards compatibility
      ['root_dir', 'book', 'inv', 'custom_inv', 'tags', 'limit', 'extra_args', 'env', 'commands', 'setup'].each do |k|
        if ws_obj.key?(k)
          play_cfg[k] = ws_obj[k]
        else
          play_cfg.delete(k)
        end
      end

      base_data['play'] = play_cfg

      LabRepository.update_ansible_play(lab_path, old_play, play_cfg, { 'setup' => params[:setup].to_s })

      ans_files = JSON.parse(params[:ans_files] || '{}')
      ctrl = resolve_lab_controller_container(lab_name)
      AutomationService.write_ansible_files(ans_files, play_cfg['root_dir'], container: ctrl)

      profile_files = {}
      profile_files['play_profiles.yml']  = params[:play_profiles]  if params[:play_profiles]  && !params[:play_profiles].to_s.strip.empty?
      profile_files['setup_profiles.yml'] = params[:setup_profiles] if params[:setup_profiles] && !params[:setup_profiles].to_s.strip.empty?
      AutomationService.write_profile_files(profile_files) unless profile_files.empty?

      content_type :json
      { success: true, message: "Configuration and files updated successfully." }.to_json
    rescue Exception => e
      content_type :json
      env['sinatra.error'] = e
      halt 400, { success: false, error: "Backend error: #{e.message}" }.to_json
    end
  end

  # Delete a specific Ansible file
  post '/labs/*/ansible/file/delete' do
    content_type :json
    filepath = params[:filepath].to_s.strip
    halt 400, { error: "Invalid path" }.to_json if filepath.empty? || filepath.include?('..') || filepath.start_with?('/')

    root_dir = params[:root_dir].to_s.strip
    ctrl = resolve_lab_controller_container(params[:splat].first)
    begin
      AutomationService.delete_ansible_file(filepath, root_dir.empty? ? nil : root_dir, container: ctrl)
      { success: true }.to_json
    rescue => e
      status 400
      { error: e.message }.to_json
    end
  end

  # =========================================================================
  # GIT OPERATIONS FOR ANSIBLE REPOSITORY
  # =========================================================================

  get '/labs/*/ansible/git/status' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    ctrl = resolve_lab_controller_container(params[:splat].first)
    AutomationService.git_status(root_dir.empty? ? nil : root_dir, container: ctrl).to_json
  end

  post '/labs/*/ansible/git/commit' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    message = params[:message].to_s.strip
    ctrl = resolve_lab_controller_container(params[:splat].first)
    AutomationService.git_commit(message, root_dir.empty? ? nil : root_dir, container: ctrl).to_json
  end

  post '/labs/*/ansible/git/pull' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    ctrl = resolve_lab_controller_container(params[:splat].first)
    AutomationService.git_pull(root_dir.empty? ? nil : root_dir, container: ctrl).to_json
  end

  post '/labs/*/ansible/git/push' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    ctrl = resolve_lab_controller_container(params[:splat].first)
    AutomationService.git_push(root_dir.empty? ? nil : root_dir, container: ctrl).to_json
  end

  get '/labs/*/ansible/git/history' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    limit = (params[:limit] || 30).to_i
    ctrl = resolve_lab_controller_container(params[:splat].first)
    AutomationService.git_history(root_dir.empty? ? nil : root_dir, limit: limit, container: ctrl).to_json
  end

  get '/labs/*/ansible/git/branches' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    ctrl = resolve_lab_controller_container(params[:splat].first)
    AutomationService.git_branches(root_dir.empty? ? nil : root_dir, container: ctrl).to_json
  end

  post '/labs/*/ansible/git/branch' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    branch = params[:branch].to_s.strip
    create = params[:create] == 'true' || params[:create] == true
    ctrl = resolve_lab_controller_container(params[:splat].first)
    AutomationService.git_checkout(branch, root_dir.empty? ? nil : root_dir, create: create, container: ctrl).to_json
  end

  get '/labs/*/ansible/git/diff/:hash' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    ctrl = resolve_lab_controller_container(params[:splat].first)
    hash = params[:hash].to_s.strip
    if hash == 'working' || hash == 'workdir'
      AutomationService.git_diff_working(root_dir.empty? ? nil : root_dir, container: ctrl).to_json
    else
      AutomationService.git_diff(hash, root_dir.empty? ? nil : root_dir, container: ctrl).to_json
    end
  end

  post '/labs/*/playbook' do
    lab_name = params[:splat].first
    halt 400, { error: "No lab is running" }.to_json unless Lab.current_name == lab_name
    halt 400, { error: "Playbook running!" }.to_json if Automation.playbook_running?(lab_name)

    log_path = LabLog.latest_for_running_lab
    initial_offset = (log_path && File.file?(log_path)) ? File.size(log_path) : 0
    playbook_lock = Automation.acquire_playbook_lock!(lab_name)

    Thread.new do
      begin
        # Bind the lab's real log to the instance. Lab#initialize falls back to
        # LabLog.null (/dev/null) when no :log is given, and since Lab includes
        # Automation, run_playbook's "Executing playbook: <full command>" line
        # goes to that null logger - which is why a manual Run Playbook never
        # showed the command it was about to run. The lab-up path in
        # labs_controller.rb always passes a real log; this restores parity.
        lab_log = log_path ? LabLog.append_to(log_path) : LabLog.null
        lab_instance = Lab.new(cfg: Lab.get_file_path(lab_name), relative_path: lab_name, log: lab_log)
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
        trigger_label = (overrides['commands'] || overrides['limit'] || overrides['inv'] || overrides['tags']) ? "Manual Ansible ad-hoc execution triggered" : "Manual Ansible playbook run triggered"
        File.open(log_path, 'a') { |f| f.puts "\n--- #{trigger_label} ---\n" }
        lab_instance.run_playbook(run_arg, log_path, lock: playbook_lock)
      rescue => e
        File.open(log_path, 'a') { |f| f.puts "\n⚠️ Playbook failed: #{e.message}\n" }
      ensure
        Automation.release_playbook_lock!(playbook_lock)
      end
    end
    content_type :json
    log_id = register_log(log_path) if log_path
    { success: true, log_id: log_id, offset: initial_offset, log_url: (log_id ? "/logs?id=#{log_id}" : "/logs/current") }.to_json
  end

  get '/labs/*/playbook/status' do
    lab_name = params[:splat].first
    running = Automation.playbook_running?(lab_name) rescue false
    log_path = LabLog.latest_for_running_lab
    log_id = log_path ? register_log(log_path) : nil
    content_type :json
    { running: running, log_id: log_id }.to_json
  end

  # --- Stop a running playbook -------------------------------------------
  # The lock file alone cannot cancel a run: it holds Process.pid (the server).
  # Automation.stop_playbook! signals the playbook inside the controller
  # container and then the `docker exec` client, so the streaming thread unwinds
  # and releases the lock by itself.
  post '/labs/*/playbook/stop' do
    lab_name = params[:splat].first
    halt 400, { error: "No lab is running" }.to_json unless Lab.current_name == lab_name

    ok, message = Automation.stop_playbook!(lab_name, request.env['REMOTE_USER'])
    content_type :json
    # Deliberately always 200: "nothing was running" is a normal answer for this
    # button, not a client error. Returning 404 here would be swallowed by the
    # app-wide `error 400..599` handler in base_controller.rb, which replaces
    # the body with a generic "An error occurred".
    { success: ok, message: message }.to_json
  end


  # ===================================================
  # TERRAFORM
  # ===================================================

  get '/labs/*/terraform/config' do
    content_type :json
    lab_name = params[:splat].first
    lab_path = Lab.get_file_path(lab_name)

    begin
      full_yaml = YAML.load_file(lab_path)
      vm = full_yaml['topology']&.first || {}
      name, node_cfg, _ = Automation.find_automation_controller(vm)
      tf_cfg = node_cfg ? (node_cfg['terraform'] || {}) : {}

      runtime_cfg_path = "#{Automation.runtime_tf_host_dir(lab_name)}/config.yml"
      if !File.file?(runtime_cfg_path) && Automation.lab_gcp_workload_nodes(full_yaml).any?
        Automation.sync_lab_terraform_runtime!(full_yaml, lab_name)
      end
      has_runtime = File.file?(runtime_cfg_path)
      runtime_config_yaml = has_runtime ? File.read(runtime_cfg_path) : "# No GCP workload nodes in this lab yet.\n"

      { json: { tf: tf_cfg }, has_runtime: has_runtime, runtime_config_yaml: runtime_config_yaml, runtime_dir: Automation.runtime_tf_host_dir(lab_name) }.to_json
    rescue => e
      status 400
      { error: e.message }.to_json
    end
  end

  # Fetch the global terraform auth profiles file
  get '/labs/*/terraform/profiles' do
    content_type :json
    begin
      AutomationService.read_profile_files.to_json
    rescue => e
      status 400
      { error: e.message }.to_json
    end
  end

  get '/labs/*/terraform/tree' do
    content_type :json
    root_dir = params[:root_dir].to_s.strip
    ctrl = resolve_lab_controller_container(params[:splat].first)
    begin
      AutomationService.terraform_tree(root_dir.empty? ? nil : root_dir, container: ctrl).to_json
    rescue => e
      status 400
      { error: e.message }.to_json
    end
  end

  get '/labs/*/terraform/file' do
    content_type :json
    filepath = params[:path].to_s.strip
    halt 400, { error: "Invalid path" }.to_json if filepath.empty? || filepath.include?('..') || filepath.start_with?('/')

    root_dir = params[:root_dir].to_s.strip
    ctrl = resolve_lab_controller_container(params[:splat].first)
    begin
      content = AutomationService.read_terraform_file(filepath, root_dir.empty? ? nil : root_dir, container: ctrl)
      { content: content }.to_json
    rescue => e
      status 400
      { error: e.message }.to_json
    end
  end

  get '/labs/*/terraform/files' do
    content_type :json
    work_dir = params[:work_dir].to_s.strip
    halt 400, { error: "Invalid working directory" }.to_json if work_dir.empty? || work_dir.include?('..')

    root_dir = params[:root_dir].to_s.strip
    ctrl = resolve_lab_controller_container(params[:splat].first)
    begin
      AutomationService.read_terraform_workdir_files(work_dir, root_dir.empty? ? nil : root_dir, container: ctrl).to_json
    rescue => e
      status 400
      { error: e.message }.to_json
    end
  end

  post '/labs/*/terraform/edit' do
    lab_name = params[:splat].first
    lab_path = Lab.get_file_path(lab_name)

    begin
      full_yaml = YAML.load_file(lab_path)
      vm = full_yaml['topology']&.first || {}
      name, base_data, plane = Automation.find_automation_controller(vm)
      
      raise "No controller node found in topology" unless name

      tf_cfg = base_data['terraform'] || {}

      if params[:workspaces] && !params[:workspaces].to_s.strip.empty?
        begin
          parsed_ws = JSON.parse(params[:workspaces])
          tf_cfg['workspaces'] = parsed_ws if parsed_ws.is_a?(Hash)
        rescue => _e
        end
      end
      active_ws = params[:active_workspace].to_s.strip
      tf_cfg['active_workspace'] = active_ws unless active_ws.empty?

      if active_ws != 'lab'
        params[:root_dir].to_s.strip.empty? ? tf_cfg.delete('root_dir') : tf_cfg['root_dir'] = params[:root_dir].strip
        params[:work_dir].to_s.strip.empty? ? tf_cfg.delete('work_dir') : tf_cfg['work_dir'] = params[:work_dir].strip
        params[:workspace].to_s.strip.empty? ? tf_cfg.delete('workspace') : tf_cfg['workspace'] = params[:workspace].strip
      end

      vars_str = params[:vars].to_s.strip
      if vars_str.empty?
        tf_cfg.delete('vars')
      else
        tf_cfg['vars'] = vars_str.split(/\r?\n/).map(&:strip).reject(&:empty?)
      end

      commands_str = params[:commands].to_s.strip
      if commands_str.empty?
        tf_cfg.delete('commands')
      else
        tf_cfg['commands'] = commands_str
      end

      auth_method = params[:auth_method].to_s.strip

      # All-or-nothing: exactly one of `auth` (inline) or `profile` (named,
      # from the global terraform_profiles.yml) is ever stored - never both.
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
          tf_cfg['auth'] = {
            'method'  => 'vault',
            'project' => v_project,
            'roleset' => v_roleset.empty? ? 'terraform-runner' : v_roleset
          }
        end
      when 'wif'
        wif_vault_role = params[:wif_vault_role].to_s.strip
        wif_audience   = params[:wif_audience].to_s.strip
        wif_sa         = params[:wif_service_account].to_s.strip
        wif_scopes     = params[:wif_scopes].to_s.split(/\r?\n/).map(&:strip).reject(&:empty?)

        unless wif_vault_role.empty? && wif_audience.empty? && wif_sa.empty?
          tf_cfg['auth'] = {
            'method'          => 'wif',
            'vault_role'      => wif_vault_role,
            'audience'        => wif_audience,
            'service_account' => wif_sa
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

      # Migrate away from the legacy `terraform.vault` key now that `auth` owns it.
      tf_cfg.delete('vault')

      tf_auth_profiles = params[:tf_auth_profiles]
      AutomationService.write_profile_files('terraform_profiles.yml' => tf_auth_profiles) if tf_auth_profiles && !tf_auth_profiles.to_s.strip.empty?

      base_data['terraform'] = tf_cfg
      
      if plane
        full_yaml['topology'][0]['planes'][plane]['nodes'][name] = base_data
      else
        full_yaml['topology'][0]['nodes'][name] = base_data
      end
      
      LabRepository.write_formatted_yaml(lab_path, full_yaml)

      tf_files = JSON.parse(params[:tf_files] || '{}')
      ctrl = resolve_lab_controller_container(lab_name)
      AutomationService.write_terraform_files(tf_files, tf_cfg['root_dir'], container: ctrl)

      content_type :json
      { success: true, message: "Configuration and all files saved successfully." }.to_json
    rescue Exception => e
      status 400
      content_type :json
      { success: false, error: "Backend error: #{e.message}" }.to_json
    end
  end

  post '/labs/*/terraform/file/delete' do
    content_type :json
    filepath = params[:filepath].to_s.strip
    halt 400, { error: "Invalid path" }.to_json if filepath.empty? || filepath.include?('..') || filepath.start_with?('/')

    root_dir = params[:root_dir].to_s.strip
    ctrl = resolve_lab_controller_container(params[:splat].first)
    begin
      AutomationService.delete_terraform_file(filepath, root_dir.empty? ? nil : root_dir, container: ctrl)
      { success: true }.to_json
    rescue => e
      status 400
      { error: e.message }.to_json
    end
  end

  # ---------------------------------------------------------------------------
  # Scoped and Container-Aware Directory and Repository Endpoints
  # ---------------------------------------------------------------------------
  get '/labs/*/directories' do
    content_type :json
    ctrl = resolve_lab_controller_container(params[:splat].first)
    AutomationService.container_directories(params[:path], container: ctrl).to_json
  rescue => e
    status 400
    { success: false, error: e.message }.to_json
  end

  get '/labs/*/repositories' do
    content_type :json
    ctrl = resolve_lab_controller_container(params[:splat].first)
    AutomationService.container_repositories(container: ctrl).to_json
  rescue => e
    status 400
    { error: e.message }.to_json
  end

  get '/automation/repositories' do
    content_type :json
    begin
      container = params[:container].to_s.strip
      container = nil if container.empty?
      if container
        AutomationService.container_repositories(container: container).to_json
      else
        AutomationService.available_repositories.to_json
      end
    rescue => e
      status 400
      { error: e.message }.to_json
    end
  end

  get '/automation/directories' do
    content_type :json
    begin
      container = params[:container].to_s.strip
      container = nil if container.empty?
      if container
        AutomationService.container_directories(params[:path], container: container).to_json
      else
        req_path = params[:path].to_s.strip
        req_path = '/root' if req_path.empty?
        req_path = File.expand_path(req_path)

        unless File.directory?(req_path)
          req_path = File.directory?('/root') ? '/root' : '/'
        end

        entries = []
        parent = (req_path == '/' ? nil : File.expand_path('..', req_path))

        begin
          Dir.children(req_path).sort_by(&:downcase).each do |child|
            next if child.start_with?('.') && child != '.ctlabs'
            full_child = File.join(req_path, child)
            next unless File.directory?(full_child)

            has_ansible = File.file?(File.join(full_child, 'ansible.cfg')) ||
                          Dir.exist?(File.join(full_child, 'playbooks')) ||
                          Dir.exist?(File.join(full_child, 'roles'))
            has_terraform = Dir.glob(File.join(full_child, '*.tf')).any?
            has_git = Dir.exist?(File.join(full_child, '.git'))

            entries << {
              name: child,
              path: full_child,
              has_ansible: has_ansible,
              has_terraform: has_terraform,
              has_git: has_git
            }
          rescue Errno::EACCES
            next
          end
        rescue Errno::EACCES
          # Inaccessible directory
        end

        repos = AutomationService.available_repositories

        {
          success: true,
          current: req_path,
          parent: parent,
          directories: entries,
          repositories: repos
        }.to_json
      end
    rescue => e
      status 400
      { success: false, error: e.message }.to_json
    end
  end

  post '/labs/*/terraform' do
    lab_name = params[:splat].first
    action   = params[:action] || 'apply'

    halt 400, { error: "No lab is running" }.to_json unless Lab.current_name == lab_name
    halt 400, { error: "Terraform already running!" }.to_json if Automation.terraform_running?(lab_name) rescue false

    log_path = LabLog.latest_for_running_lab
    Thread.new do
      begin
        lab_log = log_path ? LabLog.append_to(log_path) : LabLog.null
        lab_instance = Lab.new(cfg: Lab.get_file_path(lab_name), relative_path: lab_name, log: lab_log)
        File.open(log_path, 'a') { |f| f.puts "\n--- Manual Terraform apply triggered ---\n" }
        lab_instance.run_terraform(
          params[:node_name],
          log_path,
          session[:vault_token],
          session[:vault_addr],
          action
        )
      rescue => e
        File.open(log_path, 'a') { |f| f.puts "\n⚠️ Terraform failed: #{e.message}\n" }
      end
    end
    content_type :json
    { success: true }.to_json
  end

  # ---------------------------------------------------------------------------
  # Lab SSH Agent Endpoints
  # ---------------------------------------------------------------------------
  get '/labs/*/ssh_agent' do
    content_type :json
    lab_name = params['splat'].first
    ctrl_name = 'ansible'
    begin
      vm_cfg = YAML.load_file(Lab.get_file_path(lab_name))
      c_name, c_node, = Automation.find_automation_controller(vm_cfg)
      ctrl_name = c_name if c_name
    rescue => e
      # fallback
    end
    user = (ctrl_name == (defined?(Controller::NAME) ? Controller::NAME : 'ctl-ctrl')) ? 'root' : 'ansible'
    Automation.ssh_agent_status(ctrl_name, user).to_json
  end

  post '/labs/*/ssh_agent/add' do
    content_type :json
    lab_name = params['splat'].first
    ctrl_name = 'ansible'
    begin
      vm_cfg = YAML.load_file(Lab.get_file_path(lab_name))
      c_name, c_node, = Automation.find_automation_controller(vm_cfg)
      ctrl_name = c_name if c_name
    rescue => e
      # fallback
    end
    user = (ctrl_name == (defined?(Controller::NAME) ? Controller::NAME : 'ctl-ctrl')) ? 'root' : 'ansible'

    payload = (JSON.parse(request.body.read) rescue {}) || {}
    key_content  = (payload['key_content'] || params['key_content']).to_s
    key_name     = (payload['key_name'] || params['key_name']).to_s
    key_path     = (payload['key_path'] || params['key_path']).to_s.strip
    passphrase   = (payload['passphrase'] || params['passphrase']).to_s
    save_to_disk = payload.key?('save_to_disk') ? !!payload['save_to_disk'] : true
    lifetime     = (payload['lifetime'] || params['lifetime']).to_s.strip
    lifetime     = nil if lifetime.empty?

    result = if !key_content.strip.empty?
      Automation.ssh_agent_load_raw_key(ctrl_name, key_content, key_name: key_name, passphrase: passphrase, save_to_disk: save_to_disk, user: user, lifetime: lifetime)
    elsif !key_path.empty?
      Automation.ssh_agent_add_key(ctrl_name, key_path, passphrase, user, lifetime: lifetime)
    else
      { success: false, error: 'Key file/content or key path is required' }
    end

    status(result[:success] ? 200 : 400)
    result.to_json
  end

  post '/labs/*/ssh_agent/clear' do
    content_type :json
    lab_name = params['splat'].first
    ctrl_name = 'ansible'
    begin
      vm_cfg = YAML.load_file(Lab.get_file_path(lab_name))
      c_name, c_node, = Automation.find_automation_controller(vm_cfg)
      ctrl_name = c_name if c_name
    rescue => e
      # fallback
    end
    user = (ctrl_name == (defined?(Controller::NAME) ? Controller::NAME : 'ctl-ctrl')) ? 'root' : 'ansible'

    result = Automation.ssh_agent_clear(ctrl_name, user)
    status(result[:success] ? 200 : 400)
    result.to_json
  end
end
