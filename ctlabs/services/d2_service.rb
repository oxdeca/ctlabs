# -----------------------------------------------------------------------------
# File        : ctlabs/services/d2_service.rb
# Description : Render D2 diagram source to SVG/PNG for walkthrough diagrams
# License     : MIT License
# -----------------------------------------------------------------------------

require 'open3'
require 'tmpdir'
require 'fileutils'
require 'digest'
require 'net/http'
require 'uri'
require_relative 'graphviz_template_engine'
require_relative 'd2_template_engine'

class D2Service
  MAX_SOURCE_BYTES = 256 * 1024
  TIMEOUT_SECONDS  = 15
  FORMATS          = %w[svg png txt].freeze
  LAYOUTS          = %w[dagre elk tala].freeze
  ASCII_MODES      = %w[extended standard].freeze
  MAX_ERROR_BYTES  = 4000

  NET_ICONS_DIR     = File.expand_path('../assets/net-icons', __dir__).freeze
  D2_ICONS_FILE     = File.expand_path('../config/d2_icons.json', __dir__).freeze
  D2_ICON_CACHE_DIR = '/tmp/ctlabs-d2-icons'
  D2_BIN            = File.executable?('/usr/local/bin/d2') ? '/usr/local/bin/d2' : 'd2'

  THEMES = {
    '0'   => 'Neutral Default',
    '1'   => 'Neutral Grey',
    '3'   => 'Flagship Terrastruct',
    '4'   => 'Cool Classics',
    '5'   => 'Mixed Berry Blue',
    '6'   => 'Grape Soda',
    '7'   => 'Aubergine',
    '8'   => 'Colorblind Clear',
    '100' => 'Vanilla Nitro Cola',
    '101' => 'Orange Creamsicle',
    '102' => 'Shirley Temple',
    '103' => 'Earth Tones',
    '104' => 'Everglade Green',
    '105' => 'Buttered Toast',
    '200' => 'Dark Mauve',
    '201' => 'Dark Flagship Terrastruct',
    '300' => 'Terminal',
    '301' => 'Terminal Grayscale',
    '302' => 'Origami',
    '303' => 'C4'
  }.freeze

  ICON_ATTR_RE = /(\bicon\s*:\s*)(?:"([^"]+)"|'([^']+)'|([^\s#;}]+))/i

  def self.icons_json
    @icons_json ||= File.file?(D2_ICONS_FILE) ? File.read(D2_ICONS_FILE, encoding: 'UTF-8') : '[]'
  end

  def self.available?
    system("command -v #{D2_BIN} >/dev/null 2>&1")
  end

  def self.render(source, format: 'svg', layout: 'tala', theme: '0', sketch: false, pad: 32, ascii_mode: 'extended', walkthrough: nil)
    fmt = format.to_s.downcase
    fmt = 'svg' unless FORMATS.include?(fmt)

    lay = layout.to_s.downcase
    lay = 'tala' unless LAYOUTS.include?(lay)

    amode = ascii_mode.to_s.downcase
    amode = 'extended' unless ASCII_MODES.include?(amode)

    thm_raw = theme.to_s.strip.downcase
    ct_theme = defined?(GraphvizTemplateContext) ? GraphvizTemplateContext::THEMES[thm_raw.to_sym] : nil
    thm = if ct_theme
            thm_raw == 'light' ? '0' : '200'
          elsif THEMES.key?(thm_raw)
            thm_raw
          else
            '0'
          end

    use_sketch = [true, 'true', '1', 1, 'on', 'yes'].include?(sketch)

    src = source.to_s
    return { ok: false, error: 'Diagram source is empty' } if src.strip.empty?
    return { ok: false, error: 'Diagram source is too large' } if src.bytesize > MAX_SOURCE_BYTES

    d2_source = src
    if D2TemplateEngine.template?(src)
      tpl_result = D2TemplateEngine.render(src)
      return tpl_result unless tpl_result[:ok]
      d2_source = tpl_result[:d2].to_s
      return { ok: false, error: 'Template generated empty D2 output' } if d2_source.strip.empty?
    end

    Dir.mktmpdir('ctlabs-d2') do |dir|
      processed_src = fmt == 'txt' ? prepare_ascii_source(d2_source) : stage_local_icons(d2_source, dir, walkthrough: walkthrough)
      if ct_theme && fmt != 'txt' && !processed_src.match?(/^\s*style\.fill\s*:/i)
        processed_src = build_ctlabs_theme_preamble(ct_theme) + "\n" + processed_src
      end

      d2_path  = File.join(dir, 'input.d2')
      out_path = File.join(dir, "output.#{fmt}")
      File.write(d2_path, processed_src, encoding: 'UTF-8')

      cmd = [D2_BIN, "--theme=#{thm}", "--pad=#{pad.to_i}"]
      cmd << "--layout=#{lay}" unless processed_src.match?(/^\s*layout-engine\s*:/i)
      cmd << "--ascii-mode=#{amode}" if fmt == 'txt'
      cmd << '--sketch' if use_sketch && fmt != 'txt'
      cmd << d2_path << out_path

      _stdout, stderr, status = run_dot_or_d2 = run_d2(dir, *cmd)

      unless status && status.success? && File.file?(out_path)
        message = stderr.to_s.strip
        message = 'D2 failed to render the diagram' if message.empty?
        message = message.encode('UTF-8', invalid: :replace, undef: :replace)
        return { ok: false, error: message[0, MAX_ERROR_BYTES].scrub }
      end

      data = if fmt == 'svg'
               ensure_svg_dimensions(File.read(out_path, encoding: 'UTF-8'))
             elsif fmt == 'txt'
               File.read(out_path, encoding: 'UTF-8')
             else
               File.binread(out_path)
             end
      { ok: true, data: data, d2: d2_source, format: fmt, layout: lay, theme: thm, sketch: use_sketch }
    end
  rescue StandardError => e
    { ok: false, error: e.message }
  end

  # Extracts `# @scene <key> | <narration>` (and legacy `# @step <key> | <narration>`)
  # annotations and top-level `scenes: { ... }` (or D2 native `steps: { ... }`)
  # board keys, compiling each scene to its own SVG for Whiteboard animation playback.
  # Supports per-scene initial state directives:
  #   - default (`prev`): inherits from previous scene
  #   - `# @clear` / `# @blank` (or `[clear]`): starts from a blank board (keeping global direction/styles)
  #   - `# @from <key_or_num>` (or `[from: 1]`): starts from an earlier scene
  def self.render_scenes(source, layout: 'tala', theme: '0', sketch: true, pad: 32, walkthrough: nil)
    lay = layout.to_s.downcase
    lay = 'tala' unless LAYOUTS.include?(lay)

    thm_raw = theme.to_s.strip.downcase
    ct_theme = defined?(GraphvizTemplateContext) ? GraphvizTemplateContext::THEMES[thm_raw.to_sym] : nil
    thm = if ct_theme
            thm_raw == 'light' ? '0' : '200'
          elsif THEMES.key?(thm_raw)
            thm_raw
          else
            '0'
          end

    use_sketch = [true, 'true', '1', 1, 'on', 'yes'].include?(sketch)

    src = source.to_s
    return { ok: false, error: 'Diagram source is empty' } if src.strip.empty?
    return { ok: false, error: 'Diagram source is too large' } if src.bytesize > MAX_SOURCE_BYTES

    raw_ann = extract_scene_annotations(src)
    narrations = raw_ann[:narrations]
    header_modes = raw_ann[:modes]

    d2_source = src
    if D2TemplateEngine.template?(src)
      tpl_result = D2TemplateEngine.render(src)
      return tpl_result unless tpl_result[:ok]

      d2_source = tpl_result[:d2].to_s
      return { ok: false, error: 'Template generated empty D2 output' } if d2_source.strip.empty?
      tpl_ann = extract_scene_annotations(d2_source)
      narrations = tpl_ann[:narrations].merge(narrations)
      header_modes = tpl_ann[:modes].merge(header_modes)
    end

    parsed_doc = parse_d2_scenes_document(d2_source)
    child_scenes = parsed_doc[:scenes]
    scene_keys = child_scenes.map { |s| s[:key] }

    uses_legacy_zero = scene_keys.include?('1') || (narrations.key?('0') && !narrations.key?('1'))
    root_key = uses_legacy_zero ? '0' : '1'

    all_scenes = [
      {
        idx:        0,
        scene_num:  1,
        key:        root_key,
        is_root:    true,
        start_from: 'blank',
        parent_idx: nil,
        body:       parsed_doc[:root_body]
      }
    ]

    child_scenes.each_with_index do |cs, cidx|
      idx = cidx + 1
      mode = cs[:start_from] || header_modes[cs[:key]] || 'prev'
      parent_idx = nil

      if mode == 'blank'
        parent_idx = nil
      elsif mode == 'prev'
        parent_idx = idx - 1
      else
        ref = mode.to_s.strip
        matched = if ref.casecmp('root').zero?
                    all_scenes[0]
                  else
                    all_scenes[0...idx].find { |cand| cand[:key] == ref || cand[:scene_num].to_s == ref }
                  end
        unless matched
          return { ok: false, error: "Scene '#{cs[:key]}' references unknown earlier scene '#{ref}' in @from directive" }
        end
        parent_idx = matched[:idx]
        mode = matched[:key]
      end

      all_scenes << {
        idx:        idx,
        scene_num:  idx + 1,
        key:        cs[:key],
        is_root:    false,
        start_from: mode,
        parent_idx: parent_idx,
        body:       cs[:body]
      }
    end

    uses_custom_starts = all_scenes[1..].any? { |s| s[:start_from] != 'prev' }
    global_preamble = extract_d2_global_preamble(parsed_doc[:root_body])

    Dir.mktmpdir('ctlabs-d2-scenes') do |dir|
      rendered_scenes = []

      if !uses_custom_starts
        d2_cli_source = normalize_d2_scenes_block(d2_source)
        processed_src = stage_local_icons(d2_cli_source, dir, walkthrough: walkthrough)
        if ct_theme && !processed_src.match?(/^\s*style\.fill\s*:/i)
          processed_src = build_ctlabs_theme_preamble(ct_theme) + "\n" + processed_src
        end

        d2_path = File.join(dir, 'input.d2')
        File.write(d2_path, processed_src, encoding: 'UTF-8')
        has_layout_cfg = processed_src.match?(/^\s*layout-engine\s*:/i)

        all_scenes.each do |sc|
          target = sc[:is_root] ? '' : "steps.#{sc[:key]}"
          out_path = File.join(dir, "scene_#{sc[:idx]}.svg")
          cmd = [D2_BIN, "--theme=#{thm}", "--pad=#{pad.to_i}", "--target=#{target}"]
          cmd << "--layout=#{lay}" unless has_layout_cfg
          cmd << '--sketch' if use_sketch
          cmd << d2_path << out_path

          _stdout, stderr, status = run_d2(dir, *cmd)
          unless status && status.success? && File.file?(out_path)
            message = stderr.to_s.strip
            message = "D2 failed to render scene '#{sc[:key]}'" if message.empty?
            message = message.encode('UTF-8', invalid: :replace, undef: :replace)
            return { ok: false, error: message[0, MAX_ERROR_BYTES].scrub }
          end

          svg = ensure_svg_dimensions(File.read(out_path, encoding: 'UTF-8'))
          narration = if sc[:is_root]
                        narrations[sc[:key]] || narrations['root'] || (sc[:key] == '1' ? narrations['0'] : nil) || ''
                      else
                        narrations[sc[:key]] || ''
                      end
          rendered_scenes << {
            key:        sc[:key],
            is_root:    sc[:is_root],
            start_from: sc[:start_from],
            target:     target,
            narration:  narration,
            svg:        svg
          }
        end
      else
        all_scenes.each do |sc|
          chain = []
          cur = sc
          while cur
            chain.unshift(cur)
            cur = cur[:parent_idx].nil? ? nil : all_scenes[cur[:parent_idx]]
          end

          base_scene = chain.first
          doc_parts = []
          doc_parts << global_preamble unless base_scene[:is_root] || global_preamble.empty?
          doc_parts << base_scene[:body]

          target = ''
          if chain.length > 1
            steps_body = chain[1..].map do |step_sc|
              step_key = step_sc[:key] =~ /\A[a-zA-Z0-9_.-]+\z/ ? step_key_safe(step_sc[:key]) : step_sc[:key].inspect
              "  #{step_key}: {\n#{step_sc[:body]}\n  }"
            end.join("\n")
            doc_parts << "steps: {\n#{steps_body}\n}"
            target = "steps.#{sc[:key]}"
          end

          scene_d2 = doc_parts.join("\n")
          processed_src = stage_local_icons(scene_d2, dir, walkthrough: walkthrough)
          if ct_theme && !processed_src.match?(/^\s*style\.fill\s*:/i)
            processed_src = build_ctlabs_theme_preamble(ct_theme) + "\n" + processed_src
          end

          d2_path = File.join(dir, "input_#{sc[:idx]}.d2")
          File.write(d2_path, processed_src, encoding: 'UTF-8')
          has_layout_cfg = processed_src.match?(/^\s*layout-engine\s*:/i)

          out_path = File.join(dir, "scene_#{sc[:idx]}.svg")
          cmd = [D2_BIN, "--theme=#{thm}", "--pad=#{pad.to_i}", "--target=#{target}"]
          cmd << "--layout=#{lay}" unless has_layout_cfg
          cmd << '--sketch' if use_sketch
          cmd << d2_path << out_path

          _stdout, stderr, status = run_d2(dir, *cmd)
          unless status && status.success? && File.file?(out_path)
            message = stderr.to_s.strip
            message = "D2 failed to render scene '#{sc[:key]}'" if message.empty?
            message = message.encode('UTF-8', invalid: :replace, undef: :replace)
            return { ok: false, error: message[0, MAX_ERROR_BYTES].scrub }
          end

          svg = ensure_svg_dimensions(File.read(out_path, encoding: 'UTF-8'))
          narration = if sc[:is_root]
                        narrations[sc[:key]] || narrations['root'] || (sc[:key] == '1' ? narrations['0'] : nil) || ''
                      else
                        narrations[sc[:key]] || ''
                      end
          rendered_scenes << {
            key:        sc[:key],
            is_root:    sc[:is_root],
            start_from: sc[:start_from],
            target:     target,
            narration:  narration,
            svg:        svg
          }
        end
      end

      { ok: true, d2: d2_source, scenes: rendered_scenes, steps: rendered_scenes, layout: lay, theme: thm, sketch: use_sketch }
    end
  rescue StandardError => e
    { ok: false, error: e.message }
  end

  def self.render_steps(source, **kwargs)
    render_scenes(source, **kwargs)
  end

  def self.count_scenes_in_source(source)
    return 1 if source.to_s.strip.empty?
    parsed = parse_d2_scenes_document(source.to_s)
    1 + parsed[:scenes].length
  rescue StandardError
    1
  end

  def self.step_key_safe(key)
    key.to_s
  end
  private_class_method :step_key_safe

  def self.normalize_start_from_token(raw)
    tok = raw.to_s.strip
    return nil if tok.empty?
    if tok =~ /\A(?:clear|blank|empty|none)\z/i
      'blank'
    elsif tok =~ /\A(?:prev|previous)\z/i
      'prev'
    elsif tok =~ /\Afrom\s*[:=]?\s*([a-zA-Z0-9_.-]+)\z/i
      ref = $1.strip
      return 'blank' if ref =~ /\A(?:clear|blank|empty|none)\z/i
      return 'prev'  if ref =~ /\A(?:prev|previous)\z/i
      ref
    else
      tok
    end
  end
  private_class_method :normalize_start_from_token

  def self.extract_scene_annotations(source)
    narrations = {}
    modes = {}
    source.to_s.each_line do |line|
      if line =~ /^\s*#\s*@(?:scene|step)\s+([a-zA-Z0-9_.-]+)(?:\s*\[([^\]]+)\])?\s*(?:\||:)\s*(.+?)\s*$/i
        key = $1.strip
        mod = $2 ? normalize_start_from_token($2) : nil
        text = $3.strip
        narrations[key] = narrations[key] ? "#{narrations[key]} #{text}" : text
        modes[key] = mod if mod
      end
    end
    { narrations: narrations, modes: modes }
  end
  private_class_method :extract_scene_annotations

  def self.strip_d2_comment(line)
    out = +''
    in_quote = nil
    escaped = false
    line.each_char do |ch|
      if escaped
        out << ch
        escaped = false
        next
      end
      if in_quote
        escaped = true if ch == '\\'
        in_quote = nil if ch == in_quote
        out << ch
      elsif ch == '"' || ch == "'"
        in_quote = ch
        out << ch
      elsif ch == '#'
        break
      else
        out << ch
      end
    end
    out
  end
  private_class_method :strip_d2_comment

  def self.parse_d2_scenes_document(source)
    root_lines = []
    scenes = []
    in_scenes = false
    scenes_depth = 0
    depth = 0
    cur_scene = nil

    source.to_s.each_line do |raw_line|
      code = strip_d2_comment(raw_line)
      opens = code.count('{')
      closes = code.count('}')

      if !in_scenes
        if depth == 0 && code =~ /^\s*(?:scenes|steps)\s*:\s*\{/
          in_scenes = true
          scenes_depth = 1
          depth = [opens - closes, 0].max
          in_scenes = false if depth < scenes_depth
        else
          root_lines << raw_line
          depth = [depth + opens - closes, 0].max
        end
        next
      end

      if cur_scene.nil?
        if depth == scenes_depth && code =~ /^\s*(?:"([^"]+)"|'([^']+)'|([a-zA-Z0-9_.-]+))\s*:\s*\{(.*)$/
          k = ($1 || $2 || $3).to_s.strip
          rest = $4.to_s
          new_depth = [depth + opens - closes, 0].max
          cur_scene = { key: k, body_lines: [] }
          if new_depth <= scenes_depth
            inner = rest.sub(/\}\s*$/, '')
            cur_scene[:body_lines] << "#{inner}\n" unless inner.strip.empty?
            scenes << finalize_parsed_scene(cur_scene) unless k.empty?
            cur_scene = nil
          elsif !rest.strip.empty?
            cur_scene[:body_lines] << "#{rest}\n"
          end
          depth = new_depth
          in_scenes = false if depth < scenes_depth
        else
          depth = [depth + opens - closes, 0].max
          in_scenes = false if depth < scenes_depth
        end
      else
        new_depth = [depth + opens - closes, 0].max
        if new_depth <= scenes_depth
          before_close = raw_line.sub(/\}[^}]*\z/, '')
          cur_scene[:body_lines] << "#{before_close}\n" unless before_close.strip.empty?
          scenes << finalize_parsed_scene(cur_scene) unless cur_scene[:key].empty?
          cur_scene = nil
        else
          cur_scene[:body_lines] << raw_line
        end
        depth = new_depth
        in_scenes = false if depth < scenes_depth
      end
    end

    if cur_scene && !cur_scene[:key].empty?
      scenes << finalize_parsed_scene(cur_scene)
    end

    { root_body: root_lines.join, scenes: scenes }
  end
  private_class_method :parse_d2_scenes_document

  def self.finalize_parsed_scene(scene_hash)
    start_from = nil
    local_depth = 0
    scene_hash[:body_lines].each do |raw_line|
      if local_depth == 0
        if raw_line =~ /^\s*#\s*@(?:clear|blank)\b/i
          start_from = 'blank'
        elsif raw_line =~ /^\s*#\s*@from\s+([a-zA-Z0-9_.-]+)\b/i
          start_from = normalize_start_from_token("from:#{$1}")
        end
      end
      code = strip_d2_comment(raw_line)
      local_depth = [local_depth + code.count('{') - code.count('}'), 0].max
    end
    {
      key:        scene_hash[:key],
      body:       scene_hash[:body_lines].join,
      start_from: start_from
    }
  end
  private_class_method :finalize_parsed_scene

  # Extracts top-level layout/style/vars/classes declarations from the root board
  # so `# @clear` blank scenes inherit global diagram direction & theme rules
  # without inheriting any nodes or connections.
  def self.extract_d2_global_preamble(root_body)
    preamble = []
    depth = 0
    capturing_block = false
    block_depth = 0

    root_body.to_s.each_line do |raw_line|
      code = strip_d2_comment(raw_line)
      opens = code.count('{')
      closes = code.count('}')

      if capturing_block
        preamble << raw_line
        depth = [depth + opens - closes, 0].max
        capturing_block = false if depth < block_depth
        next
      end

      if depth == 0 && code =~ /^\s*(?:direction|layout-engine|(?:\*{1,2}\.)?style(?:\.[a-zA-Z0-9_-]+)?|\(\*\*?\s*->\s*\*\*?\)\[\*\]\.style(?:\.[a-zA-Z0-9_-]+)?|vars|classes)\s*:/i
        preamble << raw_line
        new_depth = [depth + opens - closes, 0].max
        if new_depth > 0
          capturing_block = true
          block_depth = 1
        end
        depth = new_depth
      else
        depth = [depth + opens - closes, 0].max
      end
    end

    preamble.join
  end
  private_class_method :extract_d2_global_preamble

  # Translates top-level `scenes: {` into D2's native incremental `steps: {`
  # before invoking the D2 CLI so whiteboard scripts can use "scenes" consistently.
  def self.normalize_d2_scenes_block(source)
    depth = 0
    source.to_s.lines.map do |raw_line|
      code = strip_d2_comment(raw_line)
      out_line = if depth == 0 && code =~ /^\s*scenes\s*:\s*\{/
                   raw_line.sub(/^(\s*)scenes(\s*:\s*\{)/, '\1steps\2')
                 else
                   raw_line
                 end
      depth += (code.count('{') - code.count('}'))
      depth = 0 if depth < 0
      out_line
    end.join
  end
  private_class_method :normalize_d2_scenes_block

  def self.prepare_ascii_source(source)
    out = source.to_s.dup
    out.gsub!(/^\s*_title:\s*"(?:\\.|[^"])*"\s*\{[^}]*\}\s*\n?/m, '')
    out.gsub!(/^\s*icon\s*:[^\n]*\n?/i, '')
    out
  end
  private_class_method :prepare_ascii_source

  def self.build_ctlabs_theme_preamble(t)
    <<~D2
      style.fill: "#{t[:bgcolor]}"
      **.style.fill: "#{t[:node_fill]}"
      **.style.stroke: "#{t[:node_border]}"
      **.style.font-color: "#{t[:node_text]}"
      (** -> **)[*].style.stroke: "#{t[:edge_color]}"
      (** -> **)[*].style.font-color: "#{t[:edge_text]}"
    D2
  end
  private_class_method :build_ctlabs_theme_preamble

  def self.ensure_svg_dimensions(svg_content)
    svg_content.sub(/<svg\b([^>]*)>/) do |open_tag|
      attrs = $1
      has_w = attrs.match?(/\bwidth\s*=/i)
      has_h = attrs.match?(/\bheight\s*=/i)
      next open_tag if has_w && has_h

      vb = attrs[/\bviewBox\s*=\s*(?:"([^"]+)"|'([^']+)')/i] ? ($1 || $2) : nil
      if vb
        parts = vb.strip.split(/[\s,]+/)
        if parts.length == 4
          w = parts[2]
          h = parts[3]
          extra = +''
          extra << %( width="#{w}") unless has_w
          extra << %( height="#{h}") unless has_h
          next "<svg#{attrs}#{extra}>"
        end
      end
      open_tag
    end
  end
  private_class_method :ensure_svg_dimensions

  def self.stage_local_icons(source, dir, walkthrough: nil)
    staged = {}
    source.gsub(ICON_ATTR_RE) do |full|
      prefix = $1
      ref = ($2 || $3 || $4).to_s.strip
      next full if ref.empty? || ref.start_with?('data:')

      if ref =~ /\Ad2:(.+)\z/i || ref =~ /\Ahttps:\/\/icons\.(?:d2lang|terrastruct)\.com\/(.+)\z/i
        icon_path = $1
        cached = fetch_cached_d2_icon(icon_path)
        if cached && File.file?(cached)
          rel_staged = staged[ref]
          unless rel_staged
            safe_name = File.basename(cached)
            dest = File.join(dir, safe_name)
            FileUtils.cp(cached, dest) unless File.exist?(dest)
            rel_staged = safe_name
            staged[ref] = rel_staged
          end
          next "#{prefix}#{rel_staged}"
        end
        next full
      end

      next full if ref =~ /\Ahttps?:\/\//i

      rel_staged = staged[ref]
      unless rel_staged
        resolved = resolve_icon_file(ref, walkthrough: walkthrough)
        if resolved && File.file?(resolved)
          safe_name = File.basename(resolved).gsub(/[^a-zA-Z0-9_.-]/, '_')
          dest = File.join(dir, safe_name)
          FileUtils.cp(resolved, dest) unless File.exist?(dest)
          rel_staged = safe_name
          staged[ref] = rel_staged
        end
      end

      rel_staged ? "#{prefix}#{rel_staged}" : full
    end
  end
  private_class_method :stage_local_icons

  def self.fetch_cached_d2_icon(icon_path)
    clean_path = icon_path.to_s.strip.sub(/\A\/+/, '')
    return nil if clean_path.empty?

    ext = File.extname(clean_path.split('?').first.to_s).downcase
    ext = '.svg' unless %w[.svg .png .jpg .jpeg .webp].include?(ext)
    FileUtils.mkdir_p(D2_ICON_CACHE_DIR)
    cache_file = File.join(D2_ICON_CACHE_DIR, "d2icon_#{Digest::SHA256.hexdigest(clean_path)[0, 24]}#{ext}")
    return cache_file if File.file?(cache_file) && File.size(cache_file) > 0

    encoded = clean_path.include?('%') ? clean_path : clean_path.split('/').map { |seg| URI.encode_www_form_component(seg).gsub('+', '%20') }.join('/')
    url = URI.parse("https://icons.d2lang.com/#{encoded}")
    res = Net::HTTP.start(url.host, url.port, use_ssl: true, open_timeout: 3, read_timeout: 4) do |http|
      http.get(url.request_uri)
    end
    return nil unless res.is_a?(Net::HTTPSuccess) && !res.body.to_s.empty?

    File.binwrite(cache_file, res.body)
    cache_file
  rescue StandardError
    nil
  end
  private_class_method :fetch_cached_d2_icon

  def self.resolve_icon_file(ref, walkthrough: nil)
    if ref =~ /\Anet:([a-zA-Z0-9_-]+)\z/i || ref =~ /\A(?:\/?net-icons\/)?([a-zA-Z0-9_-]+)\.(?:svg|png)\z/i
      name = $1
      net_svg = File.join(NET_ICONS_DIR, "#{name}.svg")
      return net_svg if File.file?(net_svg)

      net_png = File.join(NET_ICONS_DIR, "#{name}.png")
      return net_png if File.file?(net_png)
    end

    clean_base = File.basename(ref)
    if defined?(RecordingService)
      found = RecordingService.image_path(clean_base, walkthrough: walkthrough)
      return found if found && File.file?(found)
    end

    File.file?(ref) ? File.expand_path(ref) : nil
  end
  private_class_method :resolve_icon_file

  def self.run_d2(dir, *cmd)
    env = { 'D2_CHECK_FOR_UPDATES' => '0' }
    Open3.popen3(env, *cmd, chdir: dir) do |stdin, stdout, stderr, wait_thr|
      stdin.close
      out_thread = Thread.new { stdout.read }
      err_thread = Thread.new { stderr.read }

      unless wait_thr.join(TIMEOUT_SECONDS)
        begin
          Process.kill('KILL', wait_thr.pid)
        rescue StandardError
        end
        wait_thr.join(1)
        out_thread.kill
        err_thread.kill
        return ['', 'D2 render timed out', nil]
      end

      [out_thread.value, err_thread.value, wait_thr.value]
    end
  end
  private_class_method :run_d2
end
