/*
 -----------------------------------------------------------------------------
 File        : ctlabs/public/js/nodes.js
 License     : MIT License
 -----------------------------------------------------------------------------
*/

window.updateKindOptions = function(type, targetId) {
    const map = window.getImagesMap ? window.getImagesMap() : (typeof window.getLabData === 'function' ? window.getLabData('images-map') : {});
    const targetElement = document.getElementById(targetId);
    if (!targetElement) return;

    if (targetElement.tagName === 'INPUT') {
        const dataList = document.getElementById(targetElement.getAttribute('list'));
        if (!dataList) return;
        dataList.innerHTML = '';

        targetElement.value = '';
        const kinds = map[type] || [];
        kinds.forEach(k => { dataList.innerHTML += `<option value="${k}">${k}</option>`; });
    }
};

//
window.updateGatewayForSwitch = function(switchName) {
    const gwInput = document.getElementById('edit-gw');
    if (!gwInput) return;

    if (!switchName) {
        gwInput.value = '';
        return;
    }

    let gwMap = {};
    if (typeof window.getLabData === 'function') {
        gwMap = window.getLabData('switch-gws') || {};
    }

    // Set the gateway if found, otherwise clear it to avoid stale values
    if (gwMap && gwMap[switchName]) {
        gwInput.value = gwMap[switchName];
    } else {
        gwInput.value = '';
    }
};

// Determine the current node's editor context (type/provider/plane).
window.nicSwitchContext = function() {
    const typeEl = document.getElementById('edit-type');
    const providerEl = document.getElementById('edit-provider');
    const planeEl = document.getElementById('edit-plane');
    const type = typeEl ? typeEl.value : 'host';
    const provider = providerEl ? providerEl.value : 'local';
    const plane = planeEl ? planeEl.value : 'data';

    return { type, provider, plane };
};

// Plane-aware target pool offered by the switch <select>s. A node may only peer
// with switches/routers in its own plane class: management-plane nodes see the
// mgmt plane (e.g. sw0/ro0), everything else sees the non-mgmt plane (sw1..,
// ro1..). Routers additionally get any wired SNAT gateway (natgw).
window.nicSwitchPool = function(ctx) {
    ctx = ctx || window.nicSwitchContext();
    const g = window.getLabData ? window.getLabData.bind(window) : null;
    const switches = g ? (g('switches') || []) : [];
    const routers  = g ? (g('routers')  || []) : [];
    const planes   = g ? (g('node-planes') || {}) : {};
    const natgws   = g ? (g('natgws')   || []) : [];

    const self = window.currentEditNode;
    const selfPlane = (self && planes[self]) || ctx.plane || 'data';
    const isMgmt = (ctx.type === 'controller' || selfPlane === 'mgmt');

    const pool = [];
    switches.concat(routers).forEach(name => {
        if (name === self) return;
        const nameIsMgmt = (planes[name] || 'data') === 'mgmt';
        if (isMgmt === nameIsMgmt) pool.push(name);
    });

    if (ctx.type === 'router') {
        natgws.forEach(n => { if (n !== self && !pool.includes(n)) pool.push(n); });
    }

    // Host-located gateways (natgw) peer only with routers, across planes —
    // one per plane via the dnat map — so offer every router regardless of plane.
    if (ctx.type === 'gateway') {
        return routers.filter(n => n !== self);
    }
    return pool;
};

// --- Gateway <-> interface placement ------------------------------------------
// A node's default gateway (top-level `gw`) belongs on whichever interface's
// subnet contains it. Routers often have their default route on a non-primary
// NIC (e.g. ro0: `default via 192.168.15.1` lives on eth1, not the mgmt eth0),
// so the editor must show the gateway on that NIC instead of the primary one.
window.ipv4ToInt = function(ip) {
    const p = String(ip || '').trim().split('.');
    if (p.length !== 4 || p.some(o => !/^\d+$/.test(o))) return null;
    return ((((+p[0]) << 24) >>> 0) + ((+p[1]) << 16) + ((+p[2]) << 8) + (+p[3]));
};

window.nicForGateway = function(gw, nicAddrs) {
    const g = window.ipv4ToInt(String(gw || '').split('/')[0]);
    if (g === null) return '';
    for (const [nic, cidr] of Object.entries(nicAddrs || {})) {
        const [net, maskStr] = String(cidr).split('/');
        const mask = parseInt(maskStr, 10);
        const n = window.ipv4ToInt(net);
        if (n === null || isNaN(mask)) continue;
        const m = mask === 0 ? 0 : ((0xFFFFFFFF << (32 - mask)) >>> 0);
        if (((g & m) >>> 0) === ((n & m) >>> 0)) return nic;
    }
    return '';
};

// Is the given profile a qemu/kvm one? Those are the only nodes where a NIC
// can be kept at the container level (not passed into the guest).
window.isQemuKind = function(kind) {
    if (!kind) return false;
    if (/qemu/i.test(kind)) return true;
    const profs = window.rawProfilesData || [];
    const p = profs.find(x => x.kind === kind);
    return !!(p && (/qemu/i.test(p.image || '') || /(^|\n)\s*kvm:\s*true/.test(p.extras || '')));
};

// Show/hide the "Container only" column based on the selected profile.
window.refreshNicContainerMode = function() {
    const kindEl = document.getElementById('edit-kind');
    window.nicContainerMode = window.isQemuKind(kindEl ? kindEl.value : '');

    const display = window.nicContainerMode ? 'flex' : 'none';
    document.querySelectorAll('.nic-container-col').forEach(el => { el.style.display = display; });
};

// (Re)fill every uplink <select> (primary NIC + extra NIC rows), preserving the
// current selection. Uses the plane-aware pool from nicSwitchPool().
window.populateNicSwitchOptions = function() {
    const pool = window.nicSwitchPool();

    const fill = (sel) => {
        if (!sel || sel.tagName !== 'SELECT') return;
        const want = sel.dataset.pending || sel.value;
        let html = '<option value="">-- None --</option>';
        pool.forEach(name => { html += `<option value="${name}">${name}</option>`; });
        if (want && !pool.includes(want)) html += `<option value="${want}">${want}</option>`;
        sel.innerHTML = html;
        sel.value = want || '';
        delete sel.dataset.pending;
    };

    document.querySelectorAll('#extra-nics-rows .nic-switch, #gateway-router-rows .nic-switch').forEach(fill);
    fill(document.getElementById('edit-switch'));
};

// ---- Host-located gateway (natgw): a single IP + a list of router links -------
// A gateway has one shared IP and peers with routers across planes (one link per
// plane). Each link gets an internal NIC name (eth1, eth2, ...); the backend
// keeps the link's NIC stable across saves so links aren't churned.
window.addGatewayRouterRow = function(nic, router) {
    const wrap = document.getElementById('gateway-router-rows');
    if (!wrap) return;

    if (!nic) {
        const used = new Set();
        wrap.querySelectorAll('.gw-router-row').forEach(r => { if (r.dataset.nic) used.add(r.dataset.nic); });
        let n = 1;
        while (used.has(`eth${n}`)) n++;
        nic = `eth${n}`;
    }

    const row = document.createElement('div');
    row.className = 'gw-router-row';
    row.dataset.nic = nic;
    row.style.cssText = 'display: flex; gap: 6px; align-items: center;';

    const sel = document.createElement('select');
    sel.className = 'w3-select w3-small w3-round nic-switch';
    sel.style.cssText = 'flex: 1 1 auto; background-color: #0f172a; color: #e2e8f0; border: 1px solid #475569; height: 32px;';
    sel.innerHTML = '<option value="">-- None --</option>';
    if (router) sel.dataset.pending = router;

    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'w3-button w3-tiny w3-round w3-red';
    rm.title = 'Remove';
    rm.style.cssText = 'flex: 0 0 28px; padding: 2px 8px;';
    rm.innerHTML = '&times;';
    rm.onclick = () => row.remove();

    const icon = document.createElement('div');
    icon.style.cssText = 'flex: 0 0 22px; color: #38bdf8; text-align: center;';
    icon.innerHTML = '<i class="fas fa-route"></i>';

    row.appendChild(icon);
    row.appendChild(sel);
    row.appendChild(rm);
    wrap.appendChild(row);
    window.populateNicSwitchOptions();
};

window.clearGatewayRouterRows = function() {
    const wrap = document.getElementById('gateway-router-rows');
    if (wrap) wrap.innerHTML = '';
};

window.collectGatewayRouterRows = function() {
    const rows = [];
    document.querySelectorAll('#gateway-router-rows .gw-router-row').forEach(r => {
        const sel = r.querySelector('.nic-switch');
        if (sel && sel.value && r.dataset.nic) rows.push({ nic: r.dataset.nic, router: sel.value });
    });
    return rows;
};

// Gateways get the single-IP + router-list layout; everything else keeps the
// standard NIC table (IP/gateway/uplink per interface).
window.refreshGatewayEditor = function() {
    const typeEl = document.getElementById('edit-type');
    const isGw = (typeEl ? typeEl.value : '') === 'gateway';
    const std = isGw ? 'none' : '';

    ['gw-col-header', 'link-col-header', 'edit-gw', 'edit-switch',
     'extra-nics-rows', 'nic-hint', 'primary-nic-badge'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = std;
    });

    const addNicBtn = document.getElementById('add-nic-btn');
    if (addNicBtn) addNicBtn.style.display = isGw ? 'none' : '';

    const gsec = document.getElementById('gateway-links-section');
    if (gsec) gsec.style.display = isGw ? 'block' : 'none';

    // Gateways have no per-interface meaning for the shared IP.
    const pnm = document.getElementById('primary-nic-name');
    if (pnm && isGw) pnm.innerText = 'ipv4';
};

// Append a new additional-interface row to the node editor.
window.addNicRow = function(name, ip, sw, gw, container) {
    const wrap = document.getElementById('extra-nics-rows');
    if (!wrap) return;

    if (!name) {
        const existing = new Set();
        document.querySelectorAll('#extra-nics-rows .nic-name').forEach(el => existing.add(el.value.trim()));
        const primary = document.getElementById('primary-nic-name');
        if (primary) existing.add(primary.innerText.trim());
        let n = 2;
        while (existing.has(`eth${n}`)) n++;
        name = `eth${n}`;
    }

    const row = document.createElement('div');
    row.className = 'nic-row';
    row.style.cssText = 'display:flex; gap:6px; align-items:center; margin-top:6px;';
    row.innerHTML = `
        <input type="text" class="w3-input w3-small w3-round nic-name" value="${name}" placeholder="eth2" style="flex:0 0 110px; background-color:#0f172a; color:#e2e8f0; border:1px solid #475569; height:32px;">
        <input type="text" class="w3-input w3-small w3-round nic-ip" value="${ip || ''}" placeholder="10.0.1.1/24" style="flex:1 1 auto; background-color:#0f172a; color:#e2e8f0; border:1px solid #475569; height:32px;">
        <input type="text" class="w3-input w3-small w3-round nic-gw" value="${gw || ''}" placeholder="optional" list="edit-gw-options" style="flex:1 1 auto; background-color:#0f172a; color:#e2e8f0; border:1px solid #475569; height:32px;">
        <select class="w3-select w3-small w3-round nic-switch" style="flex:0 0 150px; background-color:#0f172a; color:#e2e8f0; border:1px solid #475569; height:32px;"><option value="">-- None --</option></select>
        <div class="nic-container-col" title="pass-through: send this NIC into the guest &middot; container: keep it at the container level" style="flex:0 0 120px; display:flex; align-items:center; margin:0;">
          <select class="w3-select w3-small w3-round nic-mode" style="background-color:#0f172a; color:#e2e8f0; border:1px solid #475569; height:32px; width:100%;">
            <option value="pass-through">pass-through</option>
            <option value="container">container</option>
          </select>
        </div>
        <button type="button" class="w3-button w3-tiny w3-round w3-red" onclick="window.removeNicRow(this)" title="Remove" style="flex:0 0 28px; padding:2px 8px;">&times;</button>`;

    if (container) row.querySelector('.nic-mode').value = 'container';
    if (!window.nicContainerMode) row.querySelector('.nic-container-col').style.display = 'none';

    wrap.appendChild(row);
    if (sw) row.querySelector('.nic-switch').dataset.pending = sw;
    window.populateNicSwitchOptions();
};

window.removeNicRow = function(btn) {
    const row = btn.closest('.nic-row');
    if (row) row.remove();
};

window.clearNicRows = function() {
    const wrap = document.getElementById('extra-nics-rows');
    if (wrap) wrap.innerHTML = '';
};

// Read the repeater rows back into a structured list.
window.collectNicRows = function() {
    const rows = [];
    document.querySelectorAll('#extra-nics-rows .nic-row').forEach(r => {
        const nameEl = r.querySelector('.nic-name');
        const ipEl   = r.querySelector('.nic-ip');
        const gwEl   = r.querySelector('.nic-gw');
        const swEl   = r.querySelector('.nic-switch');
        const modeEl = r.querySelector('.nic-mode');
        const name = nameEl ? nameEl.value.trim() : '';
        const ip   = ipEl ? ipEl.value.trim() : '';
        const gw   = gwEl ? gwEl.value.trim() : '';
        const sw   = swEl ? swEl.value : '';
        const container = !!(modeEl && modeEl.value === 'container');
        if (name && ip) rows.push({ name, ip, gw, sw, container });
    });
    return rows;
};

// ---------------------------------------------------------------------------
// Node type / placement / plane matrix
//
// These fields are not independent. A host can be a local container, a cloud VM
// or an existing SSH host, but a switch or controller is always a local
// container; a tunnel is only ever a VPN protocol. Filtering here (and the same
// matrix in Node.validate_combination!) keeps the dialog from offering
// nonsensical combinations such as type=host + provider=ipsec.
// ---------------------------------------------------------------------------
window.NODE_MATRIX = {
    host:       { providers: ['local', 'gcp', 'aws', 'azure', 'external'], planes: ['data', 'mgmt', 'edge', 'transit'], defaultProvider: 'local',   defaultPlane: 'data' },
    switch:     { providers: ['local'],                                     planes: ['data', 'mgmt', 'edge', 'transit'], defaultProvider: 'local',   defaultPlane: 'data' },
    router:     { providers: ['local', 'gcp', 'aws', 'azure', 'external'], planes: ['data', 'mgmt', 'edge', 'transit'], defaultProvider: 'local',   defaultPlane: 'data' },
    gateway:    { providers: ['local', 'gcp', 'aws', 'azure', 'external'], planes: ['edge', 'transit'],                  defaultProvider: 'local',   defaultPlane: 'edge' },
    controller: { providers: ['local'],                                     planes: ['mgmt'],                             defaultProvider: 'local',   defaultPlane: 'mgmt' },
    tunnel:     { providers: ['openvpn', 'wireguard', 'ipsec'],             planes: ['transit'],                          defaultProvider: 'openvpn', defaultPlane: 'transit' }
};

window.PROVIDER_LABELS = {
    local: '🐳 Local (Docker)',
    external: '☁️ External (SSH)',
    gcp: '☁️ Google Cloud (GCP)',
    aws: '☁️ AWS',
    azure: '☁️ Azure',
    openvpn: '🛡️ OpenVPN',
    wireguard: '🛡️ WireGuard',
    ipsec: '🛡️ IPSec'
};

window.PLANE_LABELS = {
    data: 'Data Plane (Default)',
    mgmt: 'Management Plane',
    edge: 'Edge Plane (Public / Internet)',
    transit: 'Transit Plane (VPN / Tunnels)'
};

window.nodeRules = function(type) {
    return window.NODE_MATRIX[type] || window.NODE_MATRIX.host;
};

// Rebuild a <select> from an allowed list, keeping the current value when it is
// still allowed and otherwise falling back to the type's default.
window.rebuildConstrainedSelect = function(select, allowed, labels, fallback) {
    if (!select) return;
    const current = select.value;
    const keep = allowed.includes(current) ? current : (fallback || allowed[0]);
    select.innerHTML = '';
    allowed.forEach(value => {
        const opt = document.createElement('option');
        opt.value = value;
        opt.textContent = labels[value] || value;
        select.appendChild(opt);
    });
    select.value = keep;
};

// Refill the profile datalist with the kinds defined for this type. Provider is
// only used to narrow profiles that explicitly declare one; the shipped
// profiles are provider-less and therefore usable by local and cloud nodes
// alike (e.g. `router.frr` for a GCP gateway).
window.refreshProfileOptions = function(type, provider) {
    const input = document.getElementById('edit-kind');
    const list  = document.getElementById('node-profiles-list');
    if (!input || !list) return;

    const kinds = [...new Set((window.rawProfilesData || [])
        .filter(p => p.type === type)
        .filter(p => !p.provider || p.provider === 'local' || p.provider === provider)
        .map(p => p.kind)
        .filter(Boolean))].sort();

    list.innerHTML = '';
    kinds.forEach(k => {
        const opt = document.createElement('option');
        opt.value = k;
        list.appendChild(opt);
    });

    const current = input.value.trim();
    if (current && !kinds.includes(current)) input.value = '';
};

// Single entry point for every type/provider/plane change (and for opening the
// modal). Keeps the three selects mutually consistent, then lets
// updateDynamicLabels() do the field visibility / gateway layout work.
window.applyNodeConstraints = function() {
    const typeEl     = document.getElementById('edit-type');
    const providerEl = document.getElementById('edit-provider');
    const planeEl    = document.getElementById('edit-plane');
    if (!typeEl || !providerEl || !planeEl) return;

    const type  = typeEl.value || 'host';
    const rules = window.nodeRules(type);

    window.rebuildConstrainedSelect(providerEl, rules.providers, window.PROVIDER_LABELS, rules.defaultProvider);
    window.rebuildConstrainedSelect(planeEl, rules.planes, window.PLANE_LABELS, rules.defaultPlane);

    const providerLabel = document.getElementById('lbl-provider');
    if (providerLabel) providerLabel.innerText = (type === 'tunnel') ? 'VPN Protocol' : 'Provider';

    window.refreshProfileOptions(type, providerEl.value);

    const hint = document.getElementById('node-choice-hint');
    if (hint) {
        if (type === 'tunnel') {
            hint.innerHTML = '<i class="fas fa-info-circle"></i> Tunnel objects are configuration-only; the tunnel itself is built by the openvpn/wireguard role on the gateway/router nodes.';
        } else if (providerEl.value === 'local') {
            hint.innerHTML = '<i class="fas fa-info-circle"></i> Runs as a local container on this host.';
        } else if (['gcp', 'aws', 'azure'].includes(providerEl.value)) {
            hint.innerHTML = '<i class="fas fa-info-circle"></i> Provisioned as a cloud VM by Terraform (see the <b>Cloud VM</b> tab); IPs are harvested from state.';
        } else if (providerEl.value === 'external') {
            hint.innerHTML = '<i class="fas fa-info-circle"></i> An existing host reached over SSH — ctlabs does not create or destroy it.';
        } else {
            hint.innerHTML = '';
        }
    }

    if (window.updateDynamicLabels) window.updateDynamicLabels();
};

// Backwards-compatible alias for the old call sites.
window.updateNodeFormFields = function() { window.applyNodeConstraints(); };

window.computePrimaryNic = function(type, provider, plane) {
    if (provider && provider !== 'local') {
        return (plane === 'transit' || ['router', 'tunnel', 'gateway'].includes(type)) ? 'tun0' : 'eth1';
    }
    if (type === 'controller' || plane === 'mgmt') return 'eth0';
    return 'eth1';
};

window.updateDynamicLabels = function() {
    const typeEl = document.getElementById('edit-type');
    const providerEl = document.getElementById('edit-provider');
    const planeEl = document.getElementById('edit-plane');
    if (!typeEl || !providerEl) return;

    const type = typeEl.value;
    const provider = providerEl.value;

    const isVPN = (type === 'tunnel') && ['openvpn', 'wireguard', 'ipsec'].includes(provider);
    
    // Only real cloud VMs get the Terraform "Cloud VM" tab; an external SSH
    // host is not provisioned (or destroyed) by ctlabs.
    const isCloud = ['gcp', 'aws', 'azure'].includes(provider);

    // Swap the NIC section between the standard table and the gateway layout.
    if (window.refreshGatewayEditor) window.refreshGatewayEditor();

    // Toggle the Terraform Tab visibility
    const tfTabBtn = document.getElementById('tab-btn-terraform');
    if (tfTabBtn) {
        tfTabBtn.style.display = isCloud ? 'block' : 'none';
    }

    // Toggle visibility using W3CSS column classes
    document.querySelectorAll('.std-field').forEach(el => {
        el.style.display = isVPN ? 'none' : 'block';
    });
    document.querySelectorAll('.vpn-field').forEach(el => {
        el.style.display = isVPN ? 'block' : 'none';
    });

    if (isVPN) return;

    const divEth0 = document.getElementById('div-eth0');

    if (divEth0) {
        // eth0 gets its own field only when it isn't the node's primary
        // interface: cloud / external nodes keep a public mgmt IP there. Local
        // nodes (data or controller) show eth0 in the primary NIC row (or get
        // it auto-generated), so the standalone mgmt field is hidden.
        divEth0.style.display = (provider !== 'local') ? 'block' : 'none';
    }

    // Keep the primary NIC row label in sync (mirrors Lab.primary_nic_for).
    const pnm = document.getElementById('primary-nic-name');
    if (pnm) {
        const planeVal = planeEl ? planeEl.value : 'data';
        pnm.innerText = window.computePrimaryNic(type, provider, planeVal);
    }

    if (window.syncCloudVmYamlDraft) window.syncCloudVmYamlDraft();
    if (window.refreshGatewayEditor) window.refreshGatewayEditor();
    if (window.populateNicSwitchOptions) window.populateNicSwitchOptions();
};

window.getRawProfilesData = function() {
    const list = document.getElementById('node-profiles-list');
    if (list && list.dataset && list.dataset.profiles) {
        try {
            window.rawProfilesData = JSON.parse(list.dataset.profiles);
        } catch (e) {}
    }
    return window.rawProfilesData || [];
};

window.generateCloudVmYaml = function() {
    const nodeName = (document.getElementById('edit-node-name')?.value || '').trim() || 'cloud-vm';
    const type     = document.getElementById('edit-type')?.value || 'host';
    const kind     = (document.getElementById('edit-kind')?.value || '').trim();
    const plane    = document.getElementById('edit-plane')?.value || 'data';
    const rawIp    = (document.getElementById('edit-primary-ip')?.value || '').trim();
    const ipv4     = rawIp ? rawIp.split('/')[0].trim() : '';

    const profs = window.getRawProfilesData();
    const prof  = profs.find(p => p.type === type && p.kind === kind && (p.provider === 'gcp' || p.gcp || p.machine))
               || profs.find(p => p.kind === kind && (p.provider === 'gcp' || p.gcp || p.machine));
    const gcp   = (prof && prof.gcp) ? prof.gcp : {};

    const domain   = gcp.domain  || 'gcp.ctlabs.internal';
    const vmType   = (prof && prof.machine) || gcp.type || 'e2-micro';
    const zone     = gcp.zone    || 'us-east1-c';
    const profImg  = (prof && prof.image && prof.image !== 'N/A') ? prof.image : '';
    const image    = profImg || gcp.image || 'debian-12-bookworm-v20260310';
    const network  = gcp.network || 'net1-sub1';
    const nat      = (gcp.nat !== undefined) ? gcp.nat : (plane === 'transit' || type === 'router');
    const restart  = (gcp.restart !== undefined) ? gcp.restart : true;
    const role     = (plane === 'transit' || type === 'router') ? 'gateway' : 'node';

    const lines = [
        `- name     : ${nodeName}`,
        `  domain   : ${domain}`,
        `  type     : ${vmType}`,
        `  zone     : ${zone}`,
        `  image    : ${image}`,
        `  ssh_keys : |`,
        `    \${ssh_keys}`,
        `  network  : ${network}`
    ];
    if (ipv4) lines.push(`  ipv4     : ${ipv4}`);
    lines.push(
        `  nat      : ${nat}`,
        `  restart  : ${restart}`,
        `  spot     :`,
        `    action : STOP`,
        `    ttl    : 4`,
        `  disks    :`,
        `    boot   :`,
        `  labels   :`,
        `    ctlabs_created : true`,
        `    ctlabs_role    : ${role}`
    );
    return lines.join('\n') + '\n';
};

window.syncCloudVmYamlDraft = function(force = false) {
    if (window.currentEditNode && !force) return;
    const provider = document.getElementById('edit-provider')?.value;
    if (provider !== 'gcp') return;

    const cloudEditor = document.getElementById('node-cloud-vm-editor');
    if (!cloudEditor || (window.cloudVmManuallyEdited && !force)) return;

    const yamlText = window.generateCloudVmYaml();
    cloudEditor.value = yamlText;
    if (window.cmEditors && window.cmEditors['node-cloud-vm-editor']) {
        window.cmEditors['node-cloud-vm-editor'].setValue(yamlText);
    }
};

window.toggleVpnFields = function() {
    const typeEl = document.getElementById('edit-type');
    const providerEl = document.getElementById('edit-provider');
    if (!typeEl || !providerEl) return;

    const type = typeEl.value;
    const provider = providerEl.value;
    const isVPN = (type === 'tunnel') && ['openvpn', 'wireguard', 'ipsec'].includes(provider);

    const standardFields = document.getElementById('standard-network-fields');
    const vpnFields = document.getElementById('vpn-peer-fields');

    if (standardFields) standardFields.style.display = isVPN ? 'none' : 'block';
    if (vpnFields) vpnFields.style.display = isVPN ? 'block' : 'none';
};

window.editNodeConfig = async function(labName, nodeName) {
    window.currentEditLab = labName;
    window.currentEditNode = nodeName;

    document.getElementById('node-modal-icon').className = 'fas fa-edit';
    document.getElementById('node-modal-title').innerText = 'Configure Node: ';
    document.getElementById('editor-node-name').innerText = nodeName;
    document.getElementById('node-modal-save-text').innerText = 'Save Override';
    document.getElementById('edit-node-name').value = nodeName;
    document.getElementById('edit-node-name').disabled = true;
    document.getElementById('node-editor-result').style.display = 'none';

    try {
        const safeLab = labName.replace(/\.ya?ml$/i, '').split('/').map(encodeURIComponent).join('/');
        const res = await fetch(`/labs/${safeLab}/node/${encodeURIComponent(nodeName)}?t=${Date.now()}`);
        if (!res.ok) throw new Error("HTTP Status " + res.status);
        const data = await res.json();

        document.getElementById('node-yaml-editor').value = data.yaml || '';
        if (window.cmEditors && window.cmEditors['node-yaml-editor']) {
            window.cmEditors['node-yaml-editor'].setValue(data.yaml || '');
        }

        if (data.json) {
            const nodeObj = data.json[nodeName] || data.json || {};
            const nodeType = nodeObj.type || 'host';
            const nodePlane = nodeObj.plane || 'data';
            const nodeProvider = nodeObj.provider || 'local';

            document.getElementById('edit-type').value = nodeType;

            // Rebuild the provider/plane options for this type *before* applying
            // the node's saved values: a previous edit may have narrowed the
            // selects (e.g. a switch leaves only "local"), which would otherwise
            // swallow a saved provider/plane that has no matching option yet.
            if (typeof window.applyNodeConstraints === 'function') window.applyNodeConstraints();

            const providerEl = document.getElementById('edit-provider');
            if (providerEl) providerEl.value = nodeProvider;
            const planeEl = document.getElementById('edit-plane');
            if (planeEl) planeEl.value = nodePlane;

            // Trigger the UI Context safely
            if (typeof window.updateDynamicLabels === 'function') {
                window.updateDynamicLabels();
            }

            // Load the peers safely
            if (nodeObj.peers) {
                const pLocal = nodeObj.peers.local || {};
                const pRemote = nodeObj.peers.remote || {};
                document.getElementById('edit-peer-local-node').value = pLocal.node || '';
                document.getElementById('edit-peer-local-nic').value  = pLocal.nic || 'tun0';
                document.getElementById('edit-peer-remote-node').value = pRemote.node || '';
                document.getElementById('edit-peer-remote-nic').value = pRemote.nic || 'tun0';
            } else {
                document.getElementById('edit-peer-local-node').value = '';
                document.getElementById('edit-peer-local-nic').value = 'tun0';
                document.getElementById('edit-peer-remote-node').value = '';
                document.getElementById('edit-peer-remote-nic').value = 'tun0';
            }

            try {
                if (typeof window.applyNodeConstraints === 'function') window.applyNodeConstraints();
            } catch (e) { console.error("UI Setup Error:", e); }

            document.getElementById('edit-info').value = nodeObj.info || '';
            document.getElementById('edit-term').value = nodeObj.term || '';

            const needsLinuxFallback = ['host', 'controller', 'switch', 'router', 'gateway'].includes(nodeType) && nodeProvider === 'local';
            document.getElementById('edit-kind').value = nodeObj.profile || nodeObj.kind || (needsLinuxFallback ? 'linux' : '');

            // --- NIC EXTRACTION LOGIC ---
            // The "primary" NIC mirrors Lab.primary_nic_for: tun0 for remote /
            // cloud, eth0 for controllers / mgmt plane, eth1 otherwise. The
            // primary lives in the first NIC row; eth0 (when it isn't the
            // primary) has its own field; everything else becomes a repeater row.
            const primaryName = (nodeProvider !== 'local') ? 'tun0'
                              : (nodeType === 'controller' || nodePlane === 'mgmt') ? 'eth0'
                              : 'eth1';

            const cleanNics = {};
            if (nodeObj.nics && typeof nodeObj.nics === 'object') {
                for (const [key, value] of Object.entries(nodeObj.nics)) {
                    cleanNics[String(key).replace(/['"]/g, '').trim()] = value;
                }
            }

            const primaryIpEl = document.getElementById('edit-primary-ip');
            // Legacy nodes (natgw, switches, ...) keep their address in the
            // top-level `ipv4` field instead of `nics`. Surface it in the
            // primary IP field and remember to write it back on save.
            const ipv4Based = Object.keys(cleanNics).length === 0 && !!nodeObj.ipv4;
            window.currentEditNodeIpv4 = ipv4Based;
            if (primaryIpEl) primaryIpEl.value = ipv4Based ? nodeObj.ipv4 : (cleanNics[primaryName] || '');
            document.getElementById('edit-eth0').value = (primaryName !== 'eth0') ? (cleanNics['eth0'] || '') : '';

            const extraNics = [];
            for (const [name, ip] of Object.entries(cleanNics)) {
                if (name === primaryName) continue;
                if (name === 'eth0' && primaryName !== 'eth0') continue;
                extraNics.push({ name, ip });
            }

            // Which interface actually carries the node-level default gateway?
            // Only relevant when it isn't the primary NIC (e.g. ro0 -> eth1).
            const nicAddrs = ipv4Based
                ? { [primaryName]: nodeObj.ipv4 }
                : Object.assign({ [primaryName]: cleanNics[primaryName] },
                                Object.fromEntries(extraNics.map(n => [n.name, n.ip])));
            const gwOwner = nodeObj.gw ? (window.nicForGateway(nodeObj.gw, nicAddrs) || '') : '';
            window.currentEditNodeGwNic = (gwOwner && gwOwner !== primaryName) ? gwOwner : '';

            // Map each interface of this node -> connected switch, from the links table
            const nicSwitchMap = {};
            try {
                document.querySelectorAll('#network-links-table .link-row').forEach(row => {
                    const cols = row.querySelectorAll('td');
                    if (cols.length < 2) return;
                    [[0, 1], [1, 0]].forEach(pair => {
                        const a = pair[0], b = pair[1];
                        const nodeA = cols[a].querySelector('strong') ? cols[a].querySelector('strong').innerText.trim() : '';
                        const spanA = Array.from(cols[a].querySelectorAll('span')).find(s => s.innerText.includes('['));
                        const intA  = spanA ? spanA.innerText.replace(/[\[\]]/g, '').trim() : '';
                        const nodeB = cols[b].querySelector('strong') ? cols[b].querySelector('strong').innerText.trim() : '';
                        if (nodeA === nodeName && intA) nicSwitchMap[intA] = nodeB;
                    });
                });
            } catch (e) { console.error("NIC/switch scrape error:", e); }

            // Remember existing link peerings so legacy (ipv4-only) nodes —
            // which have no nics rows — don't lose their extra-plane uplinks.
            window.currentEditNodeLinkSwitches = Object.assign({}, nicSwitchMap);

            // Per-NIC gateways (primary gateway is the node-level 'gw')
            const nicGwsMap = (nodeObj.nic_gws && typeof nodeObj.nic_gws === 'object') ? nodeObj.nic_gws : {};

            // Per-NIC "keep in container" flags (qemu nodes)
            const nicContainerMap = (nodeObj.nic_container && typeof nodeObj.nic_container === 'object') ? nodeObj.nic_container : {};

            // Primary interface label (auto): eth1 data, eth0 mgmt, tun0 remote
            const pnm = document.getElementById('primary-nic-name');
            if (pnm) pnm.innerText = primaryName;

            // Populate the additional-interfaces repeater
            if (window.refreshNicContainerMode) window.refreshNicContainerMode();
            window.clearNicRows();
            extraNics.forEach(n => window.addNicRow(
                n.name, n.ip, nicSwitchMap[n.name] || '',
                (n.name === gwOwner) ? nodeObj.gw : (nicGwsMap[n.name] || ''),
                !!(nicContainerMap[n.name] === true || nicContainerMap[n.name] === 'true')
            ));

            // Host-located gateway: a single shared IP plus one router link per
            // plane, keyed by the existing interface names (eth1, eth2, ...).
            if (window.clearGatewayRouterRows) window.clearGatewayRouterRows();
            if (nodeType === 'gateway') {
                Object.keys(nicSwitchMap)
                    .sort((a, b) => (parseInt(a.replace(/\D/g, ''), 10) || 0) - (parseInt(b.replace(/\D/g, ''), 10) || 0))
                    .forEach(nic => window.addGatewayRouterRow(nic, nicSwitchMap[nic]));
            }
            // --------------------------------

            let connectedSwitch = '';
            try {
                const switchNic = (nodePlane === 'mgmt' || nodeType === 'controller') ? 'eth0' : 'eth1';
                const linkRows = document.querySelectorAll('#network-links-table .link-row');
                for (const row of linkRows) {
                    const cols = row.querySelectorAll('td');
                    if (cols.length >= 2) {
                        const nodeA = cols[0].querySelector('strong')?.innerText.trim();
                        const nodeB = cols[1].querySelector('strong')?.innerText.trim();
                        const spanA = Array.from(cols[0].querySelectorAll('span')).find(s => s.innerText.includes('['));
                        const spanB = Array.from(cols[1].querySelectorAll('span')).find(s => s.innerText.includes('['));

                        const intA = spanA ? spanA.innerText.replace(/\[|\]/g, '').trim() : '';
                        const intB = spanB ? spanB.innerText.replace(/\[|\]/g, '').trim() : '';

                        if (nodeA && intA && nodeB && intB) {
                            const sideA = `${nodeA}:${intA}`;
                            const sideB = `${nodeB}:${intB}`;
                            const targetSearch = `${nodeName}:${switchNic}`;

                            if (sideA === targetSearch) {
                                connectedSwitch = nodeB; break;
                            } else if (sideB === targetSearch) {
                                connectedSwitch = nodeA; break;
                            }
                        }
                    }
                }
            } catch (e) { console.error("DOM Link Scraper Error:", e); }

            if (!connectedSwitch && nodePlane === 'mgmt') {
                connectedSwitch = (nodeType === 'switch') ? 'ro0' : 'sw0';
            }

            if (connectedSwitch) {
                const switchSelect = document.getElementById('edit-switch');
                if (switchSelect) {
                    const exists = Array.from(switchSelect.options).some(o => o.value === connectedSwitch);
                    if (!exists) switchSelect.innerHTML += `<option value="${connectedSwitch}">${connectedSwitch}</option>`;
                    switchSelect.value = connectedSwitch;
                }
            }

            document.getElementById('edit-gw').value =
                (gwOwner && gwOwner !== primaryName) ? '' : (nodeObj.gw || '');
            if (!nodeObj.gw && connectedSwitch && typeof window.updateGatewayForSwitch === 'function') {
                try { window.updateGatewayForSwitch(connectedSwitch); } catch(e) {}
            }

            try {
                let urlStr = '';
                if (nodeObj.urls && typeof nodeObj.urls === 'object') {
                    for (const [title, link] of Object.entries(nodeObj.urls)) urlStr += `${title}|${link}\n`;
                }
                document.getElementById('edit-urls').value = urlStr.trim();
                document.getElementById('edit-vols').value = Array.isArray(nodeObj.vols) ? nodeObj.vols.join('\n') : (nodeObj.vols || '');
                document.getElementById('edit-env').value  = Array.isArray(nodeObj.env)  ? nodeObj.env.join('\n')  : (nodeObj.env || '');
                document.getElementById('edit-devs').value = Array.isArray(nodeObj.devs) ? nodeObj.devs.join('\n') : (nodeObj.devs || '');

                setTimeout(() => {
                    document.querySelectorAll('#AdvancedEdit textarea').forEach(ta => {
                       ta.style.height = '56px';
                       ta.style.height = Math.max(ta.scrollHeight, 56) + 'px';
                    });
                }, 10);
            } catch (e) { console.error("Advanced Fields Error:", e); }

            // --- LOAD CLOUD VM YAML ---
            const cloudEditor = document.getElementById('node-cloud-vm-editor');
            if (cloudEditor) {
                if (data.cloud_vm_yaml) {
                    cloudEditor.value = data.cloud_vm_yaml;
                    if (window.cmEditors && window.cmEditors['node-cloud-vm-editor']) {
                        window.cmEditors['node-cloud-vm-editor'].setValue(data.cloud_vm_yaml);
                    }
                } else {
                    // Provide a helpful default skeleton if it's a new cloud node
                    const defaultVmYaml = `- name: ${nodeName}\n  domain: gcp.ctlabs.internal\n  type: e2-micro\n  zone: us-east1-c\n  image: debian-12-bookworm-v20260310\n  network: net1-sub1\n  nat: true\n`;
                    cloudEditor.value = defaultVmYaml;
                    if (window.cmEditors && window.cmEditors['node-cloud-vm-editor']) {
                        window.cmEditors['node-cloud-vm-editor'].setValue(defaultVmYaml);
                    }
                }
            }
            
            // Trigger auto-resize for the new textareas
            setTimeout(() => {
                const tfEdit = document.getElementById('TerraformEdit');
                if (tfEdit) {
                    tfEdit.querySelectorAll('textarea').forEach(ta => {
                       ta.style.height = '56px';
                       ta.style.height = Math.max(ta.scrollHeight, 56) + 'px';
                    });
                }
            }, 10);
            // -----------------------------
        }

        const defaultTabBtn = document.getElementById('defaultTab');
        if (defaultTabBtn) defaultTabBtn.click();
        document.getElementById('node-editor-modal').style.display = 'block';
    } catch (err) {
        alert("Failed to load node configuration. " + err.message);
    }
};

window.openAddNodeModal = function(labPath) {
    window.currentEditLab = labPath;
    window.currentEditNode = null;
    window.currentEditNodeIpv4 = false;
    window.currentEditNodeLinkSwitches = {};
    window.currentEditNodeGwNic = '';

    document.getElementById('node-modal-icon').className = 'fas fa-plus-circle';
    document.getElementById('node-modal-title').innerText = 'Add Node';
    document.getElementById('editor-node-name').innerText = '';
    document.getElementById('node-modal-save-text').innerText = 'Add Node';

    ['edit-node-name','edit-type','edit-kind','edit-switch','edit-eth0','edit-primary-ip','edit-gw','edit-vols','edit-env','edit-devs','edit-info','edit-term','edit-urls', 'edit-plane', 'edit-node-tf-dir', 'edit-node-tf-workspace', 'edit-node-tf-cmds', 'edit-node-tf-vars', 'edit-node-tf-vault-project', 'edit-node-tf-vault-roleset'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });

    if (window.clearNicRows) window.clearNicRows();
    if (window.clearGatewayRouterRows) window.clearGatewayRouterRows();

    // Start every new node from the most common setup (a local host on the
    // data plane); applyNodeConstraints() then narrows the provider/plane/
    // profile choices to whatever is valid for the selected type.
    const typeEl = document.getElementById('edit-type');
    if (typeEl) typeEl.value = 'host';
    const providerEl = document.getElementById('edit-provider');
    if (providerEl) providerEl.value = 'local';
    const planeEl = document.getElementById('edit-plane');
    if (planeEl) planeEl.value = 'data';

    document.getElementById('node-yaml-editor').value = '';
    if (window.cmEditors && window.cmEditors['node-yaml-editor']) {
        window.cmEditors['node-yaml-editor'].setValue('');
    }

    document.getElementById('edit-node-name').disabled = false;
    document.getElementById('node-editor-result').style.display = 'none';
    window.cloudVmManuallyEdited = false;

    const cloudEditor = document.getElementById('node-cloud-vm-editor');
    if (cloudEditor) {
        cloudEditor.value = '';
        if (window.cmEditors && window.cmEditors['node-cloud-vm-editor']) {
            window.cmEditors['node-cloud-vm-editor'].setValue('');
        }
    }

    if (!window._cloudVmSyncWired) {
        window._cloudVmSyncWired = true;
        ['edit-node-name', 'edit-primary-ip'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('input', () => window.syncCloudVmYamlDraft());
        });
        if (cloudEditor) {
            cloudEditor.addEventListener('input', () => { window.cloudVmManuallyEdited = true; });
        }
    }

    if (window.refreshNicContainerMode) window.refreshNicContainerMode();
    if (window.applyNodeConstraints) window.applyNodeConstraints();
    document.getElementById('defaultTab').click();
    document.getElementById('node-editor-modal').style.display = 'block';
};

window.saveNodeConfig = async function() {
    const resultDiv = document.getElementById('node-editor-result');
    const btn = document.getElementById('node-modal-save-btn');
    const origBtnHtml = btn.innerHTML;

    const isAdding = !window.currentEditNode;
    const nodeName = isAdding ? document.getElementById('edit-node-name').value.trim() : window.currentEditNode;

    if (!nodeName) return alert("Node Name is required.");

    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';

    const formData  = new URLSearchParams();
    const yamlEditTab = document.getElementById('YamlEdit');
    const isYaml = yamlEditTab && yamlEditTab.style.display === 'block';

    let typeField = document.getElementById('edit-type').value;
    let providerField = document.getElementById('edit-provider').value;
    let planeEl = document.getElementById('edit-plane');
    let planeField = planeEl ? planeEl.value : 'data';

    let primaryIp  = document.getElementById('edit-primary-ip').value.trim();
    let eth0Field  = document.getElementById('edit-eth0').value.trim();
    let gwField    = document.getElementById('edit-gw').value.trim();
    let finalTerm  = document.getElementById('edit-term').value.trim();

    // Primary NIC name (mirrors Lab.primary_nic_for & updateDynamicLabels).
    let primaryNicJs = window.computePrimaryNic(typeField, providerField, planeField);

    if (providerField !== 'local' && !finalTerm && eth0Field) {
        const ipOnly = eth0Field.split('/')[0];
        finalTerm = `ssh://ansible@${ipOnly}`;
    }

    const nicRows = window.collectNicRows ? window.collectNicRows() : [];

    let nicsArray = [];
    if (primaryNicJs !== 'eth0' && eth0Field) nicsArray.push(`eth0=${eth0Field}`);
    if (primaryIp) nicsArray.push(`${primaryNicJs}=${primaryIp}`);
    nicRows.forEach(r => nicsArray.push(`${r.name}=${r.ip}`));

    let finalNics = nicsArray.join('\n');

    // Per-NIC switch wiring map (JSON) — lets the backend auto-create one
    // link per interface instead of only wiring the primary NIC.
    const nicSwitches = {};
    const mainSwitchEl = document.getElementById('edit-switch');
    if (typeField === 'gateway') {
        // Gateways keep a single shared IP and one link per router.
        window.collectGatewayRouterRows().forEach(r => { if (r.router) nicSwitches[r.nic] = r.router; });
    } else {
        // Legacy (ipv4-only) nodes have no nics rows, so re-submit their existing
        // non-primary link peerings to keep them from being torn down on save.
        if (window.currentEditNodeIpv4 && window.currentEditNodeLinkSwitches) {
            for (const [nic, sw] of Object.entries(window.currentEditNodeLinkSwitches)) {
                if (nic !== primaryNicJs && sw) nicSwitches[nic] = sw;
            }
        }
        if (mainSwitchEl && mainSwitchEl.value) nicSwitches[primaryNicJs] = mainSwitchEl.value;
        nicRows.forEach(r => { if (r.sw) nicSwitches[r.name] = r.sw; });
    }

    // Per-NIC gateway map — the primary NIC's gateway is the node-level 'gw'.
    // A node-level gateway shown on a non-primary interface (e.g. ro0 -> eth1)
    // is folded back into the top-level `gw` so the engine keeps applying it as
    // the metric-0 default route rather than a per-NIC secondary route.
    const nicGws = {};
    const gwNic = window.currentEditNodeGwNic;
    if (gwNic && gwNic !== primaryNicJs) {
        const row = nicRows.find(r => r.name === gwNic);
        if (row) {
            gwField = row.gw || '';
            row.gw = '';
        }
    }
    nicRows.forEach(r => { if (r.gw) nicGws[r.name] = r.gw; });

    // Per-NIC "keep in container" map (qemu nodes only).
    const nicContainer = {};
    nicRows.forEach(r => { if (r.container) nicContainer[r.name] = true; });

    if (isAdding) {
        formData.append('node_name', nodeName);
        formData.append('switch', document.getElementById('edit-switch').value);
        formData.append('ip', primaryIp || eth0Field);
    } else {
        formData.append('switch', document.getElementById('edit-switch').value);
    }

    const isVPN = (typeField === 'tunnel') && ['openvpn', 'wireguard', 'ipsec'].includes(providerField);
    const isCloudProvider = ['gcp', 'aws', 'azure'].includes(providerField);

    if (isYaml && !isAdding) {
        formData.append('format', 'yaml');
        const yamlValue = window.cmEditors && window.cmEditors['node-yaml-editor'] ? window.cmEditors['node-yaml-editor'].getValue() : document.getElementById('node-yaml-editor').value;
        formData.append('yaml_data', yamlValue);
    } else {
        formData.append('format', 'form');
        formData.append('type', typeField);
        formData.append('provider', providerField);
        formData.append('plane', planeField);

        // ALWAYS append these safe defaults
        formData.append('profile', document.getElementById('edit-kind').value);
        // Gateways have no default gateway of their own.
        formData.append('gw', typeField === 'gateway' ? '' : gwField);
        if (window.currentEditNodeIpv4 || typeField === 'gateway') {
            // Legacy ipv4-based node: round-trip the top-level `ipv4` field and
            // don't emit `nics` (the engine reads `ipv4` for gateways/switches).
            formData.append('ipv4', primaryIp);
        } else {
            formData.append('nics', finalNics);
        }
        formData.append('nic_switches', JSON.stringify(nicSwitches));
        formData.append('nic_gws', JSON.stringify(nicGws));
        formData.append('nic_container', JSON.stringify(nicContainer));

        // --- VPN PAYLOAD ---
        if (isVPN) {
            const peersObj = {
                local: {
                    node: document.getElementById('edit-peer-local-node').value.trim(),
                    nic: document.getElementById('edit-peer-local-nic').value.trim() || 'tun0'
                },
                remote: {
                    node: document.getElementById('edit-peer-remote-node').value.trim(),
                    nic: document.getElementById('edit-peer-remote-nic').value.trim() || 'tun0'
                }
            };
            formData.append('peers', JSON.stringify(peersObj));
        }

        // --- CLOUD VM PAYLOAD ---
        if (isCloudProvider) {
            if (isAdding && !window.cloudVmManuallyEdited && window.syncCloudVmYamlDraft) {
                window.syncCloudVmYamlDraft();
            }
            const cloudEditor = document.getElementById('node-cloud-vm-editor');
            const cloudYaml = window.cmEditors && window.cmEditors['node-cloud-vm-editor'] ? window.cmEditors['node-cloud-vm-editor'].getValue() : (cloudEditor ? cloudEditor.value : '');
            console.log("[DIAGNOSTIC - FRONTEND] Cloud YAML Payload:\n", cloudYaml);
            formData.append('cloud_vm_yaml', cloudYaml);
        }

        formData.append('info', document.getElementById('edit-info').value);
        formData.append('urls_text', document.getElementById('edit-urls').value);
        formData.append('term', finalTerm);
        formData.append('vols', document.getElementById('edit-vols').value);
        formData.append('env',  document.getElementById('edit-env').value);
        formData.append('devs', document.getElementById('edit-devs').value);
    }

    const safeLab = window.currentEditLab.replace(/\.ya?ml$/i, '').split('/').map(encodeURIComponent).join('/');

    try {
        if (isAdding) {
            const labStateEl = document.getElementById('lab-running-state');
            const isRunning = labStateEl && labStateEl.getAttribute('data-is-running') === 'true';
            const createUrl = isRunning ? `/labs/${safeLab}/node` : `/labs/${safeLab}/node/new`;

            const createRes = await fetch(createUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: formData.toString()
            });

            if (!createRes.ok) throw new Error(await createRes.text());
        }

        const editRes = await fetch(`/labs/${safeLab}/node_edit/${encodeURIComponent(nodeName)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: formData.toString()
        });
        const data = await editRes.json();

        if (editRes.ok) {
            resultDiv.style.cssText = 'background-color: rgba(16, 185, 129, 0.2); color: #10b981; display: block; padding: 8px;';
            resultDiv.innerHTML = '<i class="fas fa-check-circle w3-text-green"></i> Node saved successfully! (Reloading...)';
            setTimeout(() => location.reload(), 800);
        } else {
            throw new Error(data.error || "Failed to save node.");
        }
    } catch (err) {
        resultDiv.style.cssText = 'background-color: rgba(239, 68, 68, 0.2); color: #ef4444; display: block; padding: 8px;';
        resultDiv.innerHTML = '<i class="fas fa-times-circle w3-text-red"></i> ' + err.message;
        btn.disabled = false;
        btn.innerHTML = origBtnHtml;
    }
};

window.openEditorTab = function(evt, tabName) {
    let i, x, tablinks;
    x = document.getElementsByClassName("editor-tab");
    for (i = 0; i < x.length; i++) x[i].style.display = "none";
    tablinks = document.getElementsByClassName("editor-tablink");
    for (i = 0; i < tablinks.length; i++) tablinks[i].className = tablinks[i].className.replace(" w3-text-blue", "");
    document.getElementById(tabName).style.display = "block";
    evt.currentTarget.className += " w3-text-blue";

    if (tabName === 'YamlEdit') {
        window.initCodeEditor('node-yaml-editor', 'yaml');

        if (!window.currentEditNode && window.cmEditors && window.cmEditors['node-yaml-editor']) {
            const cm = window.cmEditors['node-yaml-editor'];
            if (cm.getValue().trim() === '') {
                cm.setValue("# Note: The Form and Raw YAML tabs do not sync in real-time.\n# Whichever tab you are viewing when you click 'Save Node'\n# is the data that will be saved to your lab.");
            }
        }
    }
    if (tabName === 'TerraformEdit') {
        window.initCodeEditor('node-cloud-vm-editor', 'yaml');
    }
};

window.filterNodes = function() {
    const input = document.getElementById('node-filter-input');
    if (!input) return;
    const filter = input.value.toUpperCase();
    const rows = document.getElementById('active-nodes-table')?.getElementsByClassName('node-row') || [];
    for (let i = 0; i < rows.length; i++) {
        rows[i].style.display = rows[i].innerText.toUpperCase().indexOf(filter) > -1 ? "" : "none";
    }
};

window.filterNodeProfiles = function() {
    const input = document.getElementById('profile-filter-input');
    if (!input) return;
    const filter = input.value.toUpperCase();
    const rows = document.getElementById('node-profiles-table')?.getElementsByClassName('profile-row') || [];
    for (let i = 0; i < rows.length; i++) {
        rows[i].style.display = rows[i].innerText.toUpperCase().indexOf(filter) > -1 ? "" : "none";
    }
};

// ===================================================
// REMOTE HOST LIVENESS WATCHER
// ===================================================
window.checkRemoteHosts = async function() {
    // Only target icons that are still spinning (unprocessed)
    const icons = document.querySelectorAll('.rhost-status-icon.fa-spin');
    if (icons.length === 0) return; // Nothing new to check

    console.log(`[Ping] Found ${icons.length} unprocessed remote hosts.`);

    for (let el of icons) {
        const rawLab = el.getAttribute('data-lab');
        if (!rawLab) continue;

        const safeLab = rawLab.replace(/\.ya?ml$/i, '').split('/').map(encodeURIComponent).join('/');
        const node = encodeURIComponent(el.getAttribute('data-node'));

        // Instantly remove the spin class so we don't check it twice next loop
        el.classList.remove('fa-circle-notch', 'fa-spin', 'w3-text-gray');
        el.classList.add('fa-circle');

        console.log(`[Ping] Sending request to backend for node: ${decodeURIComponent(node)}...`);

        try {
            const res = await fetch(`/labs/${safeLab}/node/${node}/ping`);
            const data = await res.json();

            if (res.ok && data.alive) {
                console.log(`[Ping] ${decodeURIComponent(node)} is ALIVE!`);
                el.style.color = '#10b981'; // Green
                el.title = "Reachable via SSH";
            } else {
                console.warn(`[Ping] ${decodeURIComponent(node)} is OFFLINE:`, data.error || "Timeout");
                el.style.color = '#ef4444'; // Red
                el.title = data.error ? `Error: ${data.error}` : "Unreachable (Timeout)";
            }
        } catch (e) {
            console.error(`[Ping] Network/Fetch error for ${decodeURIComponent(node)}:`, e);
            el.style.color = '#ef4444';
            el.title = "Network error checking status";
        }
    }
};

// Start a background watcher that runs every 2 seconds.
// Whenever the dashboard dynamically reloads the nodes.erb card, this will instantly catch it!
setInterval(window.checkRemoteHosts, 2000);
