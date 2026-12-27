# -----------------------------------------------------------------------------
# File        : ctlabs/services/cast_renderer.rb
# Description : Pure-Ruby VT100 terminal emulator & SVG screenshot renderer for
#               asciicast (v1/v2/v3) recordings exported to PDF.
# License     : MIT License
# -----------------------------------------------------------------------------

require 'json'

# Replays an asciicast terminal recording through an in-memory VT100 grid and
# renders the resulting viewport as a styled SVG terminal window screenshot.
module CastRenderer
  DEFAULT_FG = '#f8fafc'.freeze
  DEFAULT_BG = '#0f172a'.freeze
  DEFAULT_PALETTE = %w[
    #2e3436 #cc0000 #4e9a06 #c4a000 #3465a4 #75507b #06989a #d3d3d3
    #555753 #ef2929 #8ae234 #fce94f #729fcf #ad7fa8 #34e2e2 #eeeeec
  ].freeze
  CUBE_STEPS = [0, 95, 135, 175, 215, 255].freeze

  module_function

  # Renders an asciicast file at `cast_path` to an SVG file at `out_svg`.
  # Returns `true` on success, `false` if the recording contains no output.
  def render_svg(cast_path, out_svg, title: nil, node: nil)
    return false unless File.file?(cast_path)

    lines = File.readlines(cast_path, encoding: 'UTF-8', invalid: :replace, undef: :replace)
    return false if lines.empty?

    hdr, events = parse_asciicast(lines)
    return false if events.empty?

    cols = (hdr['width'] || hdr.dig('term', 'cols') || 100).to_i.clamp(40, 200)
    rows = (hdr['height'] || hdr.dig('term', 'rows') || 30).to_i.clamp(12, 60)
    theme = hdr['theme'] || hdr.dig('term', 'theme') || {}
    default_fg = safe_color(theme['fg'], DEFAULT_FG)
    default_bg = safe_color(theme['bg'], DEFAULT_BG)
    pal_raw = theme['palette'].to_s.split(':')
    palette = Array.new(16) do |idx|
      safe_color(pal_raw[idx], DEFAULT_PALETTE[idx])
    end

    node_label = hdr.dig('ctlabs', 'node').to_s.strip
    node_label = node.to_s.strip if node_label.empty?
    title_str = title.to_s.strip
    win_label = if !node_label.empty? && !title_str.empty? && node_label.downcase != title_str.downcase
                  "#{node_label} — #{title_str}"
                elsif !title_str.empty?
                  title_str
                elsif !node_label.empty?
                  node_label
                else
                  File.basename(cast_path, '.cast')
                end

    state = replay_events(events, cols: cols, rows: rows, palette: palette)
    final_grid = state[:grid]
    final_cols = state[:cols]
    final_rows = state[:rows]

    return false if nonempty_rows(final_grid).zero?

    svg = build_svg(
      final_grid,
      cols: final_cols,
      rows: final_rows,
      title: "#{win_label} (#{final_cols}×#{final_rows})",
      default_fg: default_fg,
      default_bg: default_bg
    )
    File.write(out_svg, svg, encoding: 'UTF-8')
    true
  rescue StandardError
    false
  end

  def parse_asciicast(lines)
    hdr = JSON.parse(lines[0]) rescue nil
    unless hdr.is_a?(Hash) && hdr['version']
      # Fallback for plain transcript files without asciicast header
      return [{ 'width' => 100, 'height' => 30 }, [['o', lines.join]]]
    end

    events = []
    if hdr['version'].to_i == 1 && hdr['stdout'].is_a?(Array)
      hdr['stdout'].each { |ev| events << ['o', ev[1].to_s] if ev.is_a?(Array) && ev.size >= 2 }
    else
      lines[1..].each do |ln|
        stripped = ln.lstrip
        next if stripped.empty? || stripped.start_with?('#')
        ev = JSON.parse(stripped) rescue nil
        next unless ev.is_a?(Array) && ev.size >= 3

        kind = ev[1].to_s
        events << [kind, ev[2].to_s] if kind == 'o' || kind == 'r'
      end
    end
    [hdr, events]
  end

  def safe_color(val, fallback)
    s = val.to_s.strip
    s =~ /\A#[0-9a-fA-F]{3,8}\z/ ? s : fallback
  end

  def xterm_256_color(idx, palette)
    return palette[idx] if idx >= 0 && idx < 16

    if idx >= 16 && idx <= 231
      n = idx - 16
      return format('#%02x%02x%02x', CUBE_STEPS[n / 36], CUBE_STEPS[(n / 6) % 6], CUBE_STEPS[n % 6])
    elsif idx >= 232 && idx <= 255
      v = 8 + (idx - 232) * 10
      return format('#%02x%02x%02x', v, v, v)
    end
    nil
  end

  def blank_cell
    [' ', nil, nil, false, false, false] # [ch, fg, bg, bold, dim, inverse]
  end

  def make_grid(rows, cols)
    Array.new(rows) { Array.new(cols) { blank_cell } }
  end

  def nonempty_rows(grid)
    grid.count { |row| row.any? { |c| c[0] != ' ' || c[2] } }
  end

  def resize_grid(grid, old_rows, new_rows, new_cols)
    resized = make_grid(new_rows, new_cols)
    [old_rows, new_rows].min.times do |r|
      row = grid[r]
      [row.length, new_cols].min.times { |c| resized[r][c] = row[c].dup }
    end
    resized
  end

  def replay_events(events, cols:, rows:, palette:)
    emu = {
      cols: cols,
      rows: rows,
      grid: make_grid(rows, cols),
      alt_saved: nil,
      rich_snapshot: nil,
      pending: +'',
      cx: 0,
      cy: 0,
      scx: 0,
      scy: 0,
      wrap_pending: false,
      scroll_top: 0,
      scroll_bot: rows - 1,
      fg: nil,
      bg: nil,
      bold: false,
      dim: false,
      inv: false
    }

    events.each do |kind, payload|
      if kind == 'r'
        if payload =~ /\A(\d+)x(\d+)\z/i
          new_cols = $1.to_i.clamp(40, 200)
          new_rows = $2.to_i.clamp(12, 60)
          if new_cols != emu[:cols] || new_rows != emu[:rows]
            emu[:grid] = resize_grid(emu[:grid], emu[:rows], new_rows, new_cols)
            emu[:cols] = new_cols
            emu[:rows] = new_rows
            emu[:scroll_top] = 0
            emu[:scroll_bot] = new_rows - 1
            emu[:cx] = emu[:cx].clamp(0, new_cols - 1)
            emu[:cy] = emu[:cy].clamp(0, new_rows - 1)
            emu[:wrap_pending] = false
          end
        end
      elsif kind == 'o'
        process_output(emu, payload, palette)
      end
    end

    if nonempty_rows(emu[:grid]) <= 2 && emu[:rich_snapshot]
      snap = emu[:rich_snapshot]
      { grid: snap[:grid], cols: snap[:cols], rows: snap[:rows] }
    else
      { grid: emu[:grid], cols: emu[:cols], rows: emu[:rows] }
    end
  end

  def snapshot_rich(emu)
    return unless nonempty_rows(emu[:grid]) >= 3

    emu[:rich_snapshot] = {
      grid: emu[:grid].map { |row| row.map(&:dup) },
      cols: emu[:cols],
      rows: emu[:rows]
    }
  end

  def scroll_up(emu, count = 1)
    count.times do
      emu[:grid].delete_at(emu[:scroll_top])
      emu[:grid].insert(emu[:scroll_bot], Array.new(emu[:cols]) { blank_cell })
    end
  end

  def scroll_down(emu, count = 1)
    count.times do
      emu[:grid].delete_at(emu[:scroll_bot])
      emu[:grid].insert(emu[:scroll_top], Array.new(emu[:cols]) { blank_cell })
    end
  end

  def line_feed(emu)
    emu[:wrap_pending] = false
    if emu[:cy] == emu[:scroll_bot]
      scroll_up(emu, 1)
    elsif emu[:cy] < emu[:rows] - 1
      emu[:cy] += 1
    end
  end

  def process_output(emu, chunk, palette)
    stream = emu[:pending].empty? ? chunk : (emu[:pending] + chunk)
    emu[:pending] = +''
    i = 0
    len = stream.length
    while i < len
      ch = stream[i]
      if ch == "\e"
        if i + 1 >= len
          emu[:pending] = stream[i..]
          return
        end
        nxt = stream[i + 1]
        if nxt == '['
          j = i + 2
          j += 1 while j < len && !(stream[j].ord >= 0x40 && stream[j].ord <= 0x7E)
          if j >= len
            emu[:pending] = stream[i..]
            return
          end
          apply_csi(emu, stream[(i + 2)...j], stream[j], palette)
          i = j + 1
          next
        elsif nxt == ']' || nxt == 'P' || nxt == '_' || nxt == '^' || nxt == 'X'
          j = i + 2
          terminated = false
          while j < len
            if nxt == ']' && stream[j] == "\x07"
              j += 1
              terminated = true
              break
            elsif stream[j] == "\e" && j + 1 < len && stream[j + 1] == '\\'
              j += 2
              terminated = true
              break
            elsif stream[j] == "\e" && j + 1 >= len
              break
            end
            j += 1
          end
          unless terminated
            emu[:pending] = stream[i..]
            return
          end
          i = j
          next
        elsif nxt && '()*+'.include?(nxt)
          if i + 2 >= len
            emu[:pending] = stream[i..]
            return
          end
          i += 3
          next
        elsif nxt == 'M'
          if emu[:cy] == emu[:scroll_top]
            scroll_down(emu, 1)
          elsif emu[:cy] > 0
            emu[:cy] -= 1
          end
          i += 2
          next
        else
          i += 2
          next
        end
      elsif ch == "\r"
        emu[:cx] = 0
        emu[:wrap_pending] = false
      elsif ch == "\n"
        line_feed(emu)
      elsif ch == "\b"
        emu[:cx] -= 1 if emu[:cx] > 0
        emu[:wrap_pending] = false
      elsif ch == "\t"
        emu[:cx] = [emu[:cols] - 1, ((emu[:cx] / 8) + 1) * 8].min
        emu[:wrap_pending] = false
      elsif ch.ord >= 32
        if emu[:wrap_pending]
          emu[:cx] = 0
          line_feed(emu)
        end
        emu[:grid][emu[:cy]][emu[:cx]] = [ch, emu[:fg], emu[:bg], emu[:bold], emu[:dim], emu[:inv]]
        if emu[:cx] >= emu[:cols] - 1
          emu[:wrap_pending] = true
        else
          emu[:cx] += 1
        end
      end
      i += 1
    end
  end

  def apply_csi(emu, params_str, final, palette)
    is_priv = params_str.start_with?('?')
    clean_p = is_priv ? params_str[1..] : params_str
    nums = clean_p.empty? ? [] : clean_p.split(';').map(&:to_i)
    p1 = nums[0] && nums[0] > 0 ? nums[0] : 1
    p1_zero = nums[0] || 0
    cols = emu[:cols]
    rows = emu[:rows]
    grid = emu[:grid]

    case final
    when 'A'
      emu[:cy] = [emu[:scroll_top], emu[:cy] - p1].max
      emu[:wrap_pending] = false
    when 'B'
      emu[:cy] = [emu[:scroll_bot], emu[:cy] + p1].min
      emu[:wrap_pending] = false
    when 'C'
      emu[:cx] = [cols - 1, emu[:cx] + p1].min
      emu[:wrap_pending] = false
    when 'D'
      emu[:cx] = [0, emu[:cx] - p1].max
      emu[:wrap_pending] = false
    when 'E'
      emu[:cy] = [emu[:scroll_bot], emu[:cy] + p1].min
      emu[:cx] = 0
      emu[:wrap_pending] = false
    when 'F'
      emu[:cy] = [emu[:scroll_top], emu[:cy] - p1].max
      emu[:cx] = 0
      emu[:wrap_pending] = false
    when 'G'
      emu[:cx] = (p1 - 1).clamp(0, cols - 1)
      emu[:wrap_pending] = false
    when 'd'
      emu[:cy] = (p1 - 1).clamp(0, rows - 1)
      emu[:wrap_pending] = false
    when 'H', 'f'
      r_num = nums[0] && nums[0] > 0 ? nums[0] : 1
      c_num = nums[1] && nums[1] > 0 ? nums[1] : 1
      emu[:cy] = (r_num - 1).clamp(0, rows - 1)
      emu[:cx] = (c_num - 1).clamp(0, cols - 1)
      emu[:wrap_pending] = false
    when 'J'
      snapshot_rich(emu) if p1_zero == 2 || p1_zero == 3
      if p1_zero == 0
        (emu[:cx]...cols).each { |x| grid[emu[:cy]][x] = blank_cell }
        ((emu[:cy] + 1)...rows).each { |y| grid[y] = Array.new(cols) { blank_cell } }
      elsif p1_zero == 1
        (0...emu[:cy]).each { |y| grid[y] = Array.new(cols) { blank_cell } }
        (0..emu[:cx]).each { |x| grid[emu[:cy]][x] = blank_cell }
      elsif p1_zero == 2 || p1_zero == 3
        emu[:grid] = make_grid(rows, cols)
      end
    when 'K'
      cy = emu[:cy]
      if p1_zero == 0
        (emu[:cx]...cols).each { |x| grid[cy][x] = blank_cell }
      elsif p1_zero == 1
        (0..emu[:cx]).each { |x| grid[cy][x] = blank_cell }
      elsif p1_zero == 2
        grid[cy] = Array.new(cols) { blank_cell }
      end
    when 'X'
      (emu[:cx]...[cols, emu[:cx] + p1].min).each { |x| grid[emu[:cy]][x] = blank_cell }
    when 'P'
      n = [p1, cols - emu[:cx]].min
      n.times do
        grid[emu[:cy]].delete_at(emu[:cx])
        grid[emu[:cy]] << blank_cell
      end
    when '@'
      n = [p1, cols - emu[:cx]].min
      n.times do
        grid[emu[:cy]].insert(emu[:cx], blank_cell)
        grid[emu[:cy]].pop
      end
    when 'L'
      n = [p1, emu[:scroll_bot] - emu[:cy] + 1].min
      n.times do
        grid.delete_at(emu[:scroll_bot])
        grid.insert(emu[:cy], Array.new(cols) { blank_cell })
      end
    when 'M'
      n = [p1, emu[:scroll_bot] - emu[:cy] + 1].min
      n.times do
        grid.delete_at(emu[:cy])
        grid.insert(emu[:scroll_bot], Array.new(cols) { blank_cell })
      end
    when 'S'
      scroll_up(emu, p1)
    when 'T'
      scroll_down(emu, p1)
    when 's'
      emu[:scx] = emu[:cx]
      emu[:scy] = emu[:cy]
    when 'u'
      emu[:cx] = emu[:scx]
      emu[:cy] = emu[:scy]
      emu[:wrap_pending] = false
    when 'r'
      t = (nums[0] && nums[0] > 0 ? nums[0] : 1) - 1
      b = (nums[1] && nums[1] > 0 ? nums[1] : rows) - 1
      if t < b && b < rows
        emu[:scroll_top] = t
        emu[:scroll_bot] = b
      else
        emu[:scroll_top] = 0
        emu[:scroll_bot] = rows - 1
      end
      emu[:cx] = 0
      emu[:cy] = 0
      emu[:wrap_pending] = false
    when 'h', 'l'
      if is_priv && (nums.include?(1049) || nums.include?(1047) || nums.include?(47))
        if final == 'h'
          emu[:alt_saved] ||= [grid.map { |r| r.map(&:dup) }, emu[:rows], emu[:cx], emu[:cy]]
          emu[:grid] = make_grid(rows, cols)
          emu[:cx] = 0
          emu[:cy] = 0
          emu[:wrap_pending] = false
        elsif emu[:alt_saved]
          snapshot_rich(emu)
          saved_grid, saved_rows, scx, scy = emu[:alt_saved]
          emu[:grid] = resize_grid(saved_grid, saved_rows, rows, cols)
          emu[:cx] = scx.clamp(0, cols - 1)
          emu[:cy] = scy.clamp(0, rows - 1)
          emu[:alt_saved] = nil
          emu[:wrap_pending] = false
        end
      end
    when 'm'
      apply_sgr(emu, nums, palette) unless params_str =~ /\A[><=]/
    end
  end

  def apply_sgr(emu, nums, palette)
    codes = nums.empty? ? [0] : nums
    k = 0
    while k < codes.length
      c = codes[k]
      case c
      when 0
        emu[:fg] = nil
        emu[:bg] = nil
        emu[:bold] = false
        emu[:dim] = false
        emu[:inv] = false
      when 1 then emu[:bold] = true
      when 2 then emu[:dim] = true
      when 22
        emu[:bold] = false
        emu[:dim] = false
      when 7 then emu[:inv] = true
      when 27 then emu[:inv] = false
      when 30..37 then emu[:fg] = palette[c - 30]
      when 90..97 then emu[:fg] = palette[c - 90 + 8]
      when 39 then emu[:fg] = nil
      when 40..47 then emu[:bg] = palette[c - 40]
      when 100..107 then emu[:bg] = palette[c - 100 + 8]
      when 49 then emu[:bg] = nil
      when 38
        if codes[k + 1] == 5 && codes[k + 2]
          emu[:fg] = xterm_256_color(codes[k + 2], palette)
          k += 2
        elsif codes[k + 1] == 2 && codes[k + 4]
          emu[:fg] = format('#%02x%02x%02x', codes[k + 2].clamp(0, 255), codes[k + 3].clamp(0, 255), codes[k + 4].clamp(0, 255))
          k += 4
        end
      when 48
        if codes[k + 1] == 5 && codes[k + 2]
          emu[:bg] = xterm_256_color(codes[k + 2], palette)
          k += 2
        elsif codes[k + 1] == 2 && codes[k + 4]
          emu[:bg] = format('#%02x%02x%02x', codes[k + 2].clamp(0, 255), codes[k + 3].clamp(0, 255), codes[k + 4].clamp(0, 255))
          k += 4
        end
      end
      k += 1
    end
  end

  def xml_escape(str)
    str.to_s.gsub('&', '&amp;').gsub('<', '&lt;').gsub('>', '&gt;').gsub('"', '&quot;')
  end

  def build_svg(grid, cols:, rows:, title:, default_fg:, default_bg:)
    last_row = grid.rindex { |r| r.any? { |c| c[0] != ' ' || c[2] } } || 0
    visible_rows = [[last_row + 2, 8].max, rows].min
    visible = grid[0...visible_rows]

    char_w = 7.8
    line_h = 17.0
    pad_x = 14
    pad_y = 12
    bar_h = 30
    svg_w = (pad_x * 2 + cols * char_w).round(1)
    svg_h = (bar_h + pad_y * 2 + visible_rows * line_h).round(1)

    out = +''
    out << %(<svg xmlns="http://www.w3.org/2000/svg" width="#{svg_w}" height="#{svg_h}" viewBox="0 0 #{svg_w} #{svg_h}">\n)
    out << %(<rect x="0" y="0" width="#{svg_w}" height="#{svg_h}" rx="8" ry="8" fill="#{xml_escape(default_bg)}" stroke="#334155" stroke-width="1"/>\n)
    out << %(<path d="M 8 0 H #{svg_w - 8} Q #{svg_w} 0 #{svg_w} 8 V #{bar_h} H 0 V 8 Q 0 0 8 0 Z" fill="#1e293b"/>\n)
    out << %(<circle cx="18" cy="15" r="5" fill="#ef4444"/><circle cx="34" cy="15" r="5" fill="#f59e0b"/><circle cx="50" cy="15" r="5" fill="#22c55e"/>\n)
    out << %(<text x="#{(svg_w / 2.0).round(1)}" y="19" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="11" fill="#94a3b8" font-weight="600">#{xml_escape(title)}</text>\n)

    visible.each_with_index do |row, r_idx|
      y_top = bar_h + pad_y + r_idx * line_h
      y_base = (y_top + 12.8).round(1)
      row_cols = [cols, row.length].min
      c_idx = 0
      while c_idx < row_cols
        cell = row[c_idx]
        fg = cell[5] ? (cell[2] || default_bg) : (cell[1] || default_fg)
        bg = cell[5] ? (cell[1] || default_fg) : cell[2]
        bold = cell[3]
        dim = cell[4]
        run_start = c_idx
        text = +cell[0]
        c_idx += 1

        while c_idx < row_cols
          nc = row[c_idx]
          nfg = nc[5] ? (nc[2] || default_bg) : (nc[1] || default_fg)
          nbg = nc[5] ? (nc[1] || default_fg) : nc[2]
          break if nfg != fg || nbg != bg || nc[3] != bold || nc[4] != dim

          text << nc[0]
          c_idx += 1
        end

        if bg
          rx = (pad_x + run_start * char_w).round(1)
          rw = (text.length * char_w).round(1)
          out << %(<rect x="#{rx}" y="#{y_top.round(1)}" width="#{rw}" height="#{line_h}" fill="#{xml_escape(bg)}"/>\n)
        end

        next if text.strip.empty?

        lead = text[/\A */].length
        trimmed = text[lead..].rstrip
        next if trimmed.empty?

        tx = (pad_x + (run_start + lead) * char_w).round(1)
        attrs = +%(x="#{tx}" y="#{y_base}" font-family="DejaVu Sans Mono, monospace" font-size="12.5" fill="#{xml_escape(fg)}")
        attrs << ' font-weight="bold"' if bold
        attrs << ' fill-opacity="0.65"' if dim
        out << %(<text #{attrs} xml:space="preserve">#{xml_escape(trimmed)}</text>\n)
      end
    end

    out << "</svg>\n"
    out
  end
end
