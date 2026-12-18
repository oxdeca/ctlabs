# -----------------------------------------------------------------------------
# File        : ctlabs/lib/graph.rb
# Description : graph class; creating visualizations
# License     : MIT License
# -----------------------------------------------------------------------------
#
# Desc: creates the various graphs by generating modern graphviz code
#
require 'erb'
require 'base64'
require 'open3'

class Graph
  NET_ICONS_DIR = File.expand_path('../assets/net-icons', __dir__).freeze
  ASSETS_DIR    = File.expand_path('../assets', __dir__).freeze
  attr_reader :colors

  def net_icon_path(kind)
    return nil if kind.nil?
    clean = kind.to_s.gsub(/[^a-zA-Z0-9_-]/, '')
    return nil if clean.empty?
    path = File.join(NET_ICONS_DIR, "#{clean}.png")
    File.file?(path) ? "net-icons/#{clean}.png" : nil
  end

  def net_icon_title(kind, text, color: '#f8fafc', point_size: 16)
    escaped_text = ERB::Util.html_escape(text.to_s)
    icon_ref = net_icon_path(kind)
    if icon_ref
      %(<table border="0" cellborder="0" cellspacing="3" cellpadding="0"><tr><td align="center" valign="middle"><img src="#{icon_ref}"/></td><td align="left" valign="middle"><b><font color="#{color}" point-size="#{point_size}">#{escaped_text}</font></b></td></tr></table>)
    else
      %(<b><font color="#{color}" point-size="#{point_size}">#{escaped_text}</font></b>)
    end
  end

  def inline_svg_net_icons(svg_path)
    return unless File.file?(svg_path)
    svg = File.read(svg_path, encoding: 'UTF-8')
    changed = false
    svg.gsub!(/<image\b([^>]*)\b(?:xlink:)?href=(["'])(?:[^"']*\/)?net-icons\/([a-zA-Z0-9_-]+)\.png\2([^>]*)\/?>(?:\s*<\/image>)?/) do
      attrs = "#{$1} #{$4}"
      icon_name = $3
      png_path = File.join(NET_ICONS_DIR, "#{icon_name}.png")
      vec_path = File.join(NET_ICONS_DIR, "#{icon_name}.svg")
      if File.file?(vec_path)
        vec_src = File.read(vec_path, encoding: 'UTF-8')
        vb = vec_src[/\bviewBox=(["'])([^"']+)\1/i, 2] || '0 0 24 24'
        inner = vec_src.sub(/\A.*?<svg\b[^>]*>/m, '').sub(/<\/svg>\s*\z/m, '')
        x = attrs[/\bx=(["'])([^"']+)\1/i, 2] || '0'
        y = attrs[/\by=(["'])([^"']+)\1/i, 2] || '0'
        w = (attrs[/\bwidth=(["'])([^"']+)\1/i, 2] || '20').sub(/px\z/i, '')
        h = (attrs[/\bheight=(["'])([^"']+)\1/i, 2] || '20').sub(/px\z/i, '')
        changed = true
        %(<svg x="#{x}" y="#{y}" width="#{w}" height="#{h}" viewBox="#{vb}" preserveAspectRatio="xMidYMid meet">#{inner}</svg>)
      elsif File.file?(png_path)
        changed = true
        b64 = Base64.strict_encode64(File.binread(png_path))
        %(<image#{$1} xlink:href="data:image/png;base64,#{b64}"#{$4}/>)
      else
        $&
      end
    end
    File.write(svg_path, svg, encoding: 'UTF-8') if changed
  rescue StandardError
    nil
  end

  def initialize(args)
    @log = args[:log] || LabLog.null
    @log.write "== Graph ==", "debug"
    @log.write "#{__method__}(): args=#{args}", "debug"

    @name    = args[:name]
    @pubdir  = args[:pubdir]
    @nodes   = args[:nodes]
    @links   = args[:links]
    @binding = args[:binding]
    @dotfile = "#{@pubdir}/../#{@name}.dot"

    @colors  = [
      '#ef4444', '#3b82f6', '#22c55e', '#eab308',
      '#a855f7', '#06b6d4', '#f97316', '#ec4899',
      '#84cc16', '#6366f1', '#14b8a6', '#d946ef'
    ]

    # --- AUTO-PORT INJECTOR FOR STANDARD LINKS ---
    (@links || []).each do |l|
      next unless l.is_a?(Array) && l.size >= 2
      n_a_name, int_a = l[0].to_s.split(':')
      n_b_name, int_b = l[1].to_s.split(':')

      n_a = @nodes.find { |n| n.name == n_a_name }
      n_b = @nodes.find { |n| n.name == n_b_name }

      n_a.nics[int_a] = '' if n_a && int_a && !n_a.nics.key?(int_a)
      n_b.nics[int_b] = '' if n_b && int_b && !n_b.nics.key?(int_b)
    end

    # --- AUTO-PORT INJECTOR FOR VPN PEERS ---
    (@nodes || []).each do |node|
      if node.type == 'tunnel' && ['openvpn', 'wireguard', 'ipsec'].include?(node.provider.to_s.downcase)
        if node.peers && node.peers.is_a?(Hash)
          p_local = node.peers['local'] || node.peers[:local] || {}
          p_remote = node.peers['remote'] || node.peers[:remote] || {}

          l_node_name = p_local['node'] || p_local[:node]
          r_node_name = p_remote['node'] || p_remote[:node]

          # Extract the interface names dynamically (e.g. tun0)
          l_int = p_local.keys.find { |k| k.to_s != 'node' } || 'tun0'
          r_int = p_remote.keys.find { |k| k.to_s != 'node' } || 'tun0'

          # Wipe out default empty eth interfaces for pure VPN gateways
          node.nics.delete_if { |k, v| k.start_with?('eth') && v.to_s.empty? }

          # Inject interfaces into the VPN Gateway
          node.nics[l_int] = p_local[l_int] || ''
          node.nics[r_int] = p_remote[r_int] || ''

          # Inject interfaces into the attached Peers
          l_obj = @nodes.find { |n| n.name == l_node_name }
          r_obj = @nodes.find { |n| n.name == r_node_name }

          l_obj.nics[l_int] = p_local[l_int] || '' if l_obj && !l_obj.nics.key?(l_int)
          r_obj.nics[r_int] = p_remote[r_int] || '' if r_obj && !r_obj.nics.key?(r_int)
        end
      end
    end
  end

  # Shared edge-rendering helper for Connection Maps (with ports) and Topology
  # Maps (node-level): draws host->natgw dashed pink edge, local tunnel router
  # -> transit remote gateway dashed teal edge, and anchors non-transit remote
  # cloud nodes behind the transit gateway.
  def render_remote_cloud_edges(target_node: nil, include_ports: false, plane: :data)
    lines = []
    transit_remotes = @nodes.select do |n|
      n.remote? && ((n.plane == 'transit') || (n.nics && n.nics.keys.any? { |k| k.start_with?('tun', 'wg') }))
    end
    transit_gw = transit_remotes.first

    if transit_gw
      gw_tuns = transit_gw.nics.keys.select { |k| k.start_with?('tun', 'wg') }
      gw_tun_nic = (plane == :mgmt && gw_tuns.size > 1) ? gw_tuns[1] : (gw_tuns.first || 'tun0')
      local_tun = if plane == :mgmt
                    @nodes.find { |n| !n.remote? && n.plane == 'mgmt' && n.nics && n.nics.keys.any? { |k| k.start_with?('tun', 'wg') } }
                  else
                    @nodes.find { |n| !n.remote? && n.plane != 'mgmt' && n.nics && n.nics.keys.any? { |k| k.start_with?('tun', 'wg') } }
                  end || @nodes.find { |n| !n.remote? && n.nics && n.nics.key?(gw_tun_nic) }
      if local_tun
        local_tun_nic = local_tun.nics.keys.find { |k| k.start_with?('tun', 'wg') } || gw_tun_nic
        already_linked = @links.any? do |l|
          l.any? { |ep| ep.start_with?("#{local_tun.name}:") } && l.any? { |ep| ep.start_with?("#{transit_gw.name}:") }
        end
        unless already_linked
          lhs = local_tun.name.gsub(/[.-]/, '_')
          rhs = transit_gw.name.gsub(/[.-]/, '_')
          if include_ports
            lines << "  #{lhs}:#{local_tun_nic}:s -- #{rhs}:#{gw_tun_nic}:n [style=\"dashed\", color=\"#14b8a6\", penwidth=\"2.5\"]"
          else
            lines << "  #{lhs} -- #{rhs} [style=\"dashed\", color=\"#14b8a6\", penwidth=\"2.5\"]"
          end
        end
      end
    end

    if target_node
      t_name = target_node.name.gsub(/[.-]/, '_')
      if include_ports
        lines << "  ctlabs_host:eth0:s -- #{t_name}:n [color=\"#ec4899\", style=\"dashed\", penwidth=\"2.0\"]"
      else
        lines << "  ctlabs_host -- #{t_name} [color=\"#ec4899\", style=\"dashed\", penwidth=\"2.0\"]"
      end
    end

    cloud_anchor = transit_gw || target_node
    if cloud_anchor
      a_name = cloud_anchor.name.gsub(/[.-]/, '_')
      @nodes.select(&:remote?).each do |ext_node|
        next if transit_remotes.include?(ext_node)
        e_name = ext_node.name.gsub(/[.-]/, '_')
        if include_ports
          ext_port = ext_node.nics.keys.find { |k| k != 'eth0' } || 'eth1'
          lines << "  #{e_name}:#{ext_port}:s -- #{a_name}:n [color=\"#0ea5e9\", style=\"dashed\", penwidth=\"2.0\"]"
        else
          lines << "  #{e_name} -- #{a_name} [color=\"#0ea5e9\", style=\"dashed\", penwidth=\"2.0\"]"
        end
      end
    end

    lines.join("\n")
  end

  def build_tooltip(node)
    tt = ["#{node.name.upcase}  [ #{node.type.capitalize} ]"]
    tt << "━━━━━━━━━━━━━━━━━━━━━━━━"

    if node.respond_to?(:info) && node.info && !node.info.empty?
      tt << "ℹ️ #{node.info}"
      tt << "━━━━━━━━━━━━━━━━━━━━━━━━"
    end

    if node.remote? && node.nics && node.nics['eth0']
      tt << "🌐 Mgmt (eth0): #{node.nics['eth0']}"
    elsif node.ipv4 && !node.ipv4.to_s.empty?
      tt << "🌐 IPv4: #{node.ipv4}"
    end

    if node.nics && !node.nics.empty?
      has_valid_nics = false
      nic_lines = []
      node.nics.each do |k, v|
        next if v.to_s.strip.empty?
        # Hide the invalid eth0 from remote host tooltips
        next if node.remote? && k == 'eth0'
        nic_lines << "   ▪ #{k}  ➔  #{v}"
        has_valid_nics = true
      end

      if has_valid_nics
        tt << "🔌 Interfaces:"
        tt += nic_lines
      end
    end

    if node.dnat && !node.dnat.empty?
      tt << "🔀 Port Forwarding:"
      if node.dnat.is_a?(Array)
        node.dnat.each { |d| tt << "   ▪ Ext:#{d[0]}  ➔  Int:#{d[1]} (#{d[2] || 'tcp'})" }
      elsif node.dnat.is_a?(String)
        tt << "   ▪ Target ➔  #{node.dnat}"
      end
    end

    if node.dnat && node.dnat.is_a?(Array)
      server_ip = Socket::getaddrinfo(Socket.gethostname,"echo",Socket::AF_INET)[0][3] rescue "127.0.0.1"
      node.dnat.each do |d|
        tt << "[LINK:Web Interface (Port #{d[0]})|https://#{server_ip}:#{d[0]}]"
      end
    end

    if node.respond_to?(:urls) && node.urls.is_a?(Hash)
      node.urls.each do |title, url|
        tt << "[LINK:#{title}|#{url}]"
      end
    end

    if node.respond_to?(:term) && node.term && !node.term.empty?
      tt << "[TERM:#{node.term}]"
    elsif node.remote? && node.gw && !node.gw.to_s.empty?
      ip_only = node.gw.split('/').first
      tt << "[TERM:ssh://root@#{ip_only}]"
    elsif node.ipv4 && !node.ipv4.to_s.empty?
      ip_only = node.ipv4.split('/').first
      tt << "[TERM:ssh://root@#{ip_only}]"
    end

    tt.join('&#10;')
  end

  def get_cons
    @log.write "#{__method__}():  ", "debug"

    %{
        graph <%= @name.gsub(/[.-]/, "_") %> {
          graph [pad="0.5", nodesep="0.8", ranksep="1.8", overlap=false, splines=true, layout=dot, rankdir=TB, bgcolor="#1e293b", fontname="Helvetica, Arial, sans-serif", fontsize="16"]
          edge  [penwidth="3.0", fontname="Helvetica, Arial, sans-serif", fontsize="12"]

        <%-
            @nodes.each do |node|
              is_vpn_gw = node.type == 'tunnel' && ['openvpn', 'wireguard', 'ipsec'].include?(node.provider.to_s.downcase)
              if node.kind == "mgmt" || node.plane == "mgmt" || node.type == "controller" || (!node.remote? && node.type == 'gateway' && node.dnat.nil? && !is_vpn_gw)
                next
              end
              group = node.type

              border_color = "#10b981"
              n_icon = "switch"

              if node.remote?
                is_transit = (node.plane == 'transit') || (node.nics && node.nics.keys.any? { |k| k.start_with?('tun', 'wg') })
                border_color = is_transit ? "#14b8a6" : "#0ea5e9"
                n_icon = is_transit ? "tunnel" : "cloud"
              else
                case node.type
                  when 'host', 'vhost'
                    border_color = "#38bdf8"
                    n_icon = "host"
                  when 'server'
                    border_color = "#60a5fa"
                    n_icon = "server"
                  when 'router'
                    border_color = "#f59e0b"
                    n_icon = "router"
                  when 'firewall'
                    border_color = "#ef4444"
                    n_icon = "firewall"
                  when 'tunnel'
                    border_color = "#14b8a6"
                    n_icon = "tunnel"
                  when 'gateway'
                    border_color = "#a855f7"
                    n_icon = "gateway"
                  when 'controller'
                    border_color = "#ef4444"
                    n_icon = "controller"
                end
              end

              server_ip = Socket::getaddrinfo(Socket.gethostname,"echo",Socket::AF_INET)[0][3] rescue "127.0.0.1"
              node_link = (node.dnat.nil? || !node.dnat.is_a?(Array)) ? "" : "https://" + server_ip + ":" + node.dnat[0][0].to_s
              col_span = node.nics.size == 0 ? 1 : node.nics.size
        -%>

          subgraph cluster_<%= node.name.gsub(/[.-]/, "_") %> {
            graph[style="invis", group="<%= group %>"]
            node[shape=rect, style="rounded,filled", fillcolor="#0f172a", color="<%= border_color %>", penwidth="2.5", fontname="Helvetica, Arial, sans-serif", fontcolor="#f8fafc", margin="0.1"]
            <%= node.name.gsub(/[.-]/, "_") %>[href="<%= node_link %>",target="_blank",tooltip="<%= @graph.build_tooltip(node) %>",label=<
            <table border="0" cellborder="0" cellspacing="6" cellpadding="4">
        <%- if !['host', 'vhost', 'server', 'external'].include?(group) -%>
              <tr>
                <td align="center" colspan="<%= col_span %>"><%= @graph.net_icon_title(n_icon, node.name.gsub(/[.-]/, "_"), color: border_color) %></td>
              </tr>
        <%- end -%>
              <tr>
        <%-
              valid_nics = node.nics.reject { |k, _| node.remote? && k == 'eth0' }
              if valid_nics.empty?
        -%>
                <td bgcolor="#1e293b" align="text"><font color="#cbd5e1" point-size="12">&nbsp;</font></td>
        <%-   else -%>
        <%-     valid_nics.each do |k, v| -%>
                <td port="<%= k %>" bgcolor="#1e293b" align="text"><font color="#cbd5e1" point-size="12"> <%= k.to_s.empty? ? '&nbsp;' : k %> </font></td>
        <%-     end -%>
        <%-   end -%>
              </tr>
        <%- if ['host', 'vhost', 'server', 'external'].include?(group) -%>
              <tr>
                <td align="center" colspan="<%= col_span %>"><%= @graph.net_icon_title(n_icon, node.name.gsub(/[.-]/, "_"), color: border_color) %></td>
              </tr>
        <%- end -%>
            </table> >]
          }
        <%- end -%>

        <%- ext_names = @nodes.select { |n| n.remote? }.map(&:name) -%>
        <%- i = 0
            @links.each do |l|
              node_a, int_a = l[0].split(':')
              node_b, int_b = l[1].split(':')
              is_vpn = int_a.to_s.start_with?('tun', 'wg') || int_b.to_s.start_with?('tun', 'wg')
              
              if (node_a != mgmt_switch_name && node_a != mgmt_router_name && !ext_names.include?(node_a) && !ext_names.include?(node_b)) || is_vpn
                link_opts = is_vpn ? ', style="dashed"' : ""
        -%>
        <%=     l[0].gsub(/[.-]/, "_") %>:s -- <%= l[1].gsub(/[.-]/, "_") %>:n [color="<%= @graph.colors[i] %>"<%= link_opts %>]
        <%-     i = (i + 1) % @graph.colors.size -%>
        <%-   end -%>
        <%- end -%>

        <%-
            # --- NEW: EXPLICIT VPN GATEWAY PEERING FOR CONN MAPS ---
            @nodes.each do |node|
              if node.type == 'tunnel' && ['openvpn', 'wireguard', 'ipsec'].include?(node.provider.to_s.downcase)
                if node.peers && node.peers.is_a?(Hash)
                  p_local = node.peers['local'] || node.peers[:local] || {}
                  p_remote = node.peers['remote'] || node.peers[:remote] || {}

                  l_node = p_local['node'] || p_local[:node]
                  r_node = p_remote['node'] || p_remote[:node]
                  
                  l_int = p_local.keys.find { |k| k.to_s != 'node' } || 'tun0'
                  r_int = p_remote.keys.find { |k| k.to_s != 'node' } || 'tun0'

                  if l_node
        -%>
          <%= l_node.gsub(/[.-]/, "_") %>:<%= l_int %>:s -- <%= node.name.gsub(/[.-]/, "_") %>:<%= l_int %>:n [style="dashed", color="#14b8a6", penwidth="2.5"]
        <%-       end 
                  if r_node
        -%>
          <%= node.name.gsub(/[.-]/, "_") %>:<%= r_int %>:s -- <%= r_node.gsub(/[.-]/, "_") %>:<%= r_int %>:n [style="dashed", color="#14b8a6", penwidth="2.5"]
        <%-       end
                end
              end
            end
        -%>

        <%-
            server_ip = Socket::getaddrinfo(Socket.gethostname,"echo",Socket::AF_INET)[0][3] rescue "127.0.0.1"
            host_name = (@cfg&.dig('topology', 0, 'hv') rescue nil) || 'CTLABS_HOST'
            host_tt = "CTLABS_HOST  [ Hypervisor ]&#10;━━━━━━━━━━━━━━━━━━━━━━━━&#10;ℹ️ Host VM: " + host_name + "&#10;━━━━━━━━━━━━━━━━━━━━━━━━&#10;🌐 IPv4: " + server_ip
        -%>
          subgraph cluster_ctlabs_host {
            graph[style="invis", group="hypervisor"]
            node[shape=rect, style="rounded,filled", fillcolor="#0f172a", color="#ec4899", penwidth="2.5", fontname="Helvetica, Arial, sans-serif", fontcolor="#f8fafc", margin="0.1"]
            ctlabs_host[tooltip="<%= host_tt %>",label=<
            <table border="0" cellborder="0" cellspacing="6" cellpadding="4">
              <tr><td align="center"><%= @graph.net_icon_title('hypervisor', host_name, color: '#ec4899') %></td></tr>
              <tr><td port="eth0" bgcolor="#1e293b" align="text"><font color="#cbd5e1" point-size="12"> <%= server_ip %> </font></td></tr>
            </table> >]
          }
        <%= @graph.render_remote_cloud_edges(target_node: dnat_target_node, include_ports: true, plane: :data) %>

          fontsize  = "20"
          fontcolor = "#f8fafc"
          label     = "<%= @name %> [<%= @desc %>]"
          labelloc  = top
          labeljust = left
        }
    }
  end

  def get_mgmt_cons
    @log.write "#{__method__}():  ", "debug"

    %{
        graph <%= @name.gsub(/[.-]/, "_") %> {
          graph [pad="0.5", nodesep="0.8", ranksep="1.8", overlap=false, splines=true, layout=dot, rankdir=TB, bgcolor="#1e293b", fontname="Helvetica, Arial, sans-serif", fontsize="16"]
          edge  [penwidth="3.0", fontname="Helvetica, Arial, sans-serif", fontsize="12"]

        <%-
            @nodes.each do |node|
              is_vpn_gw = node.type == 'tunnel' && ['openvpn', 'wireguard', 'ipsec'].include?(node.provider.to_s.downcase)
              group = node.type

              border_color = "#10b981"
              n_icon = "switch"

              if node.remote?
                is_transit = (node.plane == 'transit') || (node.nics && node.nics.keys.any? { |k| k.start_with?('tun', 'wg') })
                border_color = is_transit ? "#14b8a6" : "#0ea5e9"
                n_icon = is_transit ? "tunnel" : "cloud"
              else
                case node.type
                  when 'host', 'vhost'
                    border_color = "#38bdf8"
                    n_icon = "host"
                  when 'server'
                    border_color = "#60a5fa"
                    n_icon = "server"
                  when 'router'
                    border_color = "#f59e0b"
                    n_icon = "router"
                  when 'firewall'
                    border_color = "#ef4444"
                    n_icon = "firewall"
                  when 'tunnel'
                    border_color = "#14b8a6"
                    n_icon = "tunnel"
                  when 'gateway'
                    border_color = "#a855f7"
                    n_icon = "gateway"
                  when 'controller'
                    border_color = "#ef4444"
                    n_icon = "controller"
                end
              end

              server_ip = Socket::getaddrinfo(Socket.gethostname,"echo",Socket::AF_INET)[0][3] rescue "127.0.0.1"
              node_link = (node.dnat.nil? || !node.dnat.is_a?(Array)) ? "" : "https://" + server_ip + ":" + node.dnat[0][0].to_s
              col_span = node.nics.size == 0 ? 1 : node.nics.size
        -%>
          subgraph cluster_<%= node.name.gsub(/[.-]/, "_") %> {
            graph[style="invis", group="<%= group %>"]
            node[shape=rect, style="rounded,filled", fillcolor="#0f172a", color="<%= border_color %>", penwidth="2.5", fontname="Helvetica, Arial, sans-serif", fontcolor="#f8fafc", margin="0.1"]
            <%= node.name.gsub(/[.-]/, "_") %>[href="<%= node_link %>",target="_blank",tooltip="<%= @graph.build_tooltip(node) %>",label=<
            <table border="0" cellborder="0" cellspacing="6" cellpadding="4">
        <%- if ![ 'host', 'vhost', 'server', 'controller', 'external' ].include?(group) -%>
              <tr>
                <td align="center" colspan="<%= col_span %>"><%= @graph.net_icon_title(n_icon, node.name.gsub(/[.-]/, "_"), color: border_color) %></td>
              </tr>
        <%- end -%>
              <tr>
        <%-
              valid_nics = node.nics.reject { |k, _| node.remote? && k == 'eth0' }
              if valid_nics.empty?
        -%>
                <td bgcolor="#1e293b" align="text"><font color="#cbd5e1" point-size="12">&nbsp;</font></td>
        <%-   else -%>
        <%-     valid_nics.each do |k, v| -%>
                <td port="<%= k %>" bgcolor="#1e293b" align="text"><font color="#cbd5e1" point-size="12"> <%= k.to_s.empty? ? '&nbsp;' : k %> </font></td>
        <%-     end -%>
        <%-   end -%>
              </tr>
        <%- if [ 'host', 'vhost', 'server', 'controller', 'external'].include?(group) -%>
              <tr>
                <td align="center" colspan="<%= col_span %>"><%= @graph.net_icon_title(n_icon, node.name.gsub(/[.-]/, "_"), color: border_color) %></td>
              </tr>
        <%- end -%>
            </table> >]
          }
        <%- end -%>

        <%- ext_names = @nodes.select { |n| n.remote? }.map(&:name) -%>
        <%- i = 0
            @links.each do |l|
              node_a, int_a = l[0].split(':')
              node_b, int_b = l[1].split(':')
              is_vpn = int_a.to_s.start_with?('tun', 'wg') || int_b.to_s.start_with?('tun', 'wg')
              
              if (node_a == mgmt_switch_name || node_a == mgmt_router_name) && (!ext_names.include?(node_a) && !ext_names.include?(node_b) || is_vpn)
                link_opts = is_vpn ? ', style="dashed"' : ""
        -%>
        <%=     l[0].gsub(/[.-]/, "_") %>:s -- <%= l[1].gsub(/[.-]/, "_") %>:n [color="<%= @graph.colors[i] %>"<%= link_opts %>]
        <%-     i = (i + 1) % @graph.colors.size -%>
        <%-   end -%>
        <%- end -%>

        <%-
            # --- NEW: EXPLICIT VPN GATEWAY PEERING FOR CONN MAPS ---
            @nodes.each do |node|
              if node.type == 'tunnel' && ['openvpn', 'wireguard', 'ipsec'].include?(node.provider.to_s.downcase)
                if node.peers && node.peers.is_a?(Hash)
                  p_local = node.peers['local'] || node.peers[:local] || {}
                  p_remote = node.peers['remote'] || node.peers[:remote] || {}

                  l_node = p_local['node'] || p_local[:node]
                  r_node = p_remote['node'] || p_remote[:node]
                  
                  l_int = p_local.keys.find { |k| k.to_s != 'node' } || 'tun0'
                  r_int = p_remote.keys.find { |k| k.to_s != 'node' } || 'tun0'

                  if l_node
        -%>
          <%= l_node.gsub(/[.-]/, "_") %>:<%= l_int %>:s -- <%= node.name.gsub(/[.-]/, "_") %>:<%= l_int %>:n [style="dashed", color="#14b8a6", penwidth="2.5"]
        <%-       end 
                  if r_node
        -%>
          <%= node.name.gsub(/[.-]/, "_") %>:<%= r_int %>:s -- <%= r_node.gsub(/[.-]/, "_") %>:<%= r_int %>:n [style="dashed", color="#14b8a6", penwidth="2.5"]
        <%-       end
                end
              end
            end
        -%>

        <%-
            server_ip = Socket::getaddrinfo(Socket.gethostname,"echo",Socket::AF_INET)[0][3] rescue "127.0.0.1"
            host_name = (@cfg&.dig('topology', 0, 'hv') rescue nil) || 'CTLABS_HOST'
            host_tt = "CTLABS_HOST  [ Hypervisor ]&#10;━━━━━━━━━━━━━━━━━━━━━━━━&#10;ℹ️ Host VM: " + host_name + "&#10;━━━━━━━━━━━━━━━━━━━━━━━━&#10;🌐 IPv4: " + server_ip
        -%>
          subgraph cluster_ctlabs_host {
            graph[style="invis", group="hypervisor"]
            node[shape=rect, style="rounded,filled", fillcolor="#0f172a", color="#ec4899", penwidth="2.5", fontname="Helvetica, Arial, sans-serif", fontcolor="#f8fafc", margin="0.1"]
            ctlabs_host[tooltip="<%= host_tt %>",label=<
            <table border="0" cellborder="0" cellspacing="6" cellpadding="4">
              <tr><td align="center"><%= @graph.net_icon_title('hypervisor', host_name, color: '#ec4899') %></td></tr>
              <tr><td port="eth0" bgcolor="#1e293b" align="text"><font color="#cbd5e1" point-size="12"> <%= server_ip %> </font></td></tr>
            </table> >]
          }
        <%= @graph.render_remote_cloud_edges(target_node: dnat_target_node, include_ports: true, plane: :mgmt) %>

          fontsize  = "20"
          fontcolor = "#f8fafc"
          label     = "<%= @name %> [<%= @desc %>]"
          labelloc  = top
          labeljust = left
        }
    }
  end

  def get_topology
    %{
      graph <%= @name.gsub(/[.-]/, "_") %> {
        graph [pad="0.5", esep="0.5", ranksep="1.4", overlap=false, splines=polyline, layout=neato, bgcolor="#1e293b", fontname="Helvetica, Arial, sans-serif", fontsize="16"]
        node  [shape=rect, style="rounded,filled", fillcolor="#0f172a", penwidth="2.5", fontname="Helvetica, Arial, sans-serif", fontcolor="#f8fafc", margin="0.25,0.15"]
        edge  [color="#64748b", penwidth="3.0", fontname="Helvetica, Arial, sans-serif", fontsize="12", fontcolor="#94a3b8"]

        <%-
            @cfg['topology'].each do |vm|
              nodes = init_nodes(vm['hv'])
              nodes.each do |node|
                if node.kind == "mgmt" || node.plane == "mgmt" || node.type == "controller"
                  next
                end
                server_ip = Socket::getaddrinfo(Socket.gethostname,"echo",Socket::AF_INET)[0][3] rescue "127.0.0.1"
                node_link = (node.dnat.nil? || !node.dnat.is_a?(Array)) ? "" : "https://" + server_ip + ":" + node.dnat[0][0].to_s
        -%>
        <%-     if ['host', 'vhost', 'server', 'firewall'].include?(node.type) -%>
        <%-       host_ip = node.nics['eth1'] || node.nics['tun0'] || node.nics['wg0'] || node.ipv4 -%>
        <%-       h_color = node.type == 'firewall' ? '#ef4444' : (node.type == 'server' ? '#60a5fa' : '#38bdf8') -%>
        <%-       h_icon  = node.type == 'firewall' ? 'firewall' : (node.type == 'server' ? 'server' : 'host') -%>
        <%=       node.name.gsub(/[.-]/, "_") %> [color="<%= h_color %>", href="<%= node_link %>",target="_blank",tooltip="<%= @graph.build_tooltip(node) %>",label=< <table cellborder="0" border="0" cellspacing="0" cellpadding="4"><tr><td><%= @graph.net_icon_title(h_icon, node.fqdn || node.name, color: h_color) %></td></tr><tr><td><font color="#cbd5e1" point-size="12"><%= host_ip.to_s.strip.empty? ? '&nbsp;' : host_ip %></font></td></tr></table> >]
        <%-     elsif node.remote? -%>
        <%-       is_transit = (node.plane == 'transit') || (node.nics && node.nics.keys.any? { |k| k.start_with?('tun', 'wg') }) -%>
        <%-       n_color = is_transit ? '#14b8a6' : '#0ea5e9' -%>
        <%-       n_icon  = is_transit ? 'tunnel' : 'cloud' -%>
        <%-       data_ip = node.nics.is_a?(Hash) ? (node.nics['tun0'] || node.nics['wg0'] || node.nics['eth1']) : nil -%>
        <%-       data_ip_str = data_ip.to_s.strip.empty? ? '&nbsp;' : data_ip.to_s.split('/').first -%>
        <%=       node.name.gsub(/[.-]/, "_") %> [color="<%= n_color %>", href="<%= node_link %>",target="_blank",tooltip="<%= @graph.build_tooltip(node) %>",label=< <table cellborder="0" border="0" cellspacing="0" cellpadding="4"><tr><td><%= @graph.net_icon_title(n_icon, node.fqdn || node.name, color: n_color) %></td></tr><tr><td><font color="#cbd5e1" point-size="12"><%= data_ip_str %></font></td></tr></table> >]
        <%-     end -%>
        <%-   end -%>
        <%- end -%>

        <%- @cfg['topology'].each do |vm| -%>
        <%-   nodes = init_nodes(vm['hv']) -%>
        <%-   nodes.each do |node|
                if node.kind == 'mgmt' || node.plane == 'mgmt'
                  next
                end
        -%>
        <%-     if node.type == 'router' && !node.remote? -%>
        <%=       node.name.gsub(/[.-]/, "_") %> [color="#f59e0b", tooltip="<%= @graph.build_tooltip(node) %>", label=< <table cellborder="0" border="0" cellspacing="0" cellpadding="4"><tr><td><%= @graph.net_icon_title('router', node.name, color: '#f59e0b') %></td></tr></table> >]
        <%-     end -%>
        <%-   end -%>
        <%- end -%>

        <%-
            @cfg['topology'].each do |vm|
              nodes = init_nodes(vm['hv'])
              nodes.each do |node|
                if node.kind == 'mgmt' || node.plane == 'mgmt'
                  next
                end
        -%>
        <%-     if node.type == 'switch' && node.snat.nil? -%>
        <%=       node.name.gsub(/[.-]/, "_") %> [color="#10b981", tooltip="<%= @graph.build_tooltip(node) %>", label=< <%= @graph.net_icon_title('switch', node.name, color: '#10b981') %> >]
        <%-     end -%>
        <%-   end -%>
        <%- end -%>

        <%-
            @nodes.each do |node|
              if node.kind == 'mgmt' || node.plane == 'mgmt'
                next
              end
        -%>
        <%-   if node.type == 'gateway' && !node.remote? -%>
        <%-     if !node.dnat.nil? -%>
                <%= node.name.gsub(/[.-]/, "_") %> [color="#a855f7", tooltip="<%= @graph.build_tooltip(node) %>", label=< <%= @graph.net_icon_title('gateway', node.name, color: '#a855f7') %> >]
        <%-     elsif ['openvpn', 'wireguard', 'ipsec'].include?(node.provider.to_s.downcase) -%>
                <%= node.name.gsub(/[.-]/, "_") %> [color="#14b8a6", tooltip="<%= @graph.build_tooltip(node) %>", label=< <%= @graph.net_icon_title('tunnel', node.name, color: '#14b8a6') %> >]
        <%-     end -%>
        <%-   end -%>
        <%- end -%>

        <%- ext_names = @nodes.select { |n| n.remote? }.map(&:name) -%>
        <%- @links.each do |l|
              node_a, int_a = l[0].split(':')
              node_b, int_b = l[1].split(':')
              is_vpn = int_a.to_s.start_with?('tun', 'wg') || int_b.to_s.start_with?('tun', 'wg')
              
              if (node_a != mgmt_switch_name && node_a != mgmt_router_name && !ext_names.include?(node_a) && !ext_names.include?(node_b)) || is_vpn
                link_opts = is_vpn ? ' [style="dashed", color="#14b8a6", penwidth="2.5"]' : ""
        -%>
          <%= node_a.gsub(/[.-]/, "_") %> -- <%= node_b.gsub(/[.-]/, "_") %><%= link_opts %>
        <%-   end -%>
        <%- end -%>

        <%-
            # --- NEW: EXPLICIT VPN GATEWAY PEERING ---
            @nodes.each do |node|
              if node.type == 'tunnel' && ['openvpn', 'wireguard', 'ipsec'].include?(node.provider.to_s.downcase)
                if node.peers && node.peers.is_a?(Hash)
                  p_local = node.peers['local'] || node.peers[:local] || {}
                  p_remote = node.peers['remote'] || node.peers[:remote] || {}

                  l_node = p_local['node'] || p_local[:node]
                  r_node = p_remote['node'] || p_remote[:node]

                  # Draw line from Local Router to VPN Gateway
                  if l_node
        -%>
          <%= l_node.gsub(/[.-]/, "_") %> -- <%= node.name.gsub(/[.-]/, "_") %> [style="dashed", color="#14b8a6", penwidth="2.5"]
        <%-       end 
                  # Draw line from VPN Gateway to Remote Host
                  if r_node
        -%>
          <%= node.name.gsub(/[.-]/, "_") %> -- <%= r_node.gsub(/[.-]/, "_") %> [style="dashed", color="#14b8a6", penwidth="2.5"]
        <%-       end
                end
              end
            end
        -%>

        <%-
            server_ip = Socket::getaddrinfo(Socket.gethostname,"echo",Socket::AF_INET)[0][3] rescue "127.0.0.1"
            host_name = (@cfg&.dig('topology', 0, 'hv') rescue nil) || 'CTLABS_HOST'
            host_tt = "CTLABS_HOST  [ Hypervisor ]&#10;━━━━━━━━━━━━━━━━━━━━━━━━&#10;ℹ️ Host VM: " + host_name + "&#10;━━━━━━━━━━━━━━━━━━━━━━━━&#10;🌐 IPv4: " + server_ip
        -%>
        ctlabs_host [color="#ec4899", tooltip="<%= host_tt %>", label=< <table cellborder="0" border="0" cellspacing="0" cellpadding="4"><tr><td><%= @graph.net_icon_title('hypervisor', host_name, color: '#ec4899') %></td></tr><tr><td><font color="#cbd5e1" point-size="12"><%= server_ip %></font></td></tr></table> >]
        <%= @graph.render_remote_cloud_edges(target_node: dnat_target_node, include_ports: false, plane: :data) %>

          fontsize  = "20"
          fontcolor = "#f8fafc"
          label     = "<%= @name %> [<%= @desc %>]"
          labelloc  = top
          labeljust = left
      }
    }
  end

  def get_mgmt_topo
    %{
      graph <%= @name.gsub(/[.-]/, "_") %> {
        graph [pad="0.5", esep="0.5", ranksep="1.4", overlap=false, splines=polyline, layout=neato, bgcolor="#1e293b", fontname="Helvetica, Arial, sans-serif", fontsize="16"]
        node  [shape=rect, style="rounded,filled", fillcolor="#0f172a", penwidth="2.5", fontname="Helvetica, Arial, sans-serif", fontcolor="#f8fafc", margin="0.25,0.15"]
        edge  [color="#64748b", penwidth="3.0", fontname="Helvetica, Arial, sans-serif", fontsize="12", fontcolor="#94a3b8"]
        <%- @cfg['topology'].each do |vm| -%>
        <%-   nodes = init_nodes(vm['hv']) -%>
        <%-   nodes.each do |node| -%>
        <%-     if ['host', 'vhost', 'server', 'firewall', 'controller'].include?(node.type) || node.remote?
                  server_ip = Socket::getaddrinfo(Socket.gethostname,"echo",Socket::AF_INET)[0][3] rescue "127.0.0.1"
                  node_link = (node.dnat.nil? || !node.dnat.is_a?(Array)) ? "" : "https://" + server_ip + ":" + node.dnat[0][0].to_s

                  if node.type == 'controller'
                    node_color = '#ef4444'
                    n_icon = 'controller'
                  elsif node.type == 'firewall'
                    node_color = '#ef4444'
                    n_icon = 'firewall'
                  elsif node.type == 'server'
                    node_color = '#60a5fa'
                    n_icon = 'server'
                  elsif node.remote?
                    is_transit = (node.plane == 'transit') || (node.nics && node.nics.keys.any? { |k| k.start_with?('tun', 'wg') })
                    node_color = is_transit ? '#14b8a6' : '#0ea5e9'
                    n_icon = is_transit ? 'tunnel' : 'cloud'
                  else
                    node_color = '#38bdf8'
                    n_icon = 'host'
                  end

                  # Use eth0 explicitly for Mgmt Topo; fall back to mgmt tunnel / cloud subnet / gw for remote nodes
                  mgmt_ip = if node.nics
                              if node.remote?
                                is_transit ? (node.nics['eth0'] || node.nics['tun1'] || node.nics['tun0'] || node.nics['wg1'] || node.nics['wg0']) : (node.nics['eth0'] || node.nics['eth1'])
                              else
                                node.nics['eth0']
                              end
                            end || node.gw
        -%>
        <%=       node.name.gsub(/[.-]/, "_") %> [color="<%= node_color %>", href="<%= node_link %>",target="_blank",tooltip="<%= @graph.build_tooltip(node) %>",label=< <table cellborder="0" border="0" cellspacing="0" cellpadding="4"><tr><td><%= @graph.net_icon_title(n_icon, node.fqdn || node.name, color: node_color) %></td></tr><tr><td><font color="#cbd5e1" point-size="12"><%= mgmt_ip.to_s.empty? ? '&nbsp;' : mgmt_ip %></font></td></tr></table> >]
        <%-     end -%>
        <%-   end -%>
        <%- end -%>

        <%- @cfg['topology'].each do |vm| -%>
        <%-   nodes = init_nodes(vm['hv']) -%>
        <%-   nodes.each do |node| -%>
        <%-     if node.type == 'router' && !node.remote? -%>
        <%=       node.name.gsub(/[.-]/, "_") %> [color="#f59e0b", tooltip="<%= @graph.build_tooltip(node) %>", label=< <table cellborder="0" border="0" cellspacing="0" cellpadding="4"><tr><td><%= @graph.net_icon_title('router', node.name, color: '#f59e0b') %></td></tr></table> >]
        <%-     end -%>
        <%-   end -%>
        <%- end -%>

        <%-
            @cfg['topology'].each do |vm|
              nodes = init_nodes(vm['hv'])
              nodes.each do |node|
        -%>
        <%-     if node.type == 'switch' && node.snat.nil? -%>
        <%=       node.name.gsub(/[.-]/, "_") %> [color="#10b981", tooltip="<%= @graph.build_tooltip(node) %>", label=< <%= @graph.net_icon_title('switch', node.name, color: '#10b981') %> >]
        <%-     end -%>
        <%-   end -%>
        <%- end -%>

        <%-
            @nodes.each do |node|
        -%>
        <%-   if node.type == 'gateway' && !node.remote? -%>
        <%-     if !node.dnat.nil? -%>
                <%= node.name.gsub(/[.-]/, "_") %> [color="#a855f7", tooltip="<%= @graph.build_tooltip(node) %>", label=< <%= @graph.net_icon_title('gateway', node.name, color: '#a855f7') %> >]
        <%-     elsif ['openvpn', 'wireguard', 'ipsec'].include?(node.provider.to_s.downcase) -%>
                <%= node.name.gsub(/[.-]/, "_") %> [color="#14b8a6", tooltip="<%= @graph.build_tooltip(node) %>", label=< <%= @graph.net_icon_title('tunnel', node.name, color: '#14b8a6') %> >]
        <%-     end -%>
        <%-   end -%>
        <%- end -%>

        <%- ext_names = @nodes.select { |n| n.remote? }.map(&:name) -%>
        <%- @links.each do |l|
              node_a, int_a = l[0].split(':')
              node_b, int_b = l[1].split(':')
              is_mgmt_link = ([mgmt_switch_name, mgmt_router_name].include?(node_a) || [mgmt_switch_name, mgmt_router_name].include?(node_b))
              is_vpn = int_a.to_s.start_with?('tun', 'wg') || int_b.to_s.start_with?('tun', 'wg')

              if (is_mgmt_link && !ext_names.include?(node_a) && !ext_names.include?(node_b)) || is_vpn
                link_opts = is_vpn ? ' [style="dashed", color="#14b8a6", penwidth="2.5"]' : ""
        -%>
          <%= node_a.gsub(/[.-]/, "_") %> -- <%= node_b.gsub(/[.-]/, "_") %><%= link_opts %>
        <%-   end -%>
        <%- end -%>

        <%-
            # --- NEW: EXPLICIT VPN GATEWAY PEERING ---
            @nodes.each do |node|
              if node.type == 'tunnel' && ['openvpn', 'wireguard', 'ipsec'].include?(node.provider.to_s.downcase)
                if node.peers && node.peers.is_a?(Hash)
                  p_local = node.peers['local'] || node.peers[:local] || {}
                  p_remote = node.peers['remote'] || node.peers[:remote] || {}

                  l_node = p_local['node'] || p_local[:node]
                  r_node = p_remote['node'] || p_remote[:node]

                  # Draw line from Local Router to VPN Gateway
                  if l_node
        -%>
          <%= l_node.gsub(/[.-]/, "_") %> -- <%= node.name.gsub(/[.-]/, "_") %> [style="dashed", color="#14b8a6", penwidth="2.5"]
        <%-       end 
                  # Draw line from VPN Gateway to Remote Host
                  if r_node
        -%>
          <%= node.name.gsub(/[.-]/, "_") %> -- <%= r_node.gsub(/[.-]/, "_") %> [style="dashed", color="#14b8a6", penwidth="2.5"]
        <%-       end
                end
              end
            end
        -%>

        <%-
            server_ip = Socket::getaddrinfo(Socket.gethostname,"echo",Socket::AF_INET)[0][3] rescue "127.0.0.1"
            host_name = (@cfg&.dig('topology', 0, 'hv') rescue nil) || 'CTLABS_HOST'
            host_tt = "CTLABS_HOST  [ Hypervisor ]&#10;━━━━━━━━━━━━━━━━━━━━━━━━&#10;ℹ️ Host VM: " + host_name + "&#10;━━━━━━━━━━━━━━━━━━━━━━━━&#10;🌐 IPv4: " + server_ip
        -%>
        ctlabs_host [color="#ec4899", tooltip="<%= host_tt %>", label=< <table cellborder="0" border="0" cellspacing="0" cellpadding="4"><tr><td><%= @graph.net_icon_title('hypervisor', host_name, color: '#ec4899') %></td></tr><tr><td><font color="#cbd5e1" point-size="12"><%= server_ip %></font></td></tr></table> >]
        <%= @graph.render_remote_cloud_edges(target_node: dnat_target_node, include_ports: false, plane: :mgmt) %>

          fontsize  = "20"
          fontcolor = "#f8fafc"
          label     = "<%= @name %> [<%= @desc %>]"
          labelloc  = top
          labeljust = left
      }
    }
  end

  def get_inventory
    %{ <%- -%>
[local]
  #localhost

[controller]
  <%- @nodes.each do |node| -%>
  <%-   if node.type == 'controller' and !node.nics['eth0'].to_s.empty? -%>
  <%=     node.name.ljust(24) %> ansible_host=<%= node.nics['eth0'].split('/')[0] %> ansible_user=<%= node.user %><%= (node.user == 'root' || node.os == 'windows') ? '' : ' ansible_become=yes' %><%= node.os == 'windows' ? ' ansible_shell_type=powershell ansible_become_user=' + node.user.to_s : '' %>
  <%-   end -%>
  <%- end -%>

[router]
  <%- @nodes.each do |node| -%>
  <%-   if node.type == 'router' and !node.nics['eth0'].to_s.empty? -%>
  <%=     node.name.ljust(24) %> ansible_host=<%= node.nics['eth0'].split('/')[0] %> ansible_user=<%= node.user %><%= (node.user == 'root' || node.os == 'windows') ? '' : ' ansible_become=yes' %><%= node.os == 'windows' ? ' ansible_shell_type=powershell ansible_become_user=' + node.user.to_s : '' %>
  <%-   end -%>
  <%- end -%>

[switches]
  <%- @nodes.each do |node| -%>
  <%-   if node.type == 'switch' and !node.ipv4.to_s.empty? -%>
  <%=     node.name.ljust(24) %> ansible_host=<%= node.ipv4.split('/')[0] %> ansible_user=<%= node.user %><%= (node.user == 'root' || node.os == 'windows') ? '' : ' ansible_become=yes' %><%= node.os == 'windows' ? ' ansible_shell_type=powershell ansible_become_user=' + node.user.to_s : '' %>
  <%-   elsif node.type == 'switch' and !node.nics['eth0'].to_s.empty? -%>
  <%=     node.name.ljust(24) %> ansible_host=<%= node.nics['eth0'].split('/')[0] %> ansible_user=<%= node.user %><%= (node.user == 'root' || node.os == 'windows') ? '' : ' ansible_become=yes' %><%= node.os == 'windows' ? ' ansible_shell_type=powershell ansible_become_user=' + node.user.to_s : '' %>
  <%-   end -%>
  <%- end -%>

[hosts]
  <%- @nodes.each do |node| -%>
  <%-   if ['host', 'vhost', 'server'].include?(node.type) and node.nics && !node.nics['eth0'].to_s.empty? -%>
  <%=     node.name.ljust(24) %> ansible_host=<%= node.nics['eth0'].split('/')[0] %> ansible_user=<%= node.user %><%= (node.user == 'root' || node.os == 'windows') ? '' : ' ansible_become=yes' %><%= node.os == 'windows' ? ' ansible_shell_type=powershell ansible_become_user=' + node.user.to_s : '' %>
  <%-   end -%>
  <%- end -%>
<%- priv_cloud = @nodes.select { |n| n.respond_to?(:private_cloud?) && n.private_cloud? && n.nics && !n.nics['eth0'].to_s.empty? } -%>
<%- unless priv_cloud.empty? -%>

[private_cloud]
  <%- priv_cloud.each do |node| -%>
  <%= node.name %>
  <%- end -%>
<%- end -%>
    }
  end

  def get_data_inventory
    %{ <%- -%>
[local]
  #localhost

[controller]
  <%- @nodes.each do |node| -%>
  <%-   if node.type == 'controller' and node.nics && !node.nics['eth1'].to_s.empty? -%>
  <%=     node.name.ljust(24) %> ansible_host=<%= node.nics['eth1'].split('/')[0] %> ansible_user=<%= node.user %><%= (node.user == 'root' || node.os == 'windows') ? '' : ' ansible_become=yes' %><%= node.os == 'windows' ? ' ansible_shell_type=powershell ansible_become_user=' + node.user.to_s : '' %>
  <%-   end -%>
  <%- end -%>

[router]
  <%- @nodes.each do |node| -%>
  <%-   ip = node.ipv4 || (node.nics && node.nics['eth1']) -%>
  <%-   if node.type == 'router' && !ip.to_s.empty? -%>
  <%=     node.name.ljust(24) %> ansible_host=<%= ip.split('/')[0] %> ansible_user=<%= node.user %><%= (node.user == 'root' || node.os == 'windows') ? '' : ' ansible_become=yes' %><%= node.os == 'windows' ? ' ansible_shell_type=powershell ansible_become_user=' + node.user.to_s : '' %>
  <%-   end -%>
  <%- end -%>

[switches]
  <%- @nodes.each do |node| -%>
  <%-   if node.type == 'switch' and !node.ipv4.to_s.empty? -%>
  <%=     node.name.ljust(24) %> ansible_host=<%= node.ipv4.split('/')[0] %> ansible_user=<%= node.user %><%= (node.user == 'root' || node.os == 'windows') ? '' : ' ansible_become=yes' %><%= node.os == 'windows' ? ' ansible_shell_type=powershell ansible_become_user=' + node.user.to_s : '' %>
  <%-   end -%>
  <%- end -%>

[hosts]
  <%- @nodes.each do |node| -%>
  <%-   is_target = ['host', 'vhost', 'server'].include?(node.type) -%>
  <%-   data_ip = node.nics ? (node.nics['eth1'] || node.nics['tun0']) : nil -%>
  <%-   if is_target && data_ip && !data_ip.to_s.empty? && !node.remote? -%>
  <%=     node.name.ljust(24) %> ansible_host=<%= data_ip.to_s.split('/')[0] %> ansible_user=<%= node.user %><%= (node.user == 'root' || node.os == 'windows') ? '' : ' ansible_become=yes' %><%= node.os == 'windows' ? ' ansible_shell_type=powershell ansible_become_user=' + node.user.to_s : '' %>
  <%-   end -%>
  <%- end -%>
    }
  end

  # `shared` is the basename used for the single, last-writer-wins copy kept in
  # @pubdir (the "current" inventory shown in the webui). Labs use the default
  # `inventory` / `inventory_data`; the standalone controller plane uses
  # `controller` / `controller_data` so it never clobbers the lab inventory that
  # the Management/Data tabs read.
  def to_data_ini(data, name, shared = 'inventory_data')
    @log.write "#{__method__}(): data=#{data},name=#{name},shared=#{shared}", "debug"

    ans_path = "../../ctlabs-ansible/inventories/#{name}_data.ini"
    File.open(ans_path, "w") do |f|
      f.write( ERB.new(data, trim_mode:'-').result(@binding))
    end
    File.chmod(0644, ans_path) rescue nil

    pub_path = "#{@pubdir}/#{shared}.ini"
    File.open(pub_path, "w") do |f|
      f.write( ERB.new(data, trim_mode:'-').result(@binding))
    end
    File.chmod(0644, pub_path) rescue nil
  end

  def get_dnsmasq
    @log.write "#{__method__}():  ", "debug"

    %{
# ctlabs - dnsmasq config for lab <%= @name %>
# Maps the mgmt-vrf hosts so every node resolves under mgmt.<%= @domain %>
# Consumed by the ansible controller: dnsmasq reads this via conf-dir=/etc/dnsmasq.d
local=/mgmt.<%= @domain %>/

<%- @nodes.each do |node| -%>
<%-   ip = node.nics && (node.nics['eth0'] || node.nics['tun0']) -%>
<%-   if ip.to_s.strip.empty? && ['mgmt'].include?(node.plane) -%>
<%-     ip = node.ipv4 -%>
<%-   end -%>
<%-   next if ip.nil? || ip.to_s.strip.empty? -%>
host-record=<%= node.name %>.mgmt.<%= @domain %>,<%= ip.to_s.split('/')[0] %>
<%- end -%>
    }
  end

  def to_dnsmasq(data, name)
    @log.write "#{__method__}(): data=#{data},name=#{name}", "debug"

    out_dir = "../../ctlabs-ansible/dnsmasq.d"
    FileUtils.mkdir_p(out_dir)
    conf_path = "#{out_dir}/#{name}.conf"
    File.open(conf_path, "w") do |f|
      f.write( ERB.new(data, trim_mode:'-').result(@binding))
    end
    File.chmod(0644, conf_path) rescue nil
    conf_path
  end

  def to_dot(data, name = nil)
    @log.write "#{__method__}(): data=#{data}", "debug"

    rendered = ERB.new(data, trim_mode:'-').result(@binding)
    File.open("#{@dotfile}", "w" ) do |f|
      f.write( rendered )
    end
    if name && @pubdir
      begin
        File.open("#{@pubdir}/#{name}.dot", "w") do |f|
          f.write( rendered )
        end
      rescue StandardError => _e
        # ignore write error
      end
    end
    rendered
  end

  def to_png(data, name)
    @log.write "#{__method__}(): data=#{data},name=#{name}", "debug"

    to_dot(data, name)
    dot_abs = File.expand_path(@dotfile)
    png_abs = File.expand_path("#{@pubdir}/#{name}.png")
    Open3.capture3('dot', '-Tpng', dot_abs, '-o', png_abs, chdir: ASSETS_DIR)
  end

  def to_svg(data, name)
    @log.write "#{__method__}(): data=#{data},name=#{name}", "debug"

    to_dot(data, name)
    dot_abs = File.expand_path(@dotfile)
    svg_abs = File.expand_path("#{@pubdir}/#{name}.svg")
    Open3.capture3('dot', '-Tsvg', dot_abs, '-o', svg_abs, chdir: ASSETS_DIR)
    inline_svg_net_icons(svg_abs)
  end

  # See to_data_ini for the `shared` basename contract.
  def to_ini(data, name, shared = 'inventory')
    @log.write "#{__method__}(): data=#{data},name=#{name},shared=#{shared}", "debug"

    ans_path = "../../ctlabs-ansible/inventories/#{name}.ini"
    File.open(ans_path, "w") do |f|
      f.write( ERB.new(data, trim_mode:'-').result(@binding))
    end
    File.chmod(0644, ans_path) rescue nil

    pub_path = "#{@pubdir}/#{shared}.ini"
    File.open(pub_path, "w") do |f|
      f.write( ERB.new(data, trim_mode:'-').result(@binding))
    end
    File.chmod(0644, pub_path) rescue nil
  end
end
