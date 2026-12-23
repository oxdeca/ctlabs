# -----------------------------------------------------------------------------
# File        : ctlabs/services/d2_template_engine.rb
# Description : ERB templating engine and building blocks DSL for D2 diagrams
# License     : MIT License
# -----------------------------------------------------------------------------

require 'erb'
require_relative 'graphviz_template_engine'

class D2TemplateContext
  def initialize
    @indent = 0
  end

  def pad
    '  ' * @indent
  end

  def safe_id(id)
    id.to_s.strip.gsub(/[^a-zA-Z0-9_.-]/, '_')
  end

  def safe_label(text)
    text.to_s.gsub('"', '\"')
  end

  def d2_header(title = nil, direction: 'down', theme: :slate, sketch: false, layout: nil)
    t = GraphvizTemplateContext::THEMES[theme.to_sym] || GraphvizTemplateContext::THEMES[:slate]
    lines = []
    if sketch || layout
      lines << "#{pad}vars: {"
      lines << "#{pad}  d2-config: {"
      lines << "#{pad}    sketch: true" if sketch
      lines << "#{pad}    layout-engine: #{layout}" if layout
      lines << "#{pad}  }"
      lines << "#{pad}}"
    end
    lines << "#{pad}direction: #{direction}" if direction && !direction.to_s.strip.empty?
    lines << "#{pad}style.fill: \"#{t[:bgcolor]}\""
    lines << "#{pad}**.style.fill: \"#{t[:node_fill]}\""
    lines << "#{pad}**.style.stroke: \"#{t[:node_border]}\""
    lines << "#{pad}**.style.font-color: \"#{t[:node_text]}\""
    lines << "#{pad}(** -> **)[*].style.stroke: \"#{t[:edge_color]}\""
    lines << "#{pad}(** -> **)[*].style.font-color: \"#{t[:edge_text]}\""
    if title && !title.to_s.strip.empty?
      lines << "#{pad}_title: \"#{safe_label(title)}\" {"
      lines << "#{pad}  near: top-center"
      lines << "#{pad}  shape: text"
      lines << "#{pad}  style.font-size: 20"
      lines << "#{pad}  style.bold: true"
      lines << "#{pad}  style.font-color: \"#{t[:title_color]}\""
      lines << "#{pad}}"
    end
    lines.join("\n") + "\n"
  end

  def node(id, name: nil, subtitle: nil, icon: nil, shape: nil, color: nil, fillcolor: nil, **attr)
    sid = safe_id(id)
    lbl = name ? name.to_s : sid
    lbl = "#{lbl}\\n#{subtitle}" if subtitle && !subtitle.to_s.strip.empty?

    props = []
    props << "#{pad}  shape: #{shape}" if shape && !shape.to_s.strip.empty?
    if icon && !icon.to_s.strip.empty?
      raw_icon = icon.to_s.strip
      icon_ref = (raw_icon.include?(':') || raw_icon.include?('.') || raw_icon.include?('/')) ? raw_icon : "net:#{raw_icon}"
      formatted_icon = (icon_ref =~ /\Ahttps?:\/\//i || icon_ref.match?(/\s/)) ? %("#{icon_ref}") : icon_ref
      props << "#{pad}  icon: #{formatted_icon}"
    end
    props << "#{pad}  style.stroke: \"#{color}\"" if color
    props << "#{pad}  style.fill: \"#{fillcolor}\"" if fillcolor
    attr.each do |k, v|
      next if v.nil?
      key = k.to_s.tr('_', '-')
      val = (v == true || v == false || v.is_a?(Numeric)) ? v.to_s : %("#{safe_label(v)}")
      props << "#{pad}  #{key}: #{val}"
    end

    if props.empty?
      "#{pad}#{sid}: \"#{safe_label(lbl)}\"\n"
    else
      "#{pad}#{sid}: \"#{safe_label(lbl)}\" {\n#{props.join("\n")}\n#{pad}}\n"
    end
  end

  def host(id, name: nil, subtitle: nil, icon: :host, **attr)
    node(id, name: name, subtitle: subtitle, icon: icon, **attr)
  end

  def server(id, name: nil, subtitle: nil, icon: :server, **attr)
    node(id, name: name, subtitle: subtitle, icon: icon, **attr)
  end

  def router(id, name: nil, subtitle: nil, icon: :router, **attr)
    node(id, name: name, subtitle: subtitle, icon: icon, **attr)
  end

  def switch(id, name: nil, subtitle: nil, icon: :switch, **attr)
    node(id, name: name, subtitle: subtitle, icon: icon, **attr)
  end

  def firewall(id, name: nil, subtitle: nil, icon: :firewall, **attr)
    node(id, name: name, subtitle: subtitle, icon: icon, **attr)
  end

  def gateway(id, name: nil, subtitle: nil, icon: :gateway, **attr)
    node(id, name: name, subtitle: subtitle, icon: icon, **attr)
  end

  def loadbalancer(id, name: nil, subtitle: nil, icon: :loadbalancer, **attr)
    node(id, name: name, subtitle: subtitle, icon: icon, **attr)
  end

  def cloud(id, name: nil, subtitle: nil, icon: :cloud, **attr)
    node(id, name: name, subtitle: subtitle, icon: icon, **attr)
  end

  def database(id, name: nil, engine: nil, subtitle: nil, icon: :database, shape: 'cylinder', **attr)
    sub = subtitle || engine
    node(id, name: name, subtitle: sub, icon: icon, shape: shape, **attr)
  end

  def k8s_pod(id, name: nil, namespace: nil, subtitle: nil, icon: :k8s_pod, **attr)
    sub = subtitle || namespace
    node(id, name: name, subtitle: sub, icon: icon, **attr)
  end

  def client(id, name: nil, subtitle: nil, shape: 'person', **attr)
    node(id, name: name, subtitle: subtitle, shape: shape, **attr)
  end

  def queue(id, name: nil, subtitle: nil, shape: 'queue', **attr)
    node(id, name: name, subtitle: subtitle, shape: shape, **attr)
  end

  def microservice(id, name: nil, subtitle: nil, shape: 'hexagon', **attr)
    node(id, name: name, subtitle: subtitle, shape: shape, **attr)
  end

  def container_start(id, label: nil, dashed: false, color: nil, fillcolor: nil, layout: nil, shape: nil, **attr)
    sid = safe_id(id)
    lbl = label ? label.to_s : sid
    out = +"#{pad}#{sid}: \"#{safe_label(lbl)}\" {\n"
    out << "#{pad}  shape: #{shape}\n" if shape && !shape.to_s.strip.empty?
    out << "#{pad}  style.stroke-dash: 3\n" if dashed
    out << "#{pad}  style.stroke: \"#{color}\"\n" if color
    out << "#{pad}  style.fill: \"#{fillcolor}\"\n" if fillcolor
    attr.each do |k, v|
      next if v.nil?
      key = k.to_s.tr('_', '-')
      val = (v == true || v == false || v.is_a?(Numeric)) ? v.to_s : %("#{safe_label(v)}")
      out << "#{pad}  #{key}: #{val}\n"
    end
    @indent += 1
    out << self.layout(layout) if layout
    out
  end

  def container_end
    @indent = [@indent - 1, 0].max
    "#{pad}}\n"
  end

  def container(id, label: nil, dashed: false, color: nil, fillcolor: nil, layout: nil, shape: nil, **attr, &block)
    header = container_start(id, label: label, dashed: dashed, color: color, fillcolor: fillcolor, layout: layout, shape: shape, **attr)
    if block_given?
      erbout = begin
        eval('_erbout', block.binding)
      rescue NameError
        nil
      end

      if erbout
        erbout << header
        yield
        erbout << container_end
        ''
      else
        res = header.dup
        res << yield.to_s
        res << container_end
      end
    else
      header + container_end
    end
  end

  def link(from, to, label: nil, dashed: false, animated: false, bidirectional: false, color: nil, font_color: nil, stroke_width: nil, **attr)
    op = bidirectional ? '<->' : '->'
    lbl = (label && !label.to_s.strip.empty?) ? ": \"#{safe_label(label)}\"" : ''
    props = []
    props << "#{pad}  style.stroke-dash: 4" if dashed
    props << "#{pad}  style.animated: true" if animated
    props << "#{pad}  style.stroke: \"#{color}\"" if color
    props << "#{pad}  style.font-color: \"#{font_color}\"" if font_color
    props << "#{pad}  style.stroke-width: #{stroke_width}" if stroke_width
    attr.each do |k, v|
      next if v.nil?
      key = k.to_s.tr('_', '-')
      val = (v == true || v == false || v.is_a?(Numeric)) ? v.to_s : %("#{safe_label(v)}")
      props << "#{pad}  #{key}: #{val}"
    end
    if props.empty?
      "#{pad}#{safe_id(from)} #{op} #{safe_id(to)}#{lbl}\n"
    else
      "#{pad}#{safe_id(from)} #{op} #{safe_id(to)}#{lbl} {\n#{props.join("\n")}\n#{pad}}\n"
    end
  end

  def links(from, *to_nodes, label: nil, dashed: false, animated: false, bidirectional: false, color: nil, font_color: nil, stroke_width: nil, **attr)
    to_nodes.flatten.map { |t| link(from, t, label: label, dashed: dashed, animated: animated, bidirectional: bidirectional, color: color, font_color: font_color, stroke_width: stroke_width, **attr) }.join
  end

  def chain(*nodes, label: nil, dashed: false, animated: false, bidirectional: false, color: nil, font_color: nil, stroke_width: nil, **attr)
    list = nodes.flatten
    return '' if list.size < 2
    list.each_cons(2).map { |a, b| link(a, b, label: label, dashed: dashed, animated: animated, bidirectional: bidirectional, color: color, font_color: font_color, stroke_width: stroke_width, **attr) }.join
  end

  def layout(kind = :orthogonal, columns: nil, rows: nil, map: nil, center: nil, **opts)
    k = kind.to_s.strip.downcase
    k = 'orthogonal' if k.empty?
    props = []
    if map
      raw_rows = if map.is_a?(Array)
                   map.map do |row|
                     row.is_a?(Array) ? row.map { |cell| cell.to_s.strip }.reject(&:empty?).join('  ') : row.to_s.strip
                   end.reject(&:empty?)
                 else
                   map.to_s.strip.lines.map(&:rstrip).reject { |l| l.strip.empty? }
                 end
      if raw_rows.any?
        map_lines = raw_rows.map { |l| "#{pad}    #{l}" }.join("\n")
        props << "#{pad}  map: |\n#{map_lines}\n#{pad}  |"
      end
    end
    props << "#{pad}  columns: #{columns}" if columns
    props << "#{pad}  rows: #{rows}" if rows
    props << "#{pad}  center: #{safe_id(center)}" if center
    opts.each do |ok, ov|
      next if ov.nil?
      key = ok.to_s.tr('_', '-')
      val = (ov == true || ov == false || ov.is_a?(Numeric)) ? ov.to_s : %("#{safe_label(ov)}")
      props << "#{pad}  #{key}: #{val}"
    end
    if props.empty?
      "#{pad}layout: #{k}\n"
    else
      "#{pad}layout: #{k} {\n#{props.join("\n")}\n#{pad}}\n"
    end
  end

  def sequence_diagram
    layout(:sequence)
  end

  def get_binding
    binding
  end
end

class D2TemplateEngine
  def self.template?(source)
    source.to_s.include?('<%')
  end

  def self.render(source)
    ctx = D2TemplateContext.new
    erb = ERB.new(source.to_s, trim_mode: '-')
    erb.filename = '(d2_template)'
    d2 = erb.result(ctx.get_binding)
    { ok: true, d2: d2 }
  rescue SyntaxError, StandardError => e
    { ok: false, error: "D2 template error: #{GraphvizTemplateEngine.sanitize_error_message(e.message)}" }
  end
end
