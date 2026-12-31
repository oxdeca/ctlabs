# -----------------------------------------------------------------------------
# File        : ctlabs/controllers/recordings_controller.rb
# Description : Serve and manage terminal walkthrough recordings (asciicast)
# License     : MIT License
# -----------------------------------------------------------------------------

require 'zip'
require 'tempfile'

class RecordingsController < BaseController
  helpers do
    def json_or_form_params
      if request.media_type == 'application/json'
        body = request.body.read
        request.body.rewind if request.body.respond_to?(:rewind)
        return (JSON.parse(body) rescue {})
      end
      params
    end
  end

  # The Walkthrough page lives at /demo (MainController); these routes only
  # deal with the cast files themselves.

  get '/recordings' do
    redirect '/demo'
  end

  post '/recordings/upload' do
    content_type :json
    f = params[:file]
    halt 400, { ok: false }.to_json unless f && f[:tempfile]
    node = params[:node].to_s

    wks = RecordingService.load_walkthroughs
    target_slug = params[:walkthrough].to_s
    target_slug = session[:walkthrough].to_s if target_slug.empty? || !wks.key?(target_slug)
    target_slug = wks.keys.first.to_s if target_slug.empty? || !wks.key?(target_slug)

    if target_slug.empty?
      target_slug = RecordingService.create_walkthrough('Walkthrough 1')
      wks = RecordingService.load_walkthroughs
    end

    title = params[:title].to_s.strip
    id = RecordingService.new_id(node.empty? ? 'terminal' : node, title, walkthrough: target_slug)
    target_dir = RecordingService.walkthrough_dir(target_slug)
    FileUtils.mkdir_p(target_dir)
    path = File.join(target_dir, "#{id}#{RecordingService::EXT}")
    FileUtils.cp(f[:tempfile].path, path)

    after_id = params[:after_id].to_s.strip
    after_id = session["last_recording_#{target_slug}"].to_s.strip if after_id.empty?
    RecordingService.add_to_walkthrough(target_slug, [id], after_id: after_id.empty? ? nil : after_id)

    { ok: true, success: true, id: id, walkthrough: target_slug }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/recordings/upload-video' do
    content_type :json
    f = params[:video] || params[:file]
    halt 400, { ok: false, error: 'No video file uploaded' }.to_json unless f && f[:tempfile]

    max_video_bytes = 500 * 1024 * 1024
    halt 413, { ok: false, error: 'Uploaded video exceeds maximum allowed size of 500MB' }.to_json if f[:tempfile].size > max_video_bytes

    wks = RecordingService.load_walkthroughs
    target_slug = params[:walkthrough].to_s
    target_slug = session[:walkthrough].to_s if target_slug.empty? || !wks.key?(target_slug)
    target_slug = wks.keys.first.to_s if target_slug.empty? || !wks.key?(target_slug)

    if target_slug.empty?
      target_slug = RecordingService.create_walkthrough('Walkthrough 1')
      wks = RecordingService.load_walkthroughs
    end

    orig_name = f[:filename].to_s
    ext = File.extname(orig_name).downcase
    ext = RecordingService::VIDEO_EXT unless RecordingService::VIDEO_EXTS.include?(ext)

    clean_title = params[:title].to_s.strip
    clean_title = 'Browser Recording' if clean_title.empty?
    duration = params[:duration].to_f
    replace_id = params[:replace_id].to_s.strip

    target_dir = RecordingService.walkthrough_dir(target_slug)
    FileUtils.mkdir_p(target_dir)

    id = if !replace_id.empty? && replace_id.match?(/\A[a-zA-Z0-9_.-]+\z/) && File.file?(File.join(target_dir, "#{replace_id}#{ext}"))
           replace_id
         else
           RecordingService.new_video_id(clean_title, walkthrough: target_slug)
         end

    path = File.join(target_dir, "#{id}#{ext}")
    FileUtils.cp(f[:tempfile].path, path)

    sidecar_path = File.join(target_dir, "#{id}.json")
    existing_meta = (File.file?(sidecar_path) ? JSON.parse(File.read(sidecar_path, encoding: 'UTF-8')) : {}) rescue {}
    existing_meta = {} unless existing_meta.is_a?(Hash)

    meta = existing_meta.merge(
      'title'      => clean_title,
      'duration'   => duration,
      'created_at' => existing_meta['created_at'] || Time.now.to_i,
      'type'       => 'video'
    )

    wb_source = params[:whiteboard_source].to_s
    unless wb_source.strip.empty?
      wb_cfg = (JSON.parse(params[:whiteboard_config].to_s) rescue {})
      wb_cfg = {} unless wb_cfg.is_a?(Hash)
      meta['whiteboard'] = {
        'source' => wb_source,
        'config' => wb_cfg
      }
    end

    File.write(sidecar_path, JSON.pretty_generate(meta))

    if ext == '.webm'
      WebmFixer.ensure_seekable(path)
      RecordingService.inject_webm_duration!(path, duration) if duration > 0
    end

    unless id == replace_id
      after_id = params[:after_id].to_s.strip
      after_id = session["last_recording_#{target_slug}"].to_s.strip if after_id.empty?
      RecordingService.add_to_walkthrough(target_slug, [id], after_id: after_id.empty? ? nil : after_id)
    end

    { ok: true, success: true, id: id, walkthrough: target_slug }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  get '/recordings/download-all' do
    RecordingService.ensure_dir
    bundle      = RecordingService.export_bundle(params[:walkthrough].to_s)
    step_files  = bundle[:recordings] || []
    unint_files = bundle[:unintegrated] || []
    flat_steps  = step_files.flat_map { |rec| rec[:type] == :folder ? Array(rec[:children]) : [rec] }
    flat_unint  = unint_files.flat_map { |rec| rec[:type] == :folder ? Array(rec[:children]) : [rec] }
    all_files   = (flat_steps + flat_unint).uniq { |rec| rec[:id] }
    halt 404, 'No recordings found to download' if all_files.empty?

    label = RecordingService.node_slug(bundle[:name])
    label = bundle[:slug] if label.empty?
    label = 'walkthrough' if label.empty?

    # Custom export filename if provided
    custom_name = params[:filename].to_s.strip
    custom_name = File.basename(custom_name)
    custom_name = custom_name.gsub(/[^a-zA-Z0-9_.-]+/, '_').sub(/\A_+/, '').sub(/_+\z/, '')

    # PDF format export for walkthrough set
    if params[:format].to_s.downcase == 'pdf'
      res = RecordingService.convert_walkthrough_to_pdf(bundle[:slug], filename: custom_name)
      if res[:ok] && res[:path] && File.file?(res[:path])
        pdf_filename = File.basename(res[:path]).sub(/\Aexport_walkthrough_[a-f0-9]+_/, '')
        return send_file res[:path],
                         type: 'application/pdf',
                         disposition: 'attachment',
                         filename: pdf_filename
      else
        halt 500, "Walkthrough PDF export failed: #{res[:error]}"
      end
    end

    zip_filename = if !custom_name.empty? && custom_name != '.zip'
                     custom_name.downcase.end_with?('.zip') ? custom_name : "#{custom_name}.zip"
                   else
                     "ctlabs_walkthrough_#{label}_#{Time.now.strftime('%Y%m%d_%H%M%S')}.zip"
                   end

    # Clean up older export zip files (>1 hour old)
    Dir.glob(File.join(RecordingService.dir, 'export_*_*.zip')).each do |old_zip|
      File.delete(old_zip) rescue nil if File.mtime(old_zip) < (Time.now - 3600)
    end

    zip_path = File.join(RecordingService.dir, "export_#{SecureRandom.hex(4)}_#{zip_filename}")

    Zip::File.open(zip_path, create: true) do |zipfile|
      all_files.each do |rec|
        next unless File.file?(rec[:path])
        ext = File.extname(rec[:path])
        ext = RecordingService::EXT if ext.empty?
        if ext == RecordingService::MD_EXT
          content = File.read(rec[:path]) rescue ''
          # Rewrite /recordings/images/... to relative images/... for portable ZIP export
          rewritten_content = content.gsub(%r{(?:(?:\.?/)?(?:recordings?/+)+|(?:\./)?|/)images/([a-zA-Z0-9_.-]+)}, 'images/\1')
          zipfile.get_output_stream("#{rec[:id]}#{ext}") do |io|
            io.write(rewritten_content)
          end
          sidecar = File.join(File.dirname(rec[:path]), "#{rec[:id]}.json")
          sidecar = File.join(RecordingService.dir, "#{rec[:id]}.json") unless File.file?(sidecar)
          zipfile.add("#{rec[:id]}.json", sidecar) if File.file?(sidecar)
        else
          zipfile.add("#{rec[:id]}#{ext}", rec[:path])
          if RecordingService::VIDEO_EXTS.include?(ext)
            sidecar = File.join(File.dirname(rec[:path]), "#{rec[:id]}.json")
            sidecar = File.join(RecordingService.dir, "#{rec[:id]}.json") unless File.file?(sidecar)
            zipfile.add("#{rec[:id]}.json", sidecar) if File.file?(sidecar)
          end
        end
      end

      # Scan markdown steps and notes for referenced pictures and include them in images/ folder
      images_to_add = {}
      all_files.each do |rec|
        next unless File.file?(rec[:path]) && rec[:path].end_with?(RecordingService::MD_EXT)
        content = File.read(rec[:path]) rescue ''
        content.scan(%r{(?:(?:\.?/)?(?:recordings?/+)+|(?:\./)?|/)images/([a-zA-Z0-9_.-]+)}).flatten.uniq.each do |img_name|
          img_path = RecordingService.image_path(img_name, walkthrough: bundle[:slug])
          images_to_add[img_name] = img_path if img_path && File.file?(img_path)
        end
      end

      # Scan companion .dot diagram sidecars for any additional images referenced in image="..."
      sidecars_to_check = []
      images_to_add.each_value do |img_path|
        sc = File.join(File.dirname(img_path), "#{File.basename(img_path, '.*')}#{RecordingService::DOT_EXT}")
        sidecars_to_check << sc if File.file?(sc)
      end
      wk_img_dir = RecordingService.ensure_images_dir(bundle[:slug])
      Dir.glob(File.join(wk_img_dir, "*#{RecordingService::DOT_EXT}")).each do |sc|
        sidecars_to_check << sc if File.file?(sc)
      end

      sidecars_to_check.uniq.each do |sc_path|
        sc_src = File.read(sc_path, encoding: 'UTF-8') rescue ''
        sc_src.scan(/\b(?:image|src)\s*=\s*(?:"([^"]+)"|'([^']+)'|([a-zA-Z0-9_.\-\/]+))/i).each do |matches|
          ref = matches.compact.first.to_s.strip
          next if ref.empty? || ref.start_with?('data:')
          base_name = File.basename(ref)
          p = RecordingService.image_path(base_name, walkthrough: bundle[:slug])
          images_to_add[base_name] = p if p && File.file?(p)
        end
      end

      images_to_add.each do |img_name, img_path|
        zipfile.add("images/#{img_name}", img_path)
        RecordingService::DIAGRAM_SOURCE_EXTS.each do |src_ext|
          sidecar = File.join(
            File.dirname(img_path),
            "#{File.basename(img_name, File.extname(img_name))}#{src_ext}"
          )
          if File.file?(sidecar) && !zipfile.find_entry("images/#{File.basename(sidecar)}")
            zipfile.add("images/#{File.basename(sidecar)}", sidecar)
          end
        end
      end

      folders_manifest = {}
      step_files.each do |rec|
        next unless rec[:type] == :folder
        f_entry = {
          'title'         => rec[:title],
          'collapsed'     => !!rec[:collapsed],
          'recording_ids' => Array(rec[:children]).map { |c| c[:id] }
        }
        f_entry['status'] = rec[:status] if rec[:status] && rec[:status] != 'none'
        folders_manifest[rec[:id]] = f_entry
      end

      manifest = {
        'format'           => 'ctlabs-walkthrough',
        'version'          => 1,
        'name'             => bundle[:name],
        'sealed'           => bundle[:sealed],
        'recording_ids'    => step_files.map { |rec| rec[:id] },
        'unintegrated_ids' => unint_files.map { |rec| rec[:id] },
        'exported_at'      => Time.now.utc.strftime('%Y-%m-%dT%H:%M:%SZ')
      }
      manifest['folders'] = folders_manifest unless folders_manifest.empty?
      zipfile.get_output_stream(RecordingService::MANIFEST) do |io|
        io.write(JSON.pretty_generate(manifest))
      end
    end

    send_file zip_path,
              type: 'application/zip',
              disposition: 'attachment',
              filename: zip_filename
  end

  get '/recordings/export-pdf' do
    redirect "/recordings/download-all?walkthrough=#{ERB::Util.url_encode(params[:walkthrough].to_s)}&format=pdf"
  end

  get '/recordings/search' do
    content_type :json
    q = params[:q].to_s
    raw_tags = params[:tags] || params[:tag]
    data = RecordingService.search_notebooks(query: q, tags: raw_tags)
    { ok: true, results: data[:results], all_tags: data[:all_tags] }.to_json
  end

  post '/recordings/import' do
    content_type :json
    raw_files = params[:files] || params['files'] || params[:file] || params['file']
    raw_files = [raw_files] unless raw_files.is_a?(Array)
    upload_files = raw_files.select { |f| f.is_a?(Hash) && f[:tempfile] }

    halt 400, { ok: false, error: 'No file uploaded' }.to_json if upload_files.empty?

    RecordingService.ensure_dir
    conflict_action = params[:conflict_action].to_s.strip # 'rename', 'overwrite'
    custom_name     = params[:custom_name].to_s.strip
    target_id       = params[:target_id].to_s.strip

    # Duplicate detection: If no explicit conflict action was specified, check against existing items in active walkthrough
    if conflict_action.empty?
      wk_slug = params[:walkthrough].to_s.strip
      wk_slug = 'default' if wk_slug.empty?
      existing_steps = RecordingService.list_for_walkthrough(wk_slug) + RecordingService.list_unintegrated_for_walkthrough(wk_slug)

      duplicate_info = nil
      upload_files.each do |f|
        break if duplicate_info
        fname = f[:filename].to_s
        fext = File.extname(fname).downcase
        fbase = File.basename(fname, '.*').strip

        if fext == '.zip'
          Zip::File.open(f[:tempfile].path) do |zipfile|
            manifest_entry = zipfile.find { |e| [RecordingService::MANIFEST, 'manifest.json'].include?(File.basename(e.name)) }
            if manifest_entry
              manifest_data = begin
                JSON.parse(manifest_entry.get_input_stream.read)
              rescue StandardError
                nil
              end
              if manifest_data.is_a?(Hash) && !manifest_data['name'].to_s.strip.empty?
                set_name = manifest_data['name'].to_s.strip
                wks = RecordingService.load_walkthroughs
                slug = RecordingService.slug_for(set_name)
                matched_wk = wks.find do |k, v|
                  k.to_s.downcase == slug.downcase || v['name'].to_s.strip.downcase == set_name.downcase
                end
                if matched_wk
                  matched_slug = matched_wk[0]
                  matched_title = matched_wk[1]['name'].to_s.strip
                  matched_title = set_name if matched_title.empty?
                  duplicate_info = {
                    filename: fname,
                    existing_id: matched_slug,
                    existing_title: matched_title,
                    suggested_name: "#{matched_title} (1)",
                    is_walkthrough: true
                  }
                  break
                end
              end
              next
            end
            zipfile.each do |entry|
              next if entry.name.start_with?('__MACOSX/') || entry.name.include?('/.') || (entry.respond_to?(:directory?) && entry.directory?)
              e_ext = File.extname(entry.name).downcase
              e_base = File.basename(entry.name, e_ext).strip
              next unless [RecordingService::MD_EXT, RecordingService::EXT, *RecordingService::VIDEO_EXTS].include?(e_ext)

              e_title = ''
              if e_ext == RecordingService::MD_EXT
                first_l = entry.get_input_stream.read(1024).to_s.lines.find { |l| !l.strip.empty? }.to_s.strip.sub(/^#+\s*/, '') rescue ''
                e_title = first_l unless first_l.empty?
              elsif e_ext == RecordingService::EXT
                hdr = entry.get_input_stream.read(1024).to_s.lines.first rescue ''
                e_title = (JSON.parse(hdr)['title'] rescue '') || ''
              end

              matched = existing_steps.find do |rec|
                rec_id = rec[:id].to_s
                rec_title = rec[:title].to_s.strip.downcase
                rec_id == e_base || rec_id == fbase ||
                  (!rec_title.empty? && rec_title != 'step note' && rec_title != 'browser recording' &&
                   (rec_title == e_base.downcase || rec_title == fbase.downcase || (!e_title.empty? && rec_title == e_title.downcase)))
              end

              if matched
                matched_title = matched[:title].to_s.strip
                matched_title = e_title unless e_title.empty?
                matched_title = e_base if matched_title.empty?
                duplicate_info = {
                  filename: fname,
                  existing_id: matched[:id],
                  existing_title: matched_title,
                  suggested_name: "#{matched_title} (1)"
                }
                break
              end
            end
          end
        elsif [RecordingService::MD_EXT, RecordingService::EXT, *RecordingService::VIDEO_EXTS].include?(fext)
          item_title = ''
          if fext == RecordingService::MD_EXT
            first_l = File.open(f[:tempfile].path, 'rb') { |io| io.read(1024) }.to_s.lines.find { |l| !l.strip.empty? }.to_s.strip.sub(/^#+\s*/, '') rescue ''
            item_title = first_l unless first_l.empty?
          elsif fext == RecordingService::EXT
            hdr = File.open(f[:tempfile].path, 'rb') { |io| io.gets }.to_s rescue ''
            item_title = (JSON.parse(hdr)['title'] rescue '') || ''
          end

          matched = existing_steps.find do |rec|
            rec_id = rec[:id].to_s
            rec_title = rec[:title].to_s.strip.downcase
            rec_id == fbase ||
              (!rec_title.empty? && rec_title != 'step note' && rec_title != 'browser recording' &&
               (rec_title == fbase.downcase || (!item_title.empty? && rec_title == item_title.downcase)))
          end

          if matched
            matched_title = matched[:title].to_s.strip
            matched_title = item_title unless item_title.empty?
            matched_title = fbase if matched_title.empty?
            duplicate_info = {
              filename: fname,
              existing_id: matched[:id],
              existing_title: matched_title,
              suggested_name: "#{matched_title} (1)"
            }
          end
        end
      end

      if duplicate_info
        return {
          ok: true,
          conflict: true,
          filename: duplicate_info[:filename],
          existing_id: duplicate_info[:existing_id],
          existing_title: duplicate_info[:existing_title],
          suggested_name: duplicate_info[:suggested_name],
          is_walkthrough: !!duplicate_info[:is_walkthrough]
        }.to_json
      end
    end

    imported = []
    walkthrough = nil
    image_count = 0
    last_saved_image = nil
    selected_id = nil
    extracted_images = []
    wk_target = params[:walkthrough].to_s.strip

    upload_files.each do |f|
      filename = f[:filename].to_s.downcase

      if filename.end_with?('.zip')
        id_map   = {}
        pending_sidecars = {}
        manifest = nil

        Zip::File.open(f[:tempfile].path) do |zipfile|
          m_entry = zipfile.find { |e| [RecordingService::MANIFEST, 'manifest.json'].include?(File.basename(e.name)) }
          if m_entry
            manifest = begin
              JSON.parse(m_entry.get_input_stream.read)
            rescue StandardError
              nil
            end
          end

          zipfile.each do |entry|
            base = File.basename(entry.name)
            next if [RecordingService::MANIFEST, 'manifest.json'].include?(base)

            next if entry.name.start_with?('__MACOSX/') || entry.name.include?('/.') || (entry.respond_to?(:directory?) && entry.directory?)

            ext = File.extname(entry.name).downcase
            clean_base = File.basename(entry.name, File.extname(entry.name))

            if ext == RecordingService::EXT
              old_id = clean_base
              data   = entry.get_input_stream.read
              node   = RecordingService.node_from_cast(data) ||
                       RecordingService.node_from_id(old_id)
              id     = if manifest.nil? && conflict_action == 'overwrite' && !target_id.empty?
                         target_id
                       elsif old_id =~ /\A[a-zA-Z0-9_.-]+\z/ && (!RecordingService.path_for(old_id) || (manifest && conflict_action == 'overwrite' && !target_id.empty? && (ep = RecordingService.path_for(old_id)) && File.dirname(ep) == RecordingService.walkthrough_dir(target_id)))
                         old_id
                       else
                         cand = old_id.to_s.strip.downcase.gsub(/[^a-z0-9_.-]+/, '_').gsub(/_+/, '_').sub(/\A_+/, '').sub(/_+\z/, '')[0, 80]
                         cand = 'recording' if cand.empty?
                         c_id = cand
                         cnt = 1
                         while RecordingService.path_for(c_id)
                           c_id = "#{cand}_#{cnt}"
                           cnt += 1
                         end
                         c_id
                       end

              File.binwrite(File.join(RecordingService.dir, "#{id}#{RecordingService::EXT}"), data)
              if manifest.nil? && conflict_action == 'rename' && !custom_name.empty?
                RecordingService.set_title(id, custom_name)
              end
              id_map[old_id] = id
              id_map[old_id.downcase] = id
              id_map[base] = id
              id_map[base.downcase] = id
              imported << id
            elsif ext == RecordingService::MD_EXT
              old_id = clean_base
              data   = entry.get_input_stream.read
              data   = data.force_encoding('UTF-8') rescue data
              # Normalize image paths to relative images/
              data   = data.gsub(%r{(?:(?:\.?/)?(?:recordings?/+)+|(?:\./)?|/)images/([a-zA-Z0-9_.-]+)}, 'images/\1')

              if manifest.nil? && conflict_action == 'rename' && !custom_name.empty?
                if data =~ /\A(\s*#+\s*)([^\n]+)/
                  data = data.sub(/\A(\s*#+\s*)([^\n]+)/, "\\1#{custom_name}")
                else
                  data = "# #{custom_name}\n\n" + data
                end
              end

              id = if manifest.nil? && conflict_action == 'overwrite' && !target_id.empty?
                     target_id
                   elsif old_id =~ /\A[a-zA-Z0-9_.-]+\z/ && (!RecordingService.path_for(old_id) || (manifest && conflict_action == 'overwrite' && !target_id.empty? && (ep = RecordingService.path_for(old_id)) && File.dirname(ep) == RecordingService.walkthrough_dir(target_id)))
                     old_id
                   else
                     cand = old_id.to_s.strip.downcase.gsub(/[^a-z0-9_.-]+/, '_').gsub(/_+/, '_').sub(/\A_+/, '').sub(/_+\z/, '')[0, 80]
                     cand = 'note' if cand.empty?
                     c_id = cand
                     cnt = 1
                     while RecordingService.path_for(c_id)
                       c_id = "#{cand}_#{cnt}"
                       cnt += 1
                     end
                     c_id
                   end

              File.binwrite(File.join(RecordingService.dir, "#{id}#{RecordingService::MD_EXT}"), data)
              id_map[old_id] = id
              id_map[old_id.downcase] = id
              id_map[base] = id
              id_map[base.downcase] = id
              imported << id
            elsif RecordingService::VIDEO_EXTS.include?(ext)
              old_id = clean_base
              id     = if manifest.nil? && conflict_action == 'overwrite' && !target_id.empty?
                         target_id
                       elsif old_id =~ /\A[a-zA-Z0-9_.-]+\z/ && (!RecordingService.path_for(old_id) || (manifest && conflict_action == 'overwrite' && !target_id.empty? && (ep = RecordingService.path_for(old_id)) && File.dirname(ep) == RecordingService.walkthrough_dir(target_id)))
                         old_id
                       else
                         cand = old_id.to_s.strip.downcase.gsub(/[^a-z0-9_.-]+/, '_').gsub(/_+/, '_').sub(/\A_+/, '').sub(/_+\z/, '')[0, 80]
                         cand = 'screen' if cand.empty?
                         c_id = cand
                         cnt = 1
                         while RecordingService.path_for(c_id)
                           c_id = "#{cand}_#{cnt}"
                           cnt += 1
                         end
                         c_id
                       end

              File.binwrite(File.join(RecordingService.dir, "#{id}#{ext}"), entry.get_input_stream.read)
              id_map[old_id] = id
              id_map[old_id.downcase] = id
              id_map[base] = id
              id_map[base.downcase] = id
              imported << id
            elsif ext == '.json' && !base.start_with?('_') && base != RecordingService::MANIFEST && base != 'manifest.json'
              old_id = clean_base
              pending_sidecars[old_id] = entry.get_input_stream.read
            elsif RecordingService::DIAGRAM_SOURCE_EXTS.include?(ext) && (entry.name.start_with?('images/') || entry.name.include?('/images/'))
              dot_basename = base
              dot_data = entry.get_input_stream.read
              File.binwrite(File.join(RecordingService.ensure_images_dir, dot_basename), dot_data)

              wk_target = params[:walkthrough].to_s.strip
              if !wk_target.empty?
                begin
                  scoped_dir = RecordingService.ensure_images_dir(wk_target)
                  File.binwrite(File.join(scoped_dir, dot_basename), dot_data)
                rescue StandardError
                end
              end

              extracted_images << dot_basename
            elsif entry.name.start_with?('images/') || entry.name.include?('/images/') || RecordingService::IMAGE_EXTS.include?(ext)
              img_basename = base
              img_data = entry.get_input_stream.read
              target = File.join(RecordingService.ensure_images_dir, img_basename)
              File.binwrite(target, img_data)

              wk_target = params[:walkthrough].to_s.strip
              if !wk_target.empty?
                begin
                  scoped_img_dir = RecordingService.ensure_images_dir(wk_target)
                  File.binwrite(File.join(scoped_img_dir, img_basename), img_data)
                rescue StandardError
                end
              end

              extracted_images << img_basename
              image_count += 1
              last_saved_image = img_basename
            end
          end
        end

        pending_sidecars.each do |old_id, json_str|
          new_id = id_map[old_id] || id_map[old_id.downcase]
          if new_id
            if manifest.nil? && conflict_action == 'rename' && !custom_name.empty?
              begin
                parsed = JSON.parse(json_str)
                parsed['title'] = custom_name if parsed.is_a?(Hash)
                json_str = JSON.pretty_generate(parsed)
              rescue StandardError
              end
            end
            File.binwrite(File.join(RecordingService.dir, "#{new_id}.json"), json_str)
          end
        end

        if manifest.is_a?(Hash) && !manifest['name'].to_s.strip.empty?
          lookup_id = lambda do |raw_id|
            s = raw_id.to_s.strip
            return nil if s.empty?
            id_map[s] ||
              id_map[s.downcase] ||
              id_map[File.basename(s, File.extname(s))] ||
              id_map[File.basename(s, File.extname(s)).downcase]
          end

          imported_folders = {}
          raw_folders = manifest['folders'].is_a?(Hash) ? manifest['folders'] : {}
          raw_folders.each do |fid, fdata|
            next unless fdata.is_a?(Hash)
            f_entry = {
              'title'         => fdata['title'].to_s,
              'collapsed'     => !!fdata['collapsed'],
              'recording_ids' => Array(fdata['recording_ids']).filter_map(&lookup_id)
            }
            f_entry['status'] = fdata['status'].to_s if fdata['status'] && !fdata['status'].to_s.strip.empty?
            imported_folders[fid.to_s] = f_entry
          end

          ordered = Array(manifest['recording_ids']).filter_map do |rid|
            s = rid.to_s.strip
            imported_folders.key?(s) ? s : lookup_id.call(rid)
          end
          unint_ordered = Array(manifest['unintegrated_ids']).filter_map(&lookup_id)

          folder_children_all = imported_folders.values.flat_map { |f| Array(f['recording_ids']) }
          remaining = imported - ordered - folder_children_all - unint_ordered
          unint_ordered += remaining

          target_wk_name = manifest['name'].to_s.strip
          target_wk_slug = nil

          if conflict_action == 'overwrite' && !target_id.empty?
            target_wk_slug = target_id
          elsif conflict_action == 'rename' && !custom_name.empty?
            target_wk_name = custom_name
            target_wk_slug = RecordingService.slug_for(custom_name)
          else
            target_wk_slug = RecordingService.slug_for(target_wk_name)
          end

          walkthrough = RecordingService.create_walkthrough(
            target_wk_name,
            recording_ids: ordered,
            unintegrated_ids: unint_ordered,
            folders: imported_folders,
            unique: false,
            overwrite: (conflict_action == 'overwrite'),
            slug: target_wk_slug
          )
          target_dir = RecordingService.walkthrough_dir(walkthrough)

          if conflict_action == 'overwrite'
            existing_step_files = Dir.glob(File.join(target_dir, "*")).reject do |p|
              bn = File.basename(p)
              bn == RecordingService::MANIFEST || bn == 'images'
            end
            existing_step_files.each { |p| FileUtils.rm_rf(p) rescue nil }
          end

          (ordered + unint_ordered).each do |rec_id|
            p = RecordingService.path_for(rec_id)
            if p && File.file?(p) && File.dirname(p) != target_dir
              ext = File.extname(p)
              FileUtils.mv(p, File.join(target_dir, "#{rec_id}#{ext}")) rescue nil
              sc = File.join(File.dirname(p), "#{rec_id}.json")
              FileUtils.mv(sc, File.join(target_dir, "#{rec_id}.json")) if File.file?(sc)
            end
          end
          begin
            wk_img_dir = RecordingService.ensure_images_dir(walkthrough)
            extracted_images.each do |img_name|
              src_img = File.join(RecordingService.ensure_images_dir, img_name)
              dst_img = File.join(wk_img_dir, img_name)
              if File.file?(src_img) && src_img != dst_img
                FileUtils.cp(src_img, dst_img) unless File.exist?(dst_img)
                File.delete(src_img) rescue nil
              end
            end
          rescue StandardError
          end
          selected_id = ordered.first unless ordered.empty?
        end

        # Rewrite any step references (#step-<old_id>, step:<old_id>, /recordings/<old_id>)
        # in markdown notes if any IDs were remapped
        remapped = id_map.select do |k, v|
          k != v && !k.to_s.empty? && !v.to_s.empty? && k =~ /\A[a-zA-Z0-9_-]+\z/
        end
        if remapped.any?
          md_paths = []
          if walkthrough && !walkthrough.empty?
            target_dir = RecordingService.walkthrough_dir(walkthrough)
            md_paths += Dir.glob(File.join(target_dir, "*#{RecordingService::MD_EXT}"))
          end
          imported.each do |rec_id|
            p = RecordingService.path_for(rec_id)
            md_paths << p if p && p.end_with?(RecordingService::MD_EXT)
          end
          md_paths.uniq.each do |md_file|
            next unless File.file?(md_file)
            content = File.read(md_file, encoding: 'UTF-8') rescue nil
            next unless content
            modified = false
            remapped.each do |old_id, new_id|
              pattern = /(#step-|step:|\/recordings\/)#{Regexp.escape(old_id)}(?:\.(cast|md|webm|mp4))?(?=[^a-zA-Z0-9_.-]|\z)/
              new_content = content.gsub(pattern) do
                prefix = $1
                ext_part = $2 ? ".#{$2}" : ""
                "#{prefix}#{new_id}#{ext_part}"
              end
              if new_content != content
                content = new_content
                modified = true
              end
            end
            File.write(md_file, content, encoding: 'UTF-8') if modified
          end
        end
      elsif filename.end_with?(RecordingService::EXT)
        data = File.binread(f[:tempfile].path)
        orig_base = File.basename(f[:filename].to_s, '.*').strip
        data = RecordingService.ensure_asciicast_v3(data, title: orig_base.tr('_-', ' ').strip)
        node = RecordingService.node_from_cast(data) ||
               RecordingService.node_from_id(orig_base)
        clean_base = RecordingService.title_slug(orig_base, 'recording')
        clean_base = clean_base.start_with?('cast_') ? clean_base : "cast_#{clean_base}"

        target_dir = !wk_target.empty? ? RecordingService.walkthrough_dir(wk_target) : RecordingService.dir
        FileUtils.mkdir_p(target_dir)

        id = if conflict_action == 'overwrite' && !target_id.empty?
               target_id
             elsif conflict_action == 'rename' && !custom_name.empty?
               cand = RecordingService.title_slug(custom_name, 'recording')
               cand = cand.start_with?('cast_') ? cand : "cast_#{cand}"
               RecordingService.unique_step_id(cand, walkthrough: wk_target)
             else
               RecordingService.unique_step_id(clean_base, walkthrough: wk_target)
             end

        dest_path = if conflict_action == 'overwrite' && !target_id.empty? && (existing_p = RecordingService.path_for(target_id))
                      existing_p
                    else
                      File.join(target_dir, "#{id}#{RecordingService::EXT}")
                    end
        File.binwrite(dest_path, data)

        if conflict_action == 'rename' && !custom_name.empty?
          RecordingService.set_title(id, custom_name)
        else
          title_set = false
          begin
            header_json = JSON.parse(data.to_s.lines.first)
            if header_json.is_a?(Hash) && !header_json['title'].to_s.strip.empty?
              title_set = true
            end
          rescue StandardError
            # ignore
          end
          unless title_set
            base_name = orig_base.tr('_-', ' ').strip
            RecordingService.set_title(id, base_name) unless base_name.empty?
          end
        end

        imported << id
      elsif filename.end_with?(RecordingService::MD_EXT)
        data = File.binread(f[:tempfile].path)
        data = data.force_encoding('UTF-8') rescue data
        # Normalize image paths to relative images/
        data = data.gsub(%r{(?:(?:\.?/)?(?:recordings?/+)+|(?:\./)?|/)images/([a-zA-Z0-9_.-]+)}, 'images/\1')

        orig_base = File.basename(f[:filename].to_s, '.*').strip
        clean_base = RecordingService.title_slug(orig_base, 'note')
        clean_base = clean_base.start_with?('md_') ? clean_base : "md_#{clean_base}"

        if conflict_action == 'rename' && !custom_name.empty?
          if data =~ /\A(\s*#+\s*)([^\n]+)/
            data = data.sub(/\A(\s*#+\s*)([^\n]+)/, "\\1#{custom_name}")
          else
            data = "# #{custom_name}\n\n" + data
          end
        elsif data !~ /\A\s*#+\s*/ && !orig_base.empty?
          data = "# #{orig_base.tr('_-', ' ')}\n\n" + data
        end

        target_dir = !wk_target.empty? ? RecordingService.walkthrough_dir(wk_target) : RecordingService.dir
        FileUtils.mkdir_p(target_dir)

        id = if conflict_action == 'overwrite' && !target_id.empty?
               target_id
             elsif conflict_action == 'rename' && !custom_name.empty?
               cand = RecordingService.title_slug(custom_name, 'note')
               cand = cand.start_with?('md_') ? cand : "md_#{cand}"
               RecordingService.unique_step_id(cand, walkthrough: wk_target)
             else
               RecordingService.unique_step_id(clean_base, walkthrough: wk_target)
             end

        dest_path = if conflict_action == 'overwrite' && !target_id.empty? && (existing_p = RecordingService.path_for(target_id))
                      existing_p
                    else
                      File.join(target_dir, "#{id}#{RecordingService::MD_EXT}")
                    end

        File.binwrite(dest_path, data)
        imported << id
      elsif RecordingService::VIDEO_EXTS.include?(File.extname(filename))
        vext = File.extname(filename).downcase
        orig_base = File.basename(f[:filename].to_s, '.*').strip
        clean_base = RecordingService.title_slug(orig_base, 'video')
        clean_base = clean_base.start_with?('vid_') ? clean_base : "vid_#{clean_base}"

        target_dir = !wk_target.empty? ? RecordingService.walkthrough_dir(wk_target) : RecordingService.dir
        FileUtils.mkdir_p(target_dir)

        id = if conflict_action == 'overwrite' && !target_id.empty?
               target_id
             elsif conflict_action == 'rename' && !custom_name.empty?
               cand = RecordingService.title_slug(custom_name, 'video')
               cand = cand.start_with?('vid_') ? cand : "vid_#{cand}"
               RecordingService.unique_step_id(cand, walkthrough: wk_target)
             else
               RecordingService.unique_step_id(clean_base, walkthrough: wk_target)
             end

        dest_path = if conflict_action == 'overwrite' && !target_id.empty? && (existing_p = RecordingService.path_for(target_id))
                      existing_p
                    else
                      File.join(target_dir, "#{id}#{vext}")
                    end
        File.binwrite(dest_path, File.binread(f[:tempfile].path))
        base_name = if conflict_action == 'rename' && !custom_name.empty?
                      custom_name
                    else
                      orig_base.tr('_-', ' ').strip
                    end
        base_name = 'Browser Recording' if base_name.empty?
        probed_dur = RecordingService.probe_video_duration(dest_path)
        RecordingService.inject_webm_duration!(dest_path, probed_dur) if vext == '.webm' && probed_dur && probed_dur > 0
        meta = {
          'title'      => base_name,
          'duration'   => (probed_dur && probed_dur > 0) ? probed_dur.to_f : 0.0,
          'created_at' => Time.now.to_i,
          'type'       => 'video'
        }
        meta_dest = dest_path.sub(/#{Regexp.escape(vext)}\z/, '.json')
        File.write(meta_dest, JSON.pretty_generate(meta))
        imported << id
      elsif RecordingService::IMAGE_EXTS.include?(File.extname(filename))
        last_saved_image = RecordingService.save_image(f[:tempfile], filename, walkthrough: params[:walkthrough].to_s)
        image_count += 1
      end
    end

    if imported.empty? && image_count.zero?
      halt 400, { ok: false, error: 'Unsupported file format. Please upload a .zip, .cast, .md, video (.webm, .mp4), or image file.' }.to_json
    end

    if upload_files.size == 1 && image_count == 1 && imported.empty?
      return { ok: true, count: 1, image: "images/#{last_saved_image}", web_url: "/recordings/images/#{last_saved_image}" }.to_json
    end

    if !imported.empty? && walkthrough.nil?
      walkthrough = RecordingService.add_to_walkthrough(params[:walkthrough].to_s, imported)
    end

    if !extracted_images.empty? && walkthrough
      begin
        wk_img_dir = RecordingService.ensure_images_dir(walkthrough)
        extracted_images.each do |img_name|
          src_img = File.join(RecordingService.ensure_images_dir, img_name)
          dst_img = File.join(wk_img_dir, img_name)
          FileUtils.cp(src_img, dst_img) if File.file?(src_img) && !File.exist?(dst_img)
        end
      rescue StandardError
      end
    end

    RecordingGitService.commit("Import files#{walkthrough ? " into '#{walkthrough}'" : ''}") rescue nil

    { ok: true, count: imported.size, imported: imported, selected: (selected_id || imported.first), walkthrough: walkthrough }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/recordings/upload-image' do
    content_type :json
    file = params[:file] || params[:image]
    halt 400, { ok: false, error: 'No image provided' }.to_json unless file && file[:tempfile]

    orig_name = file[:filename] || 'image.png'
    ext = File.extname(orig_name).downcase
    unless RecordingService::IMAGE_EXTS.include?(ext)
      halt 400, { ok: false, error: "Unsupported image format #{ext}" }.to_json
    end

    wk_slug = params[:walkthrough].to_s.strip
    wk_slug = session[:walkthrough].to_s.strip if wk_slug.empty?
    filename = RecordingService.save_image(file[:tempfile], orig_name, walkthrough: wk_slug)
    { ok: true, filename: filename, url: "images/#{filename}", web_url: "/recordings/images/#{filename}" }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/recordings/save-annotated-image' do
    content_type :json
    file = params[:file] || params[:image]
    halt 400, { ok: false, error: 'No image provided' }.to_json unless file && file[:tempfile]

    filename = params[:filename].to_s.strip
    halt 400, { ok: false, error: 'No filename provided' }.to_json if filename.empty?

    mode = params[:mode].to_s.downcase
    mode = 'overwrite' unless %w[overwrite copy].include?(mode)

    wk_slug = params[:walkthrough].to_s.strip
    wk_slug = session[:walkthrough].to_s.strip if wk_slug.empty?

    result = RecordingService.save_annotated_image(
      file[:tempfile],
      filename,
      walkthrough: wk_slug,
      mode: mode
    )

    halt 422, { ok: false, error: 'Failed to save annotated image' }.to_json unless result

    cache_bust = Time.now.to_i
    {
      ok: true,
      filename: result[:filename],
      mode: result[:mode],
      url: "images/#{result[:filename]}",
      clean_url: "images/#{result[:filename]}",
      web_url: "/recordings/images/#{result[:filename]}?t=#{cache_bust}"
    }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  # ---------------------------------------------------------------------------
  # Unified Emoji Dictionary (Curated for Markdown & Graphviz)
  # ---------------------------------------------------------------------------
  get '/recordings/emojis' do
    content_type :json
    cache_control :public, max_age: 86400
    emoji_file = File.expand_path('../config/emojis.json', __dir__)
    if File.file?(emoji_file)
      File.read(emoji_file)
    else
      '[]'
    end
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  # ---------------------------------------------------------------------------
  # Graphviz Custom Building Blocks
  # ---------------------------------------------------------------------------
  get '/recordings/graphviz/custom_blocks' do
    content_type :json
    { ok: true, blocks: GraphvizCustomBlocksService.all }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/recordings/graphviz/custom_blocks' do
    content_type :json
    payload = begin
      request.body.rewind
      body_content = request.body.read
      if body_content && !body_content.strip.empty?
        JSON.parse(body_content)
      else
        params
      end
    rescue JSON::ParserError
      params
    end

    result = GraphvizCustomBlocksService.save(payload)
    unless result[:ok]
      status 422
      return { ok: false, error: result[:error] }.to_json
    end

    { ok: true, block: result[:block], blocks: result[:blocks] }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  delete '/recordings/graphviz/custom_blocks/:name' do
    content_type :json
    result = GraphvizCustomBlocksService.delete(params[:name])
    unless result[:ok]
      status 404
      return { ok: false, error: result[:error] }.to_json
    end

    { ok: true, blocks: result[:blocks] }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/recordings/graphviz/preview' do
    content_type :json
    engine = params[:engine].to_s
    wk = params[:walkthrough].to_s.strip
    wk = session[:walkthrough].to_s.strip if wk.empty?
    result = GraphvizService.render(params[:source].to_s, format: 'svg', engine: engine, walkthrough: wk)
    unless result[:ok]
      status 422
      return { ok: false, error: result[:error] }.to_json
    end

    { ok: true, svg: result[:data].dup.force_encoding('UTF-8'), dot: result[:dot] }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/recordings/graphviz' do
    content_type :json
    source = params[:source].to_s
    format = params[:format].to_s.downcase
    format = 'svg' unless GraphvizService::FORMATS.include?(format)
    engine = params[:engine].to_s
    base   = params[:base].to_s.strip
    name   = params[:name].to_s.strip
    name   = 'diagram' if name.empty?

    wk = params[:walkthrough].to_s.strip
    wk = session[:walkthrough].to_s.strip if wk.empty?

    result = GraphvizService.render(source, format: format, engine: engine, walkthrough: wk)
    unless result[:ok]
      status 422
      return { ok: false, error: result[:error] }.to_json
    end

    saved = RecordingService.save_diagram(
      result[:data], name,
      walkthrough: wk, source: source, format: format, base: base
    )

    {
      ok:       true,
      filename: saved['filename'],
      base:     saved['base'],
      kind:     saved['kind'],
      url:      "images/#{saved['filename']}",
      web_url:  "/recordings/images/#{saved['filename']}",
      dot:      result[:dot]
    }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  get '/recordings/d2/icons' do
    content_type :json
    headers 'Cache-Control' => 'public, max-age=86400'
    D2Service.icons_json
  end

  get '/recordings/tts/voices' do
    content_type :json
    TtsService.voices.to_json
  end

  post '/recordings/tts' do
    payload = if request.content_type.to_s.include?('application/json')
                (JSON.parse(request.body.read) rescue {})
              else
                params
              end
    payload = {} unless payload.is_a?(Hash)

    text  = (payload['text']  || payload[:text]).to_s
    voice = (payload['voice'] || payload[:voice]).to_s
    rate  = (payload['rate']  || payload[:rate]).to_s

    res = TtsService.synthesize(text, voice: voice, rate: rate)
    unless res[:ok]
      content_type :json
      status 422
      return { ok: false, error: res[:error] }.to_json
    end

    content_type res[:content_type]
    resp_headers = {
      'X-TTS-Engine' => res[:engine].to_s,
      'X-TTS-Cached' => (res[:cached] ? '1' : '0')
    }
    if res[:duration].is_a?(Numeric) && res[:duration] > 0
      resp_headers['X-TTS-Duration'] = res[:duration].round(3).to_s
    end
    if res[:timings].is_a?(Array) && !res[:timings].empty?
      compact = res[:timings].map { |t| [t['s'] || t[:s], t['e'] || t[:e], t['pe'] || t[:pe]] }
      timings_json = JSON.generate(compact)
      resp_headers['X-TTS-Timings'] = timings_json if timings_json.bytesize <= 4096
    end
    headers resp_headers
    res[:data]
  rescue StandardError => e
    content_type :json
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/recordings/whiteboard/compile' do
    content_type :json
    payload = if request.content_type.to_s.include?('application/json')
                (JSON.parse(request.body.read) rescue {})
              else
                params
              end
    payload = {} unless payload.is_a?(Hash)

    source = (payload['source'] || payload[:source]).to_s
    layout = (payload['layout'] || payload[:layout] || 'tala').to_s
    theme  = (payload['theme']  || payload[:theme]  || '0').to_s
    sketch = payload.key?('sketch') ? payload['sketch'] : (payload.key?(:sketch) ? payload[:sketch] : true)
    wk     = (payload['walkthrough'] || payload[:walkthrough]).to_s.strip
    wk     = session[:walkthrough].to_s.strip if wk.empty?

    result = D2Service.render_scenes(source, layout: layout, theme: theme, sketch: sketch, walkthrough: wk)
    unless result[:ok]
      status 422
      return { ok: false, error: result[:error] }.to_json
    end

    {
      ok:     true,
      d2:     result[:d2],
      layout: result[:layout],
      theme:  result[:theme],
      sketch: result[:sketch],
      scenes: result[:scenes],
      steps:  result[:scenes]
    }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  get '/recordings/:id/whiteboard' do
    content_type :json
    path = RecordingService.path_for(params[:id], walkthrough: params[:walkthrough] || session[:walkthrough])
    halt 404, { ok: false, error: 'Recording not found' }.to_json unless path && File.file?(path)

    if path.end_with?(RecordingService::WB_EXT)
      wb_data = (JSON.parse(File.read(path, encoding: 'UTF-8')) rescue {})
      wb_data = {} unless wb_data.is_a?(Hash)
      wb_obj = {
        'source' => wb_data['source'].to_s,
        'config' => wb_data['config'].is_a?(Hash) ? wb_data['config'] : {}
      }
      return {
        ok:         true,
        id:         params[:id].to_s,
        is_live:    true,
        title:      wb_data['title'].to_s,
        has_source: !wb_obj['source'].strip.empty?,
        whiteboard: wb_obj
      }.to_json
    end

    ext = File.extname(path)
    sidecar = File.join(File.dirname(path), "#{File.basename(path, ext)}.json")
    meta = (File.file?(sidecar) ? JSON.parse(File.read(sidecar, encoding: 'UTF-8')) : {}) rescue {}
    meta = {} unless meta.is_a?(Hash)
    wb = meta['whiteboard']
    {
      ok:         true,
      id:         params[:id].to_s,
      is_live:    false,
      title:      meta['title'].to_s,
      has_source: wb.is_a?(Hash) && !wb['source'].to_s.strip.empty?,
      whiteboard: wb.is_a?(Hash) ? wb : nil
    }.to_json
  end

  post '/recordings/:id/whiteboard' do
    content_type :json
    payload = if request.content_type.to_s.include?('application/json')
                (JSON.parse(request.body.read) rescue {})
              else
                params
              end
    payload = {} unless payload.is_a?(Hash)

    wk = (payload['walkthrough'] || payload[:walkthrough] || params[:walkthrough] || session[:walkthrough]).to_s.strip
    path = RecordingService.path_for(params[:id], walkthrough: wk)
    halt 404, { ok: false, error: 'Recording not found' }.to_json unless path && File.file?(path)

    source = (payload['source'] || payload[:source]).to_s
    halt 422, { ok: false, error: 'Whiteboard script is empty' }.to_json if source.strip.empty?

    config = payload['config'] || payload[:config] || {}
    config = {} unless config.is_a?(Hash)
    title = (payload['title'] || payload[:title]).to_s.strip

    if path.end_with?(RecordingService::WB_EXT)
      updated = RecordingService.update_whiteboard_step(
        params[:id],
        title:       title.empty? ? nil : title,
        source:      source,
        config:      config,
        walkthrough: wk
      )
      halt 500, { ok: false, error: 'Failed to update whiteboard step' }.to_json unless updated
      return { ok: true, id: updated[:id], is_live: true, title: updated[:title] }.to_json
    end

    ext = File.extname(path)
    sidecar = File.join(File.dirname(path), "#{File.basename(path, ext)}.json")
    meta = (File.file?(sidecar) ? JSON.parse(File.read(sidecar, encoding: 'UTF-8')) : {}) rescue {}
    meta = {} unless meta.is_a?(Hash)
    meta['title'] = title unless title.empty?
    meta['whiteboard'] = {
      'source' => source,
      'config' => config
    }
    File.write(sidecar, JSON.pretty_generate(meta))

    { ok: true, id: params[:id].to_s, is_live: false, title: meta['title'].to_s }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/recordings/d2/preview' do
    content_type :json
    format = params[:format].to_s.downcase
    format = 'svg' unless %w[svg txt].include?(format)
    layout = params[:layout].to_s
    theme  = params[:theme].to_s
    sketch = params[:sketch].to_s
    ascii_mode = params[:ascii_mode].to_s
    wk = params[:walkthrough].to_s.strip
    wk = session[:walkthrough].to_s.strip if wk.empty?
    result = D2Service.render(
      params[:source].to_s,
      format: format, layout: layout, theme: theme, sketch: sketch, ascii_mode: ascii_mode, walkthrough: wk
    )
    unless result[:ok]
      status 422
      return { ok: false, error: result[:error] }.to_json
    end

    if format == 'txt'
      { ok: true, ascii: result[:data].dup.force_encoding('UTF-8'), d2: result[:d2] }.to_json
    else
      { ok: true, svg: result[:data].dup.force_encoding('UTF-8'), d2: result[:d2] }.to_json
    end
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/recordings/d2' do
    content_type :json
    source = params[:source].to_s
    format = params[:format].to_s.downcase
    format = 'svg' unless D2Service::FORMATS.include?(format)
    layout = params[:layout].to_s
    theme  = params[:theme].to_s
    sketch = params[:sketch].to_s
    base   = params[:base].to_s.strip
    name   = params[:name].to_s.strip
    name   = 'diagram' if name.empty?

    wk = params[:walkthrough].to_s.strip
    wk = session[:walkthrough].to_s.strip if wk.empty?

    result = D2Service.render(
      source,
      format: format, layout: layout, theme: theme, sketch: sketch, walkthrough: wk
    )
    unless result[:ok]
      status 422
      return { ok: false, error: result[:error] }.to_json
    end

    saved = RecordingService.save_diagram(
      result[:data], name,
      walkthrough: wk, source: source, format: format, base: base, source_ext: RecordingService::D2_EXT
    )

    {
      ok:       true,
      filename: saved['filename'],
      base:     saved['base'],
      kind:     saved['kind'],
      url:      "images/#{saved['filename']}",
      web_url:  "/recordings/images/#{saved['filename']}",
      d2:       result[:d2]
    }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/recordings/mermaid' do
    content_type :json
    source = params[:source].to_s
    svg    = params[:svg].to_s
    base   = params[:base].to_s.strip
    name   = params[:name].to_s.strip
    name   = 'diagram' if name.empty?

    if source.strip.empty?
      status 422
      return { ok: false, error: 'Diagram source is empty' }.to_json
    end
    if source.bytesize > 256 * 1024
      status 422
      return { ok: false, error: 'Diagram source is too large' }.to_json
    end
    if svg.strip.empty? || !svg.include?('<svg') || !svg.include?('</svg>')
      status 422
      return { ok: false, error: 'Rendered Mermaid SVG is missing or invalid' }.to_json
    end
    if svg.bytesize > 8 * 1024 * 1024
      status 422
      return { ok: false, error: 'Rendered SVG is too large' }.to_json
    end

    # Ensure standalone SVG has xmlns and explicit numeric width/height for <img>, PDF, and DOCX
    clean_svg = svg.dup
    clean_svg.sub!(/<svg\b([^>]*)>/i) do
      attrs = $1.dup
      attrs << ' xmlns="http://www.w3.org/2000/svg"' unless attrs.match?(/\bxmlns\s*=/i)
      if (vb_m = attrs.match(/\bviewBox\s*=\s*["']\s*[\d.eE+-]+[\s,]+[\d.eE+-]+[\s,]+([\d.eE+-]+)[\s,]+([\d.eE+-]+)\s*["']/i))
        w_px = [vb_m[1].to_f.ceil, 1].max
        h_px = [vb_m[2].to_f.ceil, 1].max
        if attrs.match?(/\bwidth\s*=\s*["'][^"']*%[^"']*["']/i)
          attrs.sub!(/\bwidth\s*=\s*["'][^"']*["']/i, %(width="#{w_px}"))
        elsif !attrs.match?(/\bwidth\s*=/i)
          attrs << %( width="#{w_px}")
        end
        if attrs.match?(/\bheight\s*=\s*["'][^"']*%[^"']*["']/i)
          attrs.sub!(/\bheight\s*=\s*["'][^"']*["']/i, %(height="#{h_px}"))
        elsif !attrs.match?(/\bheight\s*=/i)
          attrs << %( height="#{h_px}")
        end
      end
      "<svg#{attrs}>"
    end

    wk = params[:walkthrough].to_s.strip
    wk = session[:walkthrough].to_s.strip if wk.empty?

    saved = RecordingService.save_diagram(
      clean_svg, name,
      walkthrough: wk, source: source, format: 'svg', base: base, source_ext: RecordingService::MMD_EXT
    )

    {
      ok:       true,
      filename: saved['filename'],
      base:     saved['base'],
      kind:     saved['kind'],
      url:      "images/#{saved['filename']}",
      web_url:  "/recordings/images/#{saved['filename']}"
    }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  get '/recordings/images/:filename' do
    headers 'Access-Control-Allow-Origin' => '*'
    headers 'Cache-Control' => 'no-cache, must-revalidate'

    wk = params[:walkthrough].to_s.strip
    wk = params[:set].to_s.strip if wk.empty?
    wk = session[:walkthrough].to_s.strip if wk.empty?

    if wk.empty? && request.referer
      begin
        ref_uri = URI.parse(request.referer)
        if ref_uri.query
          q = Rack::Utils.parse_nested_query(ref_uri.query)
          wk = q['walkthrough'].to_s.strip if q['walkthrough']
        end
      rescue StandardError
      end
    end

    path = RecordingService.image_path(params[:filename], walkthrough: (wk.empty? ? nil : wk))
    halt 404, 'Image not found' unless path

    headers 'ETag' => %("#{File.mtime(path).to_i}-#{File.size(path)}")
    headers 'Last-Modified' => File.mtime(path).httpdate

    ext = File.extname(path).downcase
    mime = case ext
           when '.png'          then 'image/png'
           when '.jpg', '.jpeg' then 'image/jpeg'
           when '.gif'          then 'image/gif'
           when '.svg'
             magic = (File.binread(path, 8) rescue '')
             magic.start_with?("\x89PNG".b) ? 'image/png' : 'image/svg+xml'
           when '.webp'         then 'image/webp'
           when '.jxl'          then 'image/jxl'
           else 'application/octet-stream'
           end

    send_file path, type: mime, disposition: 'inline'
  end

  get '/recordings/:walkthrough/images/:filename' do
    headers 'Access-Control-Allow-Origin' => '*'
    headers 'Cache-Control' => 'no-cache, must-revalidate'

    path = RecordingService.image_path(params[:filename], walkthrough: params[:walkthrough])
    halt 404, 'Image not found' unless path

    headers 'ETag' => %("#{File.mtime(path).to_i}-#{File.size(path)}")
    headers 'Last-Modified' => File.mtime(path).httpdate

    ext = File.extname(path).downcase
    mime = case ext
           when '.png'          then 'image/png'
           when '.jpg', '.jpeg' then 'image/jpeg'
           when '.gif'          then 'image/gif'
           when '.svg'
             magic = (File.binread(path, 8) rescue '')
             magic.start_with?("\x89PNG".b) ? 'image/png' : 'image/svg+xml'
           when '.webp'         then 'image/webp'
           when '.jxl'          then 'image/jxl'
           else 'application/octet-stream'
           end

    send_file path, type: mime, disposition: 'inline'
  end

  get %r{/recordings(?:/recordings)+/images/(.+)} do |filename|
    redirect "/recordings/images/#{filename}"
  end

  get '/images/:filename' do
    qs = request.query_string.to_s.empty? ? '' : "?#{request.query_string}"
    redirect "/recordings/images/#{params[:filename]}#{qs}"
  end

  get '/recordings/:id/docx' do
    fn_param = params[:filename] ? "&filename=#{Rack::Utils.escape_path(params[:filename])}" : ""
    redirect "/recordings/#{Rack::Utils.escape_path(params[:id])}?download=1&format=docx#{fn_param}"
  end

  get '/recordings/:id/pdf' do
    fn_param = params[:filename] ? "&filename=#{Rack::Utils.escape_path(params[:filename])}" : ""
    redirect "/recordings/#{Rack::Utils.escape_path(params[:id])}?download=1&format=pdf#{fn_param}"
  end

  get '/recordings/:id' do
    headers 'Access-Control-Allow-Origin' => '*'
    path = RecordingService.path_for(params[:id])
    halt 404, 'Recording not found' unless path

    ext = File.extname(path).downcase
    if RecordingService::IMAGE_EXTS.include?(ext)
      mime = case ext
             when '.png'          then 'image/png'
             when '.jpg', '.jpeg' then 'image/jpeg'
             when '.gif'          then 'image/gif'
             when '.svg'
               magic = (File.binread(path, 8) rescue '')
               magic.start_with?("\x89PNG".b) ? 'image/png' : 'image/svg+xml'
             when '.webp'         then 'image/webp'
             when '.jxl'          then 'image/jxl'
             else 'application/octet-stream'
             end
      return send_file path, type: mime, disposition: 'inline'
    end

    if RecordingService::VIDEO_EXTS.include?(ext)
      mime = (ext == '.mp4') ? 'video/mp4' : 'video/webm'
      disposition = params[:download] ? 'attachment' : 'inline'

      download_filename = File.basename(path)
      if params[:download]
        if !params[:filename].to_s.strip.empty?
          custom_name = params[:filename].to_s.strip
          custom_name = File.basename(custom_name)
          custom_name = custom_name.gsub(/[^a-zA-Z0-9_.-]+/, '_').sub(/\A_+/, '').sub(/_+\z/, '')
          download_filename = custom_name.downcase.end_with?(ext) ? custom_name : "#{custom_name}#{ext}" unless custom_name.empty?
        else
          rec_meta = RecordingService.meta(path)
          title = rec_meta && rec_meta[:title].to_s.strip
          if title && !title.empty? && title != 'Browser Recording'
            slug = title.gsub(/[^a-zA-Z0-9_.-]+/, '_').sub(/\A_+/, '').sub(/_+\z/, '')
            download_filename = "#{slug}#{ext}" unless slug.empty?
          end
        end
      end

      WebmFixer.ensure_seekable(path) if ext == '.webm'

      if params[:format] == 'zip' || params[:package] == '1'
        id_clean = File.basename(path, ext)
        base_out = File.basename(download_filename, ext)
        zip_filename = "#{base_out}.zip"

        sidecar = File.join(File.dirname(path), "#{id_clean}.json")
        sidecar = File.join(RecordingService.dir, "#{id_clean}.json") unless File.file?(sidecar)

        tmp = Tempfile.new(['video_export', '.zip'])
        tmp.close
        begin
          Zip::File.open(tmp.path, create: true) do |zipfile|
            zipfile.add("#{id_clean}#{ext}", path)
            zipfile.add("#{id_clean}.json", sidecar) if File.file?(sidecar)
          end
          zip_bytes = File.binread(tmp.path)
          content_type 'application/zip'
          attachment zip_filename
          return zip_bytes
        ensure
          File.delete(tmp.path) if File.exist?(tmp.path)
        end
      end

      headers['Accept-Ranges'] = 'bytes'
      return send_file path,
                       filename:    download_filename,
                       type:        mime,
                       disposition: disposition
    end

    is_md = path.end_with?(RecordingService::MD_EXT)
    if is_md && (params[:format] == 'docx' || params[:docx] == '1')
      custom_name = params[:filename].to_s.strip
      custom_name = File.basename(custom_name)
      custom_name = custom_name.gsub(/[^a-zA-Z0-9_.-]+/, '_').sub(/\A_+/, '').sub(/_+\z/, '')

      base_name = if !custom_name.empty? && custom_name != '.docx'
                    File.basename(custom_name, '.*')
                  else
                    File.basename(path, RecordingService::MD_EXT)
                  end

      docx_filename = if !custom_name.empty? && custom_name != '.docx'
                        custom_name.downcase.end_with?('.docx') ? custom_name : "#{custom_name}.docx"
                      else
                        "#{base_name}.docx"
                      end

      walkthrough = params[:walkthrough].to_s.strip
      walkthrough = RecordingService.walkthrough_for(path) if walkthrough.empty?

      content = File.read(path, encoding: 'UTF-8') rescue ''
      res = RecordingService.convert_markdown_to_docx(content, filename: docx_filename, walkthrough: walkthrough)

      if res[:ok]
        return send_file res[:path],
                         filename:    docx_filename,
                         type:        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                         disposition: 'attachment'
      else
        halt 500, (res[:error] || 'Failed to export DOCX')
      end
    end

    if is_md && (params[:format] == 'pdf' || params[:pdf] == '1')
      custom_name = params[:filename].to_s.strip
      custom_name = File.basename(custom_name)
      custom_name = custom_name.gsub(/[^a-zA-Z0-9_.-]+/, '_').sub(/\A_+/, '').sub(/_+\z/, '')

      base_name = if !custom_name.empty? && custom_name != '.pdf'
                    File.basename(custom_name, '.*')
                  else
                    File.basename(path, RecordingService::MD_EXT)
                  end

      pdf_filename = if !custom_name.empty? && custom_name != '.pdf'
                       custom_name.downcase.end_with?('.pdf') ? custom_name : "#{custom_name}.pdf"
                     else
                       "#{base_name}.pdf"
                     end

      walkthrough = params[:walkthrough].to_s.strip
      walkthrough = RecordingService.walkthrough_for(path) if walkthrough.empty?

      content = File.read(path, encoding: 'UTF-8') rescue ''
      rec_meta = RecordingService.meta(path)
      step_title = rec_meta && !rec_meta[:title].to_s.strip.empty? ? rec_meta[:title].to_s.strip : nil
      res = RecordingService.convert_markdown_to_pdf(content, filename: pdf_filename, walkthrough: walkthrough, title: step_title)

      if res[:ok]
        return send_file res[:path],
                         filename:    pdf_filename,
                         type:        'application/pdf',
                         disposition: 'attachment'
      else
        halt 500, (res[:error] || 'Failed to export PDF')
      end
    end

    if is_md && (params[:bundle] == '1' || params[:format] == 'zip')
      custom_name = params[:filename].to_s.strip
      custom_name = File.basename(custom_name)
      custom_name = custom_name.gsub(/[^a-zA-Z0-9_.-]+/, '_').sub(/\A_+/, '').sub(/_+\z/, '')

      base_name = if !custom_name.empty? && custom_name != '.zip'
                    File.basename(custom_name, '.*')
                  else
                    File.basename(path, RecordingService::MD_EXT)
                  end

      zip_filename = if !custom_name.empty? && custom_name != '.zip'
                       custom_name.downcase.end_with?('.zip') ? custom_name : "#{custom_name}.zip"
                     else
                       "#{base_name}.zip"
                     end

      # Clean up older export note zip files (>1 hour old)
      Dir.glob(File.join(RecordingService.dir, 'export_note_*_*.zip')).each do |old_zip|
        File.delete(old_zip) rescue nil if File.mtime(old_zip) < (Time.now - 3600)
      end

      zip_path = File.join(RecordingService.dir, "export_note_#{SecureRandom.hex(4)}_#{zip_filename}")

      content = File.read(path) rescue ''
      rewritten_content = content.gsub(%r{(?:(?:\.?/)?(?:recordings?/+)+|(?:\./)?|/)images/([a-zA-Z0-9_.-]+)}, 'images/\1')

      walkthrough = params[:walkthrough].to_s.strip
      walkthrough = RecordingService.walkthrough_for(path) if walkthrough.empty?
      images_to_add = {}
      content.scan(%r{(?:(?:\.?/)?(?:recordings?/+)+|(?:\./)?|/)images/([a-zA-Z0-9_.-]+)}).flatten.uniq.each do |img_name|
        img_path = RecordingService.image_path(img_name, walkthrough: walkthrough)
        images_to_add[img_name] = img_path if img_path && File.file?(img_path)
      end

      Zip::File.open(zip_path, create: true) do |zipfile|
        zipfile.get_output_stream("#{base_name}.md") do |io|
          io.write(rewritten_content)
        end
        sidecar_json = File.join(File.dirname(path), "#{base_name}.json")
        sidecar_json = File.join(RecordingService.dir, "#{base_name}.json") unless File.file?(sidecar_json)
        zipfile.add("#{base_name}.json", sidecar_json) if File.file?(sidecar_json)

        images_to_add.each do |img_name, img_path|
          zipfile.add("images/#{img_name}", img_path)
          RecordingService::DIAGRAM_SOURCE_EXTS.each do |src_ext|
            sidecar = File.join(
              File.dirname(img_path),
              "#{File.basename(img_name, File.extname(img_name))}#{src_ext}"
            )
            if File.file?(sidecar) && !zipfile.find_entry("images/#{File.basename(sidecar)}")
              zipfile.add("images/#{File.basename(sidecar)}", sidecar)
            end
          end
        end
      end

      return send_file zip_path,
                       filename:    zip_filename,
                       type:        'application/zip',
                       disposition: 'attachment'
    end

    is_fc = path.end_with?(RecordingService::FC_EXT)
    is_wb = path.end_with?(RecordingService::WB_EXT)
    content_type_str = if is_fc || is_wb
                         'application/json; charset=utf-8'
                       elsif is_md
                         'text/markdown; charset=utf-8'
                       elsif params[:download]
                         'application/x-asciicast'
                       else
                         'application/x-asciicast; charset=utf-8'
                       end
    disposition = params[:download] ? 'attachment' : 'inline'

    download_filename = File.basename(path)
    if params[:download]
      if !params[:filename].to_s.strip.empty?
        custom_name = params[:filename].to_s.strip
        custom_name = File.basename(custom_name)
        custom_name = custom_name.gsub(/[^a-zA-Z0-9_.-]+/, '_').sub(/\A_+/, '').sub(/_+\z/, '')
        if !custom_name.empty?
          ext = is_wb ? RecordingService::WB_EXT : (is_fc ? '.json' : (is_md ? RecordingService::MD_EXT : RecordingService::EXT))
          download_filename = custom_name.downcase.end_with?(ext) ? custom_name : "#{custom_name}#{ext}"
        end
      else
        rec_meta = RecordingService.meta(path)
        title = rec_meta && rec_meta[:title].to_s.strip
        if title && !title.empty?
          slug = title.gsub(/[^a-zA-Z0-9_.-]+/, '_').sub(/\A_+/, '').sub(/_+\z/, '')
          if !slug.empty?
            ext = is_wb ? RecordingService::WB_EXT : (is_fc ? '.json' : (is_md ? RecordingService::MD_EXT : RecordingService::EXT))
            download_filename = "#{slug}#{ext}"
          end
        end
      end
    end

    send_file path,
              filename:    download_filename,
              type:        content_type_str,
              disposition: disposition
  end

#  post '/recordings/:id/meta' do
#    halt 403, 'Invalid recording id' unless RecordingService.valid_id?(params[:id])
#    
#    title = params[:title].to_s.strip
#    RecordingService.update_meta(params[:id], title: title) if RecordingService.respond_to?(:update_meta)
#
#    redirect '/demo'
#  end

  post '/recordings/:id/meta' do
    halt 403, 'Invalid recording id' unless RecordingService.valid_id?(params[:id])

    title = params[:title].to_s.strip
    wks   = RecordingService.load_walkthroughs
    slug  = params[:walkthrough].to_s
    slug  = wks.keys.first.to_s unless wks.key?(slug)

    res = if RecordingService.respond_to?(:rename_recording)
            RecordingService.rename_recording(params[:id], title, walkthrough: slug)
          else
            RecordingService.update_meta(params[:id], title: title)
            { ok: true, id: params[:id], title: title }
          end
    new_id = (res.is_a?(Hash) && res[:ok] && res[:id]) ? res[:id] : params[:id]

    if request.xhr? || request.accept?('application/json') || request.media_type == 'application/json'
      content_type :json
      return { ok: (res.is_a?(Hash) ? res[:ok] != false : true), id: new_id, old_id: params[:id], title: title }.to_json
    end

    redirect "/demo?walkthrough=#{slug}&recording=#{new_id}"
  end

  post '/recordings/:id/status' do
    halt 403, 'Invalid recording id' unless RecordingService.valid_id?(params[:id])

    raw_status = params[:status]
    raw_walkthrough = params[:walkthrough].to_s.strip
    if raw_status.nil? && (request.media_type == 'application/json' || request.content_type =~ /application\/json/)
      begin
        body_json = JSON.parse(request.body.read)
        if body_json.is_a?(Hash)
          raw_status = body_json['status']
          raw_walkthrough = body_json['walkthrough'].to_s.strip if raw_walkthrough.empty? && body_json['walkthrough']
        end
      rescue StandardError
      end
    end

    status_val = raw_status.to_s.strip.downcase.tr(' ', '_')
    allowed = %w[done open in_progress none]
    halt 400, 'Invalid status' unless allowed.include?(status_val)

    updated = RecordingService.update_status(params[:id], status_val, walkthrough: raw_walkthrough)
    halt 404, 'Recording not found' unless updated

    status_resp = (status_val == 'none' ? nil : status_val)

    if request.xhr? || request.accept?('application/json') || request.media_type == 'application/json'
      content_type :json
      return { ok: true, id: params[:id], status: status_resp }.to_json
    end

    wks  = RecordingService.load_walkthroughs
    slug = params[:walkthrough].to_s
    slug = wks.keys.first.to_s unless wks.key?(slug)
    redirect "/demo?walkthrough=#{slug}&recording=#{params[:id]}"
  end

  post '/recordings/:id/tags' do
    halt 403, 'Invalid recording id' unless RecordingService.valid_id?(params[:id])

    raw_tags = params[:tags]
    raw_walkthrough = params[:walkthrough].to_s.strip
    if raw_tags.nil? && (request.media_type == 'application/json' || request.content_type =~ /application\/json/)
      begin
        body_json = JSON.parse(request.body.read)
        if body_json.is_a?(Hash)
          raw_tags = body_json['tags']
          raw_walkthrough = body_json['walkthrough'].to_s.strip if raw_walkthrough.empty? && body_json['walkthrough']
        end
      rescue StandardError
      end
    end

    updated_tags = RecordingService.update_tags(params[:id], raw_tags, walkthrough: raw_walkthrough)
    halt 404, 'Recording not found' if updated_tags.nil?

    content_type :json
    { ok: true, id: params[:id], tags: updated_tags }.to_json
  end

  post '/recordings/:id/move' do
    halt 403, 'Invalid recording id' unless RecordingService.valid_id?(params[:id])

    target_wk = params[:target_walkthrough].to_s.strip
    source_wk = params[:walkthrough].to_s.strip
    if target_wk.empty? && (request.media_type == 'application/json' || request.content_type =~ /application\/json/)
      begin
        body_json = JSON.parse(request.body.read)
        if body_json.is_a?(Hash)
          target_wk = body_json['target_walkthrough'].to_s.strip
          source_wk = body_json['walkthrough'].to_s.strip if source_wk.empty? && body_json['walkthrough']
        end
      rescue StandardError
      end
    end

    res = RecordingService.move_step_to_walkthrough(
      params[:id],
      target_slug: target_wk,
      source_slug: source_wk.empty? ? nil : source_wk
    )
    content_type :json
    status(res[:ok] ? 200 : 400)
    res.to_json
  end

  post '/recordings/:id/duration' do
    halt 403, 'Invalid recording id' unless RecordingService.valid_id?(params[:id])

    raw_dur = params[:duration]
    if raw_dur.nil? && (request.media_type == 'application/json' || request.content_type =~ /application\/json/)
      begin
        body_json = JSON.parse(request.body.read)
        raw_dur = body_json['duration'] if body_json.is_a?(Hash)
      rescue StandardError
      end
    end

    dur = raw_dur.to_f
    if dur <= 0
      halt 400, { ok: false, error: 'Invalid duration' }.to_json
    end

    updated = RecordingService.update_duration(params[:id], dur)
    content_type :json
    { ok: updated, id: params[:id], duration: dur, label: RecordingService.duration_label(dur) }.to_json
  end

  get '/recordings/:id/info' do
    halt 403, { ok: false, error: 'Invalid recording id' }.to_json unless RecordingService.valid_id?(params[:id])
    info = RecordingService.step_info(params[:id])
    halt 404, { ok: false, error: 'Recording not found' }.to_json unless info
    content_type :json
    { ok: true, info: info }.to_json
  end

  get '/recordings/:id/annotations' do
    halt 403, { ok: false, error: 'Invalid recording id' }.to_json unless RecordingService.valid_id?(params[:id])
    content_type :json
    annotations = RecordingService.get_annotations(params[:id])
    { ok: true, id: params[:id], annotations: annotations }.to_json
  end

  post '/recordings/:id/annotations' do
    halt 403, { ok: false, error: 'Invalid recording id' }.to_json unless RecordingService.valid_id?(params[:id])
    content_type :json
    data = json_or_form_params
    raw = data['annotations'] || data[:annotations]
    if raw.nil? && params[:annotations]
      raw = (JSON.parse(params[:annotations]) rescue [])
    end
    annotations = raw.is_a?(Array) ? raw : []
    if RecordingService.save_annotations(params[:id], annotations)
      { ok: true, id: params[:id], count: annotations.size }.to_json
    else
      halt 404, { ok: false, error: 'Recording not found' }.to_json
    end
  end

  post '/recordings/:id/delete' do
    halt 403, 'Invalid recording id' unless RecordingService.valid_id?(params[:id])

    slug = params[:walkthrough].to_s
    deleted = RecordingService.delete(params[:id], walkthrough: slug)
    halt 404, 'Recording not found' unless deleted

    session.delete("last_recording_#{slug}") if session["last_recording_#{slug}"] == params[:id]

    if request.xhr? || request.media_type == 'application/json' || request.env['HTTP_ACCEPT'].to_s.strip.start_with?('application/json')
      content_type :json
      return { ok: true, id: params[:id] }.to_json
    end

    wks  = RecordingService.load_walkthroughs
    if wks.key?(slug)
      redirect "/demo?walkthrough=#{slug}"
    else
      redirect '/demo'
    end
  end

  post '/recordings/reorder' do
    content_type :json
    body = request.body.read
    halt 400, { ok: false, error: 'Empty request body' }.to_json if body.empty?

    data = JSON.parse(body)
    ordered_ids = data['order']
    wks = RecordingService.load_walkthroughs
    walkthrough_slug = data['walkthrough'] || session[:walkthrough] || wks.keys.first.to_s
    
    halt 400, { ok: false, error: 'Invalid order data' }.to_json unless ordered_ids.is_a?(Array)

    if RecordingService.respond_to?(:update_walkthrough_order)
      RecordingService.update_walkthrough_order(walkthrough_slug, ordered_ids, folders_map: data['folders'])
    elsif RecordingService.respond_to?(:reorder!)
      RecordingService.reorder!(ordered_ids)
    end

    { ok: true }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/walkthroughs/create' do
    name = params[:name].to_s.strip
    name = "New Notebook" if name.empty?
    doc_type = params[:doc_type].to_s.strip
    custom_doc_type = params[:doc_type_custom].to_s.strip
    doc_type = custom_doc_type if doc_type == '__custom__' && !custom_doc_type.empty?
    doc_type = '' if doc_type == '__custom__'
    slug = RecordingService.create_walkthrough(name, doc_type: doc_type.empty? ? nil : doc_type)
    redirect "/demo?walkthrough=#{slug}"
  end

  post '/walkthroughs/:slug/doc_type' do
    content_type :json
    data = json_or_form_params
    doc_type = data['doc_type'].to_s.strip
    slug, norm = RecordingService.set_walkthrough_doc_type(params[:slug].to_s, doc_type)
    {
      ok: true,
      slug: slug,
      doc_type: norm,
      label: RecordingService.doc_type_label(norm),
      profile: RecordingService.doc_type_profile(norm)
    }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/walkthroughs/:slug/rename' do
    old_slug = params[:slug].to_s
    slug, = RecordingService.rename_walkthrough(old_slug, params[:name].to_s)
    if old_slug != slug
      session[:walkthrough] = slug if session[:walkthrough] == old_slug
      prev_rec = session.delete("last_recording_#{old_slug}")
      session["last_recording_#{slug}"] = prev_rec if prev_rec && !prev_rec.to_s.empty?
    end
    rec = params[:recording].to_s
    redirect_url = "/demo?walkthrough=#{Rack::Utils.escape_path(slug)}"
    redirect_url += "&recording=#{Rack::Utils.escape_path(rec)}" if RecordingService.valid_id?(rec)
    redirect redirect_url
  end

  post '/walkthroughs/:slug/delete' do
    slug = params[:slug].to_s
    delete_recs = %w[1 true yes on].include?(params[:delete_recordings].to_s.downcase)
    RecordingService.delete_walkthrough(slug, delete_recordings: delete_recs)
    session.delete(:walkthrough) if session[:walkthrough] == slug
    redirect '/demo'
  end

  post '/walkthroughs/:slug/markdown' do
    slug = params[:slug].to_s
    title = params[:title].to_s.strip
    template = params[:template].to_s.strip
    after_id = params[:after_id].to_s.strip
    after_id = session["last_recording_#{slug}"].to_s.strip if after_id.empty?
    id = RecordingService.create_markdown_step(
      slug,
      title: title.empty? ? nil : title,
      after_id: after_id.empty? ? nil : after_id,
      template: template.empty? ? nil : template
    )
    redirect "/demo?walkthrough=#{slug}&recording=#{id}"
  end

  post '/walkthroughs/:slug/flashcards' do
    slug = params[:slug].to_s
    title = params[:title].to_s.strip
    title = 'Flashcards' if title.empty?
    after_id = params[:after_id].to_s.strip
    after_id = session["last_recording_#{slug}"].to_s.strip if after_id.empty?
    id = RecordingService.create_flashcard_step(slug, title: title, after_id: after_id.empty? ? nil : after_id)
    if request.xhr? || request.media_type == 'application/json'
      content_type :json
      return { ok: true, id: id, title: title }.to_json
    end
    redirect "/demo?walkthrough=#{slug}&recording=#{id}"
  end

  post '/walkthroughs/:slug/whiteboard' do
    content_type :json
    slug = params[:slug].to_s
    payload = if request.content_type.to_s.include?('application/json')
                (JSON.parse(request.body.read) rescue {})
              else
                params
              end
    payload = {} unless payload.is_a?(Hash)

    title = (payload['title'] || payload[:title]).to_s.strip
    title = 'Whiteboard Animation' if title.empty?
    source = (payload['source'] || payload[:source]).to_s
    halt 422, { ok: false, error: 'Whiteboard script is empty' }.to_json if source.strip.empty?

    config = payload['config'] || payload[:config] || {}
    config = {} unless config.is_a?(Hash)
    after_id = (payload['after_id'] || payload[:after_id]).to_s.strip
    after_id = session["last_recording_#{slug}"].to_s.strip if after_id.empty?

    id = RecordingService.create_whiteboard_step(
      slug,
      title:    title,
      source:   source,
      config:   config,
      after_id: after_id.empty? ? nil : after_id
    )
    { ok: true, id: id, title: title, walkthrough: slug }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/walkthroughs/:slug/folder' do
    slug = params[:slug].to_s
    title = params[:title].to_s.strip
    title = 'New Folder' if title.empty?
    after_id = params[:after_id].to_s.strip
    after_id = session["last_recording_#{slug}"].to_s.strip if after_id.empty?
    id = RecordingService.create_folder_step(slug, title: title, after_id: after_id.empty? ? nil : after_id)
    if request.xhr? || request.media_type == 'application/json'
      content_type :json
      return { ok: true, id: id, title: title }.to_json
    end
    redirect "/demo?walkthrough=#{slug}"
  end

  post '/walkthroughs/:slug/folder/:id/toggle' do
    content_type :json
    slug = params[:slug].to_s
    id   = params[:id].to_s
    halt 403, { ok: false, error: 'Invalid folder id' }.to_json unless RecordingService.valid_id?(id)
    data = json_or_form_params
    collapsed = data.key?('collapsed') ? %w[1 true yes on].include?(data['collapsed'].to_s.downcase) : nil
    next_state = RecordingService.toggle_folder_collapsed(slug, id, collapsed: collapsed)
    halt 404, { ok: false, error: 'Folder not found' }.to_json if next_state.nil?
    { ok: true, id: id, collapsed: next_state }.to_json
  end

  get '/walkthroughs/:slug/images/inventory' do
    content_type :json
    RecordingService.image_inventory(params[:slug].to_s).to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/walkthroughs/:slug/images/delete' do
    content_type :json
    raw_files = params[:filenames] || params[:filename]
    filenames = if raw_files.is_a?(Array)
                  raw_files
                elsif raw_files.to_s.start_with?('[')
                  begin
                    JSON.parse(raw_files.to_s)
                  rescue StandardError
                    [raw_files.to_s]
                  end
                elsif raw_files
                  [raw_files.to_s]
                else
                  []
                end

    slug = params[:slug].to_s
    deleted = []
    failed = []

    filenames.each do |fn|
      clean_fn = fn.to_s.strip
      next if clean_fn.empty?
      if RecordingService.delete_image(slug, clean_fn)
        deleted << clean_fn
      else
        failed << clean_fn
      end
    end

    status (failed.empty? || !deleted.empty?) ? 200 : 422
    { ok: !deleted.empty?, deleted: deleted, failed: failed, count: deleted.size, filename: filenames.first }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/walkthroughs/:slug/images/delete-unused' do
    content_type :json
    count = RecordingService.delete_unused_images(params[:slug].to_s)
    { ok: true, deleted: count }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  get '/walkthroughs/:slug/graphviz/sources' do
    content_type :json
    RecordingService.diagram_sources(params[:slug].to_s).to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  get '/walkthroughs/:slug/graphviz/sources/:base' do
    content_type :json
    info = RecordingService.diagram_source_info(params[:slug].to_s, params[:base].to_s)
    halt 404, { ok: false, error: 'Diagram not found' }.to_json unless info

    { ok: true, base: params[:base].to_s, source: info[:source], kind: info[:kind] }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/walkthroughs/:slug/graphviz/sources/:base/delete' do
    content_type :json
    slug = params[:slug].to_s
    base = params[:base].to_s.strip
    halt 400, { ok: false, error: 'Invalid diagram name' }.to_json unless RecordingService.diagram_base_valid?(base)

    key, = RecordingService.walkthrough_entry(slug)
    scoped_dir = RecordingService.ensure_images_dir(key)

    svg_name = "#{base}.svg"
    png_name = "#{base}.png"

    # Check if used by any markdown note in this set
    refs = RecordingService.image_references(key)
    if refs.key?(svg_name) || refs.key?(png_name)
      status 422
      return { ok: false, error: 'Diagram is in use and cannot be deleted.' }.to_json
    end

    deleted = false
    [svg_name, png_name].each do |fname|
      deleted = true if RecordingService.delete_image(key, fname)
    end

    # Also remove .dot / .d2 if orphaned without an image
    RecordingService::DIAGRAM_SOURCE_EXTS.each do |src_ext|
      src_file = File.join(scoped_dir, "#{base}#{src_ext}")
      if File.file?(src_file)
        File.delete(src_file)
        deleted = true
      end

      global_src = File.join(RecordingService.ensure_images_dir, "#{base}#{src_ext}")
      unless RecordingService.other_sets_reference_image?(svg_name, except_slug: key) ||
             RecordingService.other_sets_reference_image?(png_name, except_slug: key)
        File.delete(global_src) if File.file?(global_src)
      end
    end

    if deleted
      { ok: true }.to_json
    else
      status 404
      { ok: false, error: 'Diagram not found' }.to_json
    end
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/walkthroughs/:slug/graphviz/sources/:base/rename' do
    content_type :json
    slug = params[:slug].to_s
    base = params[:base].to_s.strip
    new_base = (params[:new_base] || params[:name]).to_s.strip
    result = RecordingService.rename_diagram(slug, base, new_base)
    unless result[:ok]
      status 422
      return result.to_json
    end

    result.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/recordings/:id/active' do
    slug = params[:walkthrough].to_s
    if RecordingService.valid_id?(params[:id])
      session["last_recording_#{slug}"] = params[:id].to_s unless slug.empty?
      session[:walkthrough] = slug unless slug.empty?
    end
    content_type :json
    { ok: true }.to_json
  end

  get '/recordings/:id/content' do
    halt 403, 'Invalid recording id' unless RecordingService.valid_id?(params[:id])
    target_id = params[:id]
    unless RecordingService.path_for(target_id, check_renamed: false)
      resolved = RecordingService.resolve_renamed_id(target_id)
      target_id = resolved if resolved
    end
    content = RecordingService.read_content(target_id)
    halt 404, 'Markdown step not found' if content.nil?
    content_type 'text/plain; charset=utf-8'
    content
  end

  post '/recordings/:id/content' do
    content_type :json
    halt 403, { ok: false, error: 'Invalid recording id' }.to_json unless RecordingService.valid_id?(params[:id])

    req_id = params[:id]
    target_id = req_id
    unless RecordingService.path_for(target_id, check_renamed: false)
      resolved = RecordingService.resolve_renamed_id(target_id)
      target_id = resolved if resolved
    end

    body = request.body.read
    commit_flag = false
    commit_msg = nil
    new_title = nil

    content = if request.media_type == 'application/json'
                begin
                  parsed = JSON.parse(body)
                  commit_flag = (parsed['commit'] == true || parsed['commit'] == 'true')
                  commit_msg = parsed['message'].to_s if parsed['message']
                  new_title = parsed['title'].to_s.strip if parsed['title']
                  parsed['content'].to_s
                rescue StandardError
                  params[:content].to_s
                end
              else
                commit_flag = (params[:commit] == 'true')
                commit_msg = params[:message].to_s if params[:message]
                new_title = params[:title].to_s.strip if params[:title]
                params[:content] || body
              end

    if new_title && !new_title.empty? && RecordingService.respond_to?(:update_meta)
      RecordingService.update_meta(target_id, title: new_title)
    end

    ok = RecordingService.update_content(target_id, content, commit: commit_flag, commit_message: commit_msg)
    halt 500, { ok: false, error: 'Failed to save content' }.to_json unless ok

    path = RecordingService.path_for(target_id)
    meta_info = path ? RecordingService.meta(path) : {}

    { ok: true, id: target_id, old_id: req_id, title: meta_info[:title] }.to_json
  end

  # --- Git Versioning Endpoints ---

  get '/recordings/git/history' do
    content_type :json
    slug = params[:walkthrough] || params[:slug]
    path = params[:path]
    limit = params[:limit] || 40
    commits = RecordingGitService.history(slug: slug, path: path, limit: limit)
    { ok: true, commits: commits }.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  get '/recordings/git/diff/:hash' do
    content_type :json
    slug = params[:walkthrough] || params[:slug]
    path = params[:path]
    result = if params[:hash] == 'working' || params[:hash] == 'workdir'
               RecordingGitService.diff_working(path: path, slug: slug)
             else
               RecordingGitService.diff(params[:hash], slug: slug, path: path)
             end
    unless result[:ok]
      status 422
      return result.to_json
    end
    result.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  get '/recordings/git/show' do
    content_type :json
    hash = params[:hash].to_s.strip
    path = params[:path].to_s.strip
    slug = params[:walkthrough] || params[:slug]
    result = RecordingGitService.show_file(hash, path, slug: slug)
    unless result[:ok]
      status 422
      return result.to_json
    end
    result.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/recordings/git/commit' do
    content_type :json
    p = json_or_form_params
    msg = (p[:message] || p['message']).to_s.strip
    slug = (p[:walkthrough] || p['walkthrough'] || p[:slug] || p['slug']).to_s.strip
    path = (p[:path] || p['path']).to_s.strip
    msg = "Manual commit: #{Time.now.strftime('%Y-%m-%d %H:%M:%S')}" if msg.empty?
    files = nil
    if !path.empty?
      clean_path = path
      if !slug.empty? && slug != 'default' && !clean_path.start_with?("#{slug}/")
        clean_path = File.join(slug, clean_path)
      end
      files = [clean_path]
    elsif !slug.empty? && slug != 'default'
      files = [slug]
    end
    result = RecordingGitService.commit(msg, files: files, slug: slug)
    unless result[:ok]
      status 422
      return result.to_json
    end
    result.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/recordings/git/snapshot' do
    content_type :json
    p = json_or_form_params
    msg = (p[:message] || p['message']).to_s.strip
    slug = (p[:walkthrough] || p['walkthrough'] || p[:slug] || p['slug']).to_s.strip
    path = (p[:path] || p['path']).to_s.strip
    msg = "Manual snapshot: #{Time.now.strftime('%Y-%m-%d %H:%M:%S')}" if msg.empty?
    files = nil
    if !path.empty?
      clean_path = path
      if !slug.empty? && slug != 'default' && !clean_path.start_with?("#{slug}/")
        clean_path = File.join(slug, clean_path)
      end
      files = [clean_path]
    elsif !slug.empty? && slug != 'default'
      files = [slug]
    end
    result = RecordingGitService.commit(msg, files: files, slug: slug)
    unless result[:ok]
      status 422
      return result.to_json
    end
    result.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/recordings/git/discard' do
    content_type :json
    p = json_or_form_params
    path = (p[:path] || p['path']).to_s.strip
    slug = p[:walkthrough] || p['walkthrough'] || p[:slug] || p['slug']
    result = RecordingGitService.discard_working(path, slug: slug)
    unless result[:ok]
      status 422
      return result.to_json
    end
    result.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  post '/recordings/git/restore' do
    content_type :json
    p = json_or_form_params
    hash = (p[:hash] || p['hash']).to_s.strip
    path = (p[:path] || p['path']).to_s.strip
    slug = p[:walkthrough] || p['walkthrough'] || p[:slug] || p['slug']
    msg = p[:message] || p['message']
    result = RecordingGitService.restore_file(hash, path, slug: slug, message: msg)
    unless result[:ok]
      status 422
      return result.to_json
    end
    result.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end

  get '/recordings/git/status' do
    content_type :json
    slug = params[:walkthrough] || params[:slug]
    result = RecordingGitService.status(slug: slug)
    result.to_json
  rescue StandardError => e
    status 500
    { ok: false, error: e.message }.to_json
  end
end
