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
