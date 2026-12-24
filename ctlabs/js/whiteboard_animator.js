/* ============================================================================
 * CTLABS Whiteboard Animation Studio (D2 Multi-Scene + Stroke-Draw + TTS -> WebM)
 * ============================================================================ */
(function () {
  'use strict';

  const WB_TEMPLATES = {
    arch_explainer: {
      title: 'System Architecture Explainer',
      source: `# @scene 1 | Let's walk through how incoming user traffic flows through a modern web architecture.
direction: right

user: User {
  shape: person
}

scenes: {
  # @scene 2 | Requests first hit the API Gateway, which terminates TLS and enforces rate limits.
  2: {
    gw: API Gateway {
      icon: net:gateway
    }
    user -> gw: HTTPS
  }

  # @scene 3 | Validated requests are routed to our stateless backend services for business logic.
  3: {
    api: Backend API {
      icon: net:server
    }
    gw -> api: gRPC
  }

  # @scene 4 | Finally, the API reads hot data from Redis and persists transactions into PostgreSQL.
  4: {
    cache: Redis Cache {
      shape: cylinder
    }
    db: PostgreSQL {
      shape: cylinder
      icon: net:database
    }
    api -> cache: Fast Lookup
    api -> db: SQL Write
  }
}
`
    },
    security_attack: {
      title: 'Autonomous AI Agent Loop',
      source: `# @scene 1 | Autonomous AI security tools start with a single high-level objective from an operator.
direction: right

goal: Operator Goal {
  shape: document
}

scenes: {
  # @scene 2 | An orchestrator agent uses an LLM to break the goal into concrete reconnaissance tasks.
  2: {
    planner: Planner Agent
    llm: Frontier LLM {
      shape: cloud
    }
    goal -> planner: Objective
    planner <-> llm: Reasoning
  }

  # @scene 3 | Worker agents probe the target network, enumerate exposed services, and collect findings.
  3: {
    worker: Execution Agent
    target: Target Network {
      icon: net:firewall
    }
    planner -> worker: Dispatch Tasks
    worker -> target: Scan & Probe
  }

  # @scene 4 | Results feed back into the loop so the agent adapts its strategy automatically, while defenders monitor alerts.
  4: {
    siem: Detection & SIEM {
      icon: net:server
    }
    target -> worker: Telemetry
    worker -> planner: Update State
    target -> siem: Anomaly Alerts
  }
}
`
    },
    k8s_traffic: {
      title: 'Kubernetes Ingress Flow',
      source: `# @scene 1 | External clients connect to the cluster using HTTPS over a standard domain name.
direction: right

client: Browser Client {
  shape: person
}

scenes: {
  # @scene 2 | The Gateway API controller receives traffic and matches HTTP routes.
  2: {
    gw: Traefik Gateway {
      icon: net:loadbalancer
    }
    client -> gw: HTTPS :443
  }

  # @scene 3 | Matched routes forward requests to a Kubernetes Service backed by healthy application pods.
  3: {
    svc: ClusterIP Service
    p1: App Pod 1 { icon: net:k8s_pod }
    p2: App Pod 2 { icon: net:k8s_pod }
    gw -> svc: HTTPRoute
    svc -> p1
    svc -> p2
  }
}
`
    },
    blank_scenes: {
      title: 'Whiteboard Explainer',
      source: `# @scene 1 | Introduce the first component on the whiteboard.
direction: right

start: Starting Node

scenes: {
  # @scene 2 | Explain what gets added in scene 2.
  2: {
    next: Next Component
    start -> next: Connects
  }
}
`
    }
  };

  const BOARD_STYLES = {
    whiteboard: {
      bg: '#ffffff',
      border: '#e2e8f0',
      grid: null,
      d2Theme: '0',
      captionBg: 'rgba(15, 23, 42, 0.88)',
      captionFg: '#f8fafc',
      penBody: '#1e293b',
      penAccent: '#0284c7',
      penTip: '#0f172a',
      badgeBg: 'rgba(15, 23, 42, 0.08)',
      badgeFg: '#475569'
    },
    dotgrid: {
      bg: '#fbfdff',
      border: '#cbd5e1',
      grid: 'dots',
      dotColor: '#cbd5e1',
      d2Theme: '0',
      captionBg: 'rgba(15, 23, 42, 0.88)',
      captionFg: '#f8fafc',
      penBody: '#1e293b',
      penAccent: '#2563eb',
      penTip: '#0f172a',
      badgeBg: 'rgba(15, 23, 42, 0.08)',
      badgeFg: '#475569'
    },
    slate: {
      bg: '#1e293b',
      border: '#334155',
      grid: 'lines',
      lineColor: 'rgba(148, 163, 184, 0.08)',
      d2Theme: 'slate',
      captionBg: 'rgba(15, 23, 42, 0.92)',
      captionFg: '#f8fafc',
      penBody: '#e2e8f0',
      penAccent: '#38bdf8',
      penTip: '#38bdf8',
      badgeBg: 'rgba(15, 23, 42, 0.65)',
      badgeFg: '#cbd5e1'
    },
    chalkboard: {
      bg: '#152921',
      border: '#2c4a3e',
      grid: null,
      d2Theme: 'slate',
      captionBg: 'rgba(10, 20, 16, 0.88)',
      captionFg: '#f1f5f9',
      penBody: '#f8fafc',
      penAccent: '#facc15',
      penTip: '#fef9c3',
      badgeBg: 'rgba(255, 255, 255, 0.09)',
      badgeFg: '#cbd5e1'
    }
  };

  function getActiveWalkthroughSlug() {
    if (window.WalkthroughConfig && window.WalkthroughConfig.activeWalkthrough) {
      return window.WalkthroughConfig.activeWalkthrough;
    }
    const sel = document.getElementById('walkthrough-select');
    return sel ? sel.value : '';
  }

  function getActiveRecordingId() {
    const active = document.querySelector('.rec-item.active');
    return active ? (active.getAttribute('data-id') || '') : '';
  }

  // ---- SVG Geometry Extraction (uses browser SVG DOM once per compile) ----
  async function parseSvgScene(svgText) {
    const host = document.createElement('div');
    // Never use visibility:hidden here — visibility is inherited by children and would break visibility filtering!
    host.style.cssText = 'position:fixed;left:-99999px;top:0;width:1280px;height:720px;opacity:0;pointer-events:none;overflow:visible;';
    host.innerHTML = svgText;
    document.body.appendChild(host);

    try {
      const outerSvg = host.querySelector('svg');
      if (!outerSvg) return { vb: { x: 0, y: 0, w: 800, h: 500 }, primitives: [] };

      // D2 emits an outer <svg> wrapping an inner <svg class="d2-..." viewBox="...">
      const innerSvg = outerSvg.querySelector('svg[viewBox]') || outerSvg;
      const vbAttr = (innerSvg.getAttribute('viewBox') || outerSvg.getAttribute('viewBox') || '0 0 800 500').trim();
      const vbParts = vbAttr.split(/[\s,]+/).map(Number);
      const vb = {
        x: Number.isFinite(vbParts[0]) ? vbParts[0] : 0,
        y: Number.isFinite(vbParts[1]) ? vbParts[1] : 0,
        w: Number.isFinite(vbParts[2]) && vbParts[2] > 0 ? vbParts[2] : 800,
        h: Number.isFinite(vbParts[3]) && vbParts[3] > 0 ? vbParts[3] : 500
      };

      const rootScreenCtm = innerSvg.getScreenCTM();
      const invRoot = rootScreenCtm ? rootScreenCtm.inverse() : null;

      const primitives = [];
      const imageLoads = [];
      const skipTags = new Set(['defs', 'mask', 'clippath', 'pattern', 'symbol', 'marker', 'style', 'title', 'desc', 'metadata']);

      const isInsideSkipped = (el) => {
        let cur = el.parentElement;
        while (cur && cur !== host) {
          if (skipTags.has((cur.tagName || '').toLowerCase())) return true;
          cur = cur.parentElement;
        }
        return false;
      };

      const isTransparent = (val) => {
        if (!val || val === 'none' || val === 'transparent') return true;
        if (val.startsWith('url(')) return true;
        if (val.startsWith('rgba(') && /,\s*0(?:\.0+)?\s*\)$/.test(val)) return true;
        return false;
      };

      const toRootMatrix = (el) => {
        const ctm = el.getScreenCTM();
        if (ctm && invRoot) {
          try {
            return invRoot.multiply(ctm);
          } catch (_) {}
        }
        return new DOMMatrix();
      };

      const getGroupKey = (el) => {
        const parts = [];
        let cur = el.parentElement;
        while (cur && cur !== innerSvg && cur !== outerSvg && cur !== host) {
          const cls = (cur.getAttribute('class') || '').trim();
          const id = (cur.getAttribute('id') || '').trim();
          if (id) parts.push('#' + id);
          else if (cls) parts.push('.' + cls.split(/\s+/).slice(0, 2).join('.'));
          cur = cur.parentElement;
        }
        return parts.reverse().join('>');
      };

      const buildElementPath = (tag, el) => {
        if (tag === 'path') {
          const d = el.getAttribute('d');
          return d ? new Path2D(d) : null;
        }
        if (tag === 'rect') {
          const x = parseFloat(el.getAttribute('x') || '0');
          const y = parseFloat(el.getAttribute('y') || '0');
          const w = parseFloat(el.getAttribute('width') || '0');
          const h = parseFloat(el.getAttribute('height') || '0');
          if (!(w > 0 && h > 0)) return null;
          let rx = parseFloat(el.getAttribute('rx') || '0');
          let ry = parseFloat(el.getAttribute('ry') || rx || '0');
          rx = Math.min(rx, w / 2);
          ry = Math.min(ry, h / 2);
          const p = new Path2D();
          if (rx > 0 || ry > 0) {
            p.moveTo(x + rx, y);
            p.lineTo(x + w - rx, y);
            p.quadraticCurveTo(x + w, y, x + w, y + ry);
            p.lineTo(x + w, y + h - ry);
            p.quadraticCurveTo(x + w, y + h, x + w - rx, y + h);
            p.lineTo(x + rx, y + h);
            p.quadraticCurveTo(x, y + h, x, y + h - ry);
            p.lineTo(x, y + ry);
            p.quadraticCurveTo(x, y, x + rx, y);
            p.closePath();
          } else {
            p.rect(x, y, w, h);
          }
          return p;
        }
        if (tag === 'circle') {
          const cx = parseFloat(el.getAttribute('cx') || '0');
          const cy = parseFloat(el.getAttribute('cy') || '0');
          const r = parseFloat(el.getAttribute('r') || '0');
          if (!(r > 0)) return null;
          const p = new Path2D();
          p.arc(cx, cy, r, 0, Math.PI * 2);
          return p;
        }
        if (tag === 'ellipse') {
          const cx = parseFloat(el.getAttribute('cx') || '0');
          const cy = parseFloat(el.getAttribute('cy') || '0');
          const rx = parseFloat(el.getAttribute('rx') || '0');
          const ry = parseFloat(el.getAttribute('ry') || '0');
          if (!(rx > 0 && ry > 0)) return null;
          const p = new Path2D();
          p.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          return p;
        }
        if (tag === 'line') {
          const x1 = parseFloat(el.getAttribute('x1') || '0');
          const y1 = parseFloat(el.getAttribute('y1') || '0');
          const x2 = parseFloat(el.getAttribute('x2') || '0');
          const y2 = parseFloat(el.getAttribute('y2') || '0');
          const p = new Path2D();
          p.moveTo(x1, y1);
          p.lineTo(x2, y2);
          return p;
        }
        if (tag === 'polygon' || tag === 'polyline') {
          const raw = (el.getAttribute('points') || '').trim();
          const nums = raw.split(/[\s,]+/).map(Number).filter(Number.isFinite);
          if (nums.length < 4) return null;
          const p = new Path2D();
          p.moveTo(nums[0], nums[1]);
          for (let i = 2; i < nums.length - 1; i += 2) {
            p.lineTo(nums[i], nums[i + 1]);
          }
          if (tag === 'polygon') p.closePath();
          return p;
        }
        return null;
      };

      const elements = innerSvg.querySelectorAll('path, rect, circle, ellipse, line, polygon, polyline, text, image');
      elements.forEach((el, domIdx) => {
        if (isInsideSkipped(el)) return;
        const tag = (el.tagName || '').toLowerCase();
        const cls = (el.getAttribute('class') || '');
        if (cls.includes('sketch-overlay')) return;

        const cs = window.getComputedStyle(el);
        if (cs.display === 'none' || el.getAttribute('visibility') === 'hidden') return;

        const opacity = parseFloat(cs.opacity);
        const effOpacity = Number.isFinite(opacity) ? opacity : 1;
        if (effOpacity <= 0.01) return;

        const matrix = toRootMatrix(el);
        const groupKey = getGroupKey(el);

        // Skip D2's full-canvas background rect so user's board style shows through
        if (tag === 'rect') {
          const rw = parseFloat(el.getAttribute('width') || '0');
          const rh = parseFloat(el.getAttribute('height') || '0');
          if (cls.includes('fill-N7') && rw >= vb.w * 0.92 && rh >= vb.h * 0.92) return;
          if (rw >= vb.w * 0.96 && rh >= vb.h * 0.96 && domIdx < 3) return;
        }

        if (tag === 'text') {
          const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
          if (!txt) return;
          const fill = cs.fill || '#0f172a';
          if (isTransparent(fill)) return;
          const x = parseFloat(el.getAttribute('x') || '0');
          const y = parseFloat(el.getAttribute('y') || '0');
          const fontSize = parseFloat(cs.fontSize) || 14;
          const isBold = cls.includes('text-bold') || parseInt(cs.fontWeight, 10) >= 600 || cs.fontWeight === 'bold';
          const fontWeight = isBold ? '700' : (cs.fontWeight || '500');
          const fontStyle = cs.fontStyle && cs.fontStyle !== 'normal' ? cs.fontStyle : '';
          const rawFamily = cs.fontFamily || '';
          const fontFamily = (rawFamily && !/d2-\d+-font/i.test(rawFamily))
            ? rawFamily
            : '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
          const textAnchor = cs.textAnchor || el.getAttribute('text-anchor') || 'start';
          let bbox = { x: x - 40, y: y - fontSize, width: txt.length * fontSize * 0.6, height: fontSize * 1.25 };
          try {
            const b = el.getBBox();
            if (b && b.width > 0) bbox = { x: b.x, y: b.y, width: b.width, height: b.height };
          } catch (_) {}

          const pStart = new DOMPoint(bbox.x, bbox.y + bbox.height * 0.65).matrixTransform(matrix);
          const pEnd = new DOMPoint(bbox.x + bbox.width, bbox.y + bbox.height * 0.65).matrixTransform(matrix);
          primitives.push({
            kind: 'text',
            sig: `text|${groupKey}|${txt}`,
            text: txt,
            x,
            y,
            bbox,
            matrix,
            fill,
            opacity: effOpacity,
            font: `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`.trim(),
            textAnchor,
            weight: Math.max(25, txt.length * 4),
            samplePts: [pStart, pEnd]
          });
          return;
        }

        if (tag === 'image') {
          const href = el.getAttribute('href') || el.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '';
          if (!href) return;
          const x = parseFloat(el.getAttribute('x') || '0');
          const y = parseFloat(el.getAttribute('y') || '0');
          const w = parseFloat(el.getAttribute('width') || '0');
          const h = parseFloat(el.getAttribute('height') || '0');
          if (!(w > 0 && h > 0)) return;
          const pCenter = new DOMPoint(x + w / 2, y + h / 2).matrixTransform(matrix);
          const item = {
            kind: 'image',
            sig: `img|${groupKey}|${Math.round(w)}x${Math.round(h)}|${href.slice(0, 48)}`,
            x,
            y,
            w,
            h,
            matrix,
            opacity: effOpacity,
            img: null,
            weight: 30,
            samplePts: [pCenter]
          };
          primitives.push(item);
          const img = new Image();
          img.crossOrigin = 'anonymous';
          const loadP = new Promise((resolve) => {
            img.onload = () => { item.img = img; resolve(); };
            img.onerror = () => resolve();
          });
          img.src = href;
          imageLoads.push(loadP);
          return;
        }

        // Vector shape / path
        const path2d = buildElementPath(tag, el);
        if (!path2d) return;

        const fill = isTransparent(cs.fill) ? null : cs.fill;
        const stroke = isTransparent(cs.stroke) ? null : cs.stroke;
        if (!fill && !stroke) return;

        const lineWidth = Math.max(0.75, parseFloat(cs.strokeWidth) || 1.5);
        const fillOpacity = Number.isFinite(parseFloat(cs.fillOpacity)) ? parseFloat(cs.fillOpacity) : 1;
        const strokeOpacity = Number.isFinite(parseFloat(cs.strokeOpacity)) ? parseFloat(cs.strokeOpacity) : 1;

        let dashArr = null;
        if (cs.strokeDasharray && cs.strokeDasharray !== 'none') {
          const parsed = cs.strokeDasharray.split(/[\s,]+/).map(Number).filter(n => Number.isFinite(n) && n >= 0);
          if (parsed.length > 0 && parsed.some(n => n > 0)) dashArr = parsed;
        }

        const rawD = tag === 'path' ? (el.getAttribute('d') || '') : '';
        const moveCount = tag === 'path' ? (rawD.match(/[Mm]/g) || []).length : 1;

        // Compute transformed bounding box in root SVG space (used for sketch fill+stroke pairing)
        let rootBBox = null;
        try {
          const b = el.getBBox();
          if (b && (b.width > 0 || b.height > 0)) {
            const c1 = new DOMPoint(b.x, b.y).matrixTransform(matrix);
            const c2 = new DOMPoint(b.x + b.width, b.y + b.height).matrixTransform(matrix);
            const minX = Math.min(c1.x, c2.x);
            const maxX = Math.max(c1.x, c2.x);
            const minY = Math.min(c1.y, c2.y);
            const maxY = Math.max(c1.y, c2.y);
            rootBBox = { x: minX, y: minY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
          }
        } catch (_) {}

        // In D2 --sketch mode, every node & arrowhead emits a clean 1-move contour immediately followed
        // by a multi-move RoughJS double-stroke path at the exact same location. Pair them so the pen
        // traces the clean single contour once while the sketchy double-stroke texture fades in smoothly.
        const prevPrim = primitives.length > 0 ? primitives[primitives.length - 1] : null;
        if (
          tag === 'path' &&
          moveCount >= 2 &&
          prevPrim &&
          prevPrim.kind === 'shape' &&
          prevPrim.tag === 'path' &&
          prevPrim.moveCount === 1 &&
          !prevPrim.sketchOverlay &&
          prevPrim.groupKey === groupKey &&
          prevPrim.rootBBox &&
          rootBBox
        ) {
          const pb = prevPrim.rootBBox;
          const pm = prevPrim.matrix;
          const sameMat = Math.abs(matrix.a - pm.a) < 1e-3 && Math.abs(matrix.b - pm.b) < 1e-3 &&
                          Math.abs(matrix.c - pm.c) < 1e-3 && Math.abs(matrix.d - pm.d) < 1e-3 &&
                          Math.abs(matrix.e - pm.e) < 0.5 && Math.abs(matrix.f - pm.f) < 0.5;
          const distC = Math.hypot(rootBBox.cx - pb.cx, rootBBox.cy - pb.cy);
          const tolW = Math.max(18, Math.max(pb.w, rootBBox.w) * 0.35);
          const tolH = Math.max(18, Math.max(pb.h, rootBBox.h) * 0.35);
          if (sameMat &&
              distC <= Math.max(18, Math.min(pb.w, pb.h) * 0.35 + 14) &&
              Math.abs(rootBBox.w - pb.w) <= tolW &&
              Math.abs(rootBBox.h - pb.h) <= tolH) {
            prevPrim.sketchOverlay = {
              path2d,
              matrix,
              fill,
              stroke,
              lineWidth,
              dashArr,
              opacity: effOpacity,
              fillOpacity,
              strokeOpacity
            };
            return;
          }
        }

        // For standalone RoughJS multi-pass paths (e.g. double-stroked connectors with 2+ M subpaths),
        // deduplicate overlapping passes so the pen draws smoothly once from start to end without teleporting.
        let primaryPath2d = path2d;
        let primaryLen = 0;
        let sketchOverlay = null;
        const samplePts = [];

        if (tag === 'path' && moveCount >= 2) {
          const subStrs = rawD.split(/(?=M)/).map(s => s.trim()).filter(s => s.startsWith('M'));
          if (subStrs.length >= 2) {
            const svgNS = 'http://www.w3.org/2000/svg';
            const tmpPath = document.createElementNS(svgNS, 'path');
            innerSvg.appendChild(tmpPath);
            try {
              const kept = [];
              const keptMeta = [];
              for (const sub of subStrs) {
                tmpPath.setAttribute('d', sub);
                const subLen = tmpPath.getTotalLength();
                if (!Number.isFinite(subLen) || subLen < 0.5) continue;
                const p0 = tmpPath.getPointAtLength(0);
                const pm = tmpPath.getPointAtLength(subLen * 0.5);
                const p1 = tmpPath.getPointAtLength(subLen);

                const isDup = keptMeta.some((km) => {
                  const tol = Math.max(14, Math.min(subLen, km.len) * 0.28);
                  const sameDir = Math.hypot(p0.x - km.p0.x, p0.y - km.p0.y) <= tol &&
                                  Math.hypot(p1.x - km.p1.x, p1.y - km.p1.y) <= tol;
                  const revDir  = Math.hypot(p0.x - km.p1.x, p0.y - km.p1.y) <= tol &&
                                  Math.hypot(p1.x - km.p0.x, p1.y - km.p0.y) <= tol;
                  const midNear = Math.hypot(pm.x - km.pm.x, pm.y - km.pm.y) <= tol;
                  return (sameDir || revDir) && midNear;
                });

                if (!isDup) {
                  kept.push(sub);
                  keptMeta.push({ len: subLen, p0, pm, p1 });
                }
              }

              if (kept.length > 0 && kept.length < subStrs.length) {
                const primaryD = kept.join(' ');
                primaryPath2d = new Path2D(primaryD);
                tmpPath.setAttribute('d', primaryD);
                primaryLen = tmpPath.getTotalLength();
                if (Number.isFinite(primaryLen) && primaryLen > 0) {
                  const samples = Math.min(80, Math.max(16, Math.ceil(primaryLen / 10)));
                  for (let s = 0; s <= samples; s++) {
                    const pt = tmpPath.getPointAtLength((primaryLen * s) / samples);
                    samplePts.push(new DOMPoint(pt.x, pt.y).matrixTransform(matrix));
                  }
                }
                sketchOverlay = {
                  path2d,
                  matrix,
                  fill: null,
                  stroke,
                  lineWidth,
                  dashArr,
                  opacity: effOpacity,
                  fillOpacity,
                  strokeOpacity,
                  skipAtFull: true
                };
              }
            } catch (_) {
            } finally {
              tmpPath.remove();
            }
          }
        }

        let totalLen = primaryLen;
        if (samplePts.length === 0) {
          try {
            if (typeof el.getTotalLength === 'function') {
              totalLen = el.getTotalLength();
              if (Number.isFinite(totalLen) && totalLen > 0) {
                const samples = Math.min(80, Math.max(16, Math.ceil(totalLen / 10)));
                for (let s = 0; s <= samples; s++) {
                  const pt = el.getPointAtLength((totalLen * s) / samples);
                  samplePts.push(new DOMPoint(pt.x, pt.y).matrixTransform(matrix));
                }
              }
            }
          } catch (_) {}
        }

        if (samplePts.length === 0) {
          try {
            const b = el.getBBox();
            totalLen = Math.max(10, (b.width + b.height) * 2);
            samplePts.push(
              new DOMPoint(b.x, b.y).matrixTransform(matrix),
              new DOMPoint(b.x + b.width, b.y + b.height).matrixTransform(matrix)
            );
          } catch (_) {
            totalLen = 60;
          }
        }

        const isTiny = !!(rootBBox && rootBBox.w < 24 && rootBBox.h < 24);
        const markerEndAttr = el.getAttribute('marker-end') || (cs.markerEnd && cs.markerEnd !== 'none' ? cs.markerEnd : '');
        const markerStartAttr = el.getAttribute('marker-start') || (cs.markerStart && cs.markerStart !== 'none' ? cs.markerStart : '');
        const arrowEnd = !!markerEndAttr && markerEndAttr !== 'none';
        const arrowStart = !!markerStartAttr && markerStartAttr !== 'none';

        const shapeAttrSig = tag === 'path'
          ? rawD.slice(0, 64)
          : `${Math.round(totalLen)}`;

        primitives.push({
          kind: 'shape',
          tag,
          groupKey,
          moveCount,
          rootBBox,
          isTiny,
          sig: `shape|${groupKey}|${tag}|${shapeAttrSig}`,
          path2d,
          primaryPath2d,
          sketchOverlay,
          matrix,
          fill,
          stroke,
          lineWidth,
          dashArr,
          arrowEnd,
          arrowStart,
          opacity: effOpacity,
          fillOpacity,
          strokeOpacity,
          totalLen: Math.max(1, totalLen),
          weight: isTiny ? 8 : Math.min(320, Math.max(18, totalLen * 0.45)),
          samplePts
        });
      });

      if (imageLoads.length > 0) {
        await Promise.all(imageLoads);
      }
      return { vb, primitives };
    } finally {
      host.remove();
    }
  }

  function markIncrementalPrimitives(compiledScenes) {
    let prevSigs = new Set();
    compiledScenes.forEach((scene, idx) => {
      const counts = new Map();
      const currentSigs = new Set();
      let newCount = 0;

      scene.primitives.forEach((prim) => {
        const c = (counts.get(prim.sig) || 0) + 1;
        counts.set(prim.sig, c);
        const uniqSig = `${prim.sig}#${c}`;
        currentSigs.add(uniqSig);
        prim.isNew = (idx === 0) ? true : !prevSigs.has(uniqSig);
        if (prim.isNew) newCount++;
      });

      // Fallback if D2 reflowed every path coordinate on a step: still animate freshly added items
      if (idx > 0 && newCount === 0 && scene.primitives.length > 0) {
        scene.primitives.forEach(p => { p.isNew = true; });
      }
      prevSigs = currentSigs;
    });
  }

  // ---- Canvas Drawing Primitives ----
  function drawBoardBackground(ctx, W, H, style) {
    ctx.save();
    ctx.fillStyle = style.bg;
    ctx.fillRect(0, 0, W, H);

    if (style.grid === 'dots') {
      ctx.fillStyle = style.dotColor || '#cbd5e1';
      const step = 28;
      for (let y = step; y < H; y += step) {
        for (let x = step; x < W; x += step) {
          ctx.fillRect(x, y, 1.5, 1.5);
        }
      }
    } else if (style.grid === 'lines') {
      ctx.strokeStyle = style.lineColor || 'rgba(51, 65, 85, 0.32)';
      ctx.lineWidth = 1;
      const step = 36;
      ctx.beginPath();
      for (let x = step; x < W; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
      }
      for (let y = step; y < H; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
      }
      ctx.stroke();
    }

    // Subtle frame border
    ctx.strokeStyle = style.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);
    ctx.restore();
  }

  function computeViewportTransform(vb, W, H, hasCaptions) {
    const padX = 48;
    const padTop = 44;
    const padBottom = hasCaptions ? 92 : 44;
    const availW = Math.max(100, W - padX * 2);
    const availH = Math.max(100, H - padTop - padBottom);
    const scale = Math.min(availW / vb.w, availH / vb.h);
    const offsetX = padX + (availW - vb.w * scale) / 2 - vb.x * scale;
    const offsetY = padTop + (availH - vb.h * scale) / 2 - vb.y * scale;
    return { scale, offsetX, offsetY };
  }

  function samplePointAt(pts, t) {
    if (!pts || pts.length === 0) return null;
    if (pts.length === 1) return pts[0];
    const clamped = Math.max(0, Math.min(1, t));
    const idxF = clamped * (pts.length - 1);
    const i0 = Math.floor(idxF);
    const i1 = Math.min(pts.length - 1, i0 + 1);
    const frac = idxF - i0;
    return {
      x: pts[i0].x + (pts[i1].x - pts[i0].x) * frac,
      y: pts[i0].y + (pts[i1].y - pts[i0].y) * frac
    };
  }

  function drawPrimitive(ctx, prim, progress, vp) {
    if (progress <= 0) return null;
    const m = prim.matrix;
    ctx.save();
    ctx.translate(vp.offsetX, vp.offsetY);
    ctx.scale(vp.scale, vp.scale);
    ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);

    let tipSvgPt = null;

    if (prim.kind === 'shape') {
      const ov = prim.sketchOverlay;
      if (progress >= 1) {
        if (prim.fill) {
          ctx.globalAlpha = prim.opacity * prim.fillOpacity;
          ctx.fillStyle = prim.fill;
          ctx.fill(prim.path2d);
        }
        if (prim.stroke) {
          ctx.globalAlpha = prim.opacity * prim.strokeOpacity;
          ctx.strokeStyle = prim.stroke;
          ctx.lineWidth = prim.lineWidth;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          if (prim.dashArr) ctx.setLineDash(prim.dashArr);
          ctx.stroke(prim.path2d);
        }
        if (ov && !ov.skipAtFull) {
          if (!prim.fill && ov.fill) {
            ctx.globalAlpha = ov.opacity * ov.fillOpacity;
            ctx.fillStyle = ov.fill;
            ctx.fill(ov.path2d);
          }
          if (ov.stroke) {
            ctx.globalAlpha = ov.opacity * ov.strokeOpacity;
            ctx.strokeStyle = ov.stroke;
            ctx.lineWidth = ov.lineWidth;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.setLineDash(ov.dashArr || []);
            ctx.stroke(ov.path2d);
          }
        }
      } else {
        const strokeP = Math.min(1, progress / 0.84);
        const fillP = progress > 0.72 ? Math.min(1, (progress - 0.72) / 0.28) : 0;

        if (prim.fill && fillP > 0) {
          ctx.globalAlpha = prim.opacity * prim.fillOpacity * fillP;
          ctx.fillStyle = prim.fill;
          ctx.fill(prim.path2d);
        }
        const drawStrokeColor = prim.stroke || (ov && ov.stroke) || prim.fill;
        if (drawStrokeColor) {
          ctx.globalAlpha = prim.opacity * (prim.stroke ? prim.strokeOpacity : 0.85);
          ctx.strokeStyle = drawStrokeColor;
          ctx.lineWidth = prim.stroke ? prim.lineWidth : ((ov && ov.lineWidth) || 1.5);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          const drawn = Math.max(0.5, prim.totalLen * strokeP);
          ctx.setLineDash([drawn, prim.totalLen + 10]);
          ctx.stroke(prim.primaryPath2d || prim.path2d);
        }
        if (ov && fillP > 0 && ov.stroke) {
          ctx.globalAlpha = ov.opacity * ov.strokeOpacity * fillP;
          ctx.strokeStyle = ov.stroke;
          ctx.lineWidth = ov.lineWidth;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.setLineDash(ov.dashArr || []);
          ctx.stroke(ov.path2d);
        }
        tipSvgPt = prim.isTiny && prim.rootBBox
          ? { x: prim.rootBBox.cx, y: prim.rootBBox.cy }
          : samplePointAt(prim.samplePts, strokeP);
      }
    } else if (prim.kind === 'text') {
      ctx.font = prim.font;
      ctx.fillStyle = prim.fill;
      ctx.textAlign = prim.textAnchor === 'middle' ? 'center' : (prim.textAnchor === 'end' ? 'right' : 'left');
      ctx.textBaseline = 'alphabetic';

      if (progress >= 1) {
        ctx.globalAlpha = prim.opacity;
        ctx.fillText(prim.text, prim.x, prim.y);
      } else {
        ctx.globalAlpha = prim.opacity;
        ctx.beginPath();
        ctx.rect(
          prim.bbox.x - 6,
          prim.bbox.y - 6,
          (prim.bbox.width + 12) * progress,
          prim.bbox.height + 14
        );
        ctx.clip();
        ctx.fillText(prim.text, prim.x, prim.y);
        tipSvgPt = samplePointAt(prim.samplePts, progress);
      }
    } else if (prim.kind === 'image' && prim.img) {
      const alpha = prim.opacity * Math.min(1, progress);
      ctx.globalAlpha = alpha;
      const scalePop = progress < 1 ? (0.85 + 0.15 * progress) : 1;
      const cx = prim.x + prim.w / 2;
      const cy = prim.y + prim.h / 2;
      ctx.translate(cx, cy);
      ctx.scale(scalePop, scalePop);
      ctx.drawImage(prim.img, -prim.w / 2, -prim.h / 2, prim.w, prim.h);
      if (progress < 1) {
        tipSvgPt = samplePointAt(prim.samplePts, progress);
      }
    }

    ctx.restore();

    // Draw SVG marker arrowheads in root viewport coordinates
    if (prim.kind === 'shape' && prim.samplePts && prim.samplePts.length >= 2) {
      const drawArrow = (pFrom, pTo, color) => {
        const dx = pTo.x - pFrom.x;
        const dy = pTo.y - pFrom.y;
        const ang = Math.atan2(dy, dx);
        const headLen = Math.min(20, Math.max(9, (prim.lineWidth || 2) * 4.5 * Math.min(1.6, vp.scale)));
        const tx = vp.offsetX + pTo.x * vp.scale;
        const ty = vp.offsetY + pTo.y * vp.scale;
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(ang);
        ctx.globalAlpha = prim.opacity * prim.strokeOpacity;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(-headLen, -headLen * 0.52);
        ctx.lineTo(-headLen * 0.78, 0);
        ctx.lineTo(-headLen, headLen * 0.52);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      const arrowColor = prim.stroke || prim.fill || '#94a3b8';
      if (prim.arrowStart && progress > 0.08) {
        drawArrow(prim.samplePts[1], prim.samplePts[0], arrowColor);
      }
      if (prim.arrowEnd && progress >= 0.92) {
        const pts = prim.samplePts;
        drawArrow(pts[pts.length - 2], pts[pts.length - 1], arrowColor);
      }
    }

    if (!tipSvgPt) return null;
    return {
      x: vp.offsetX + tipSvgPt.x * vp.scale,
      y: vp.offsetY + tipSvgPt.y * vp.scale,
      color: prim.stroke || prim.fill || null
    };
  }

  function drawMarkerPen(ctx, tip, style) {
    if (!tip) return;
    const lift = Math.max(0, tip.lift || 0);
    ctx.save();
    ctx.translate(tip.x, tip.y);

    // Subtle soft shadow on board surface (widens slightly when pen lifts between shapes)
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.max(0.07, 0.16 - lift * 0.006).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(16 + lift * 0.6, 12 + lift * 0.4, 18 + lift * 0.5, 5 + lift * 0.2, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Apply subtle lift offset when gliding between shapes
    if (lift > 0.1) {
      ctx.translate(lift * 0.45, -lift);
    }

    // Rotate marker angled at ~42 degrees like a right-hand whiteboard pen
    ctx.rotate(-0.78);

    // Marker nib
    ctx.fillStyle = tip.color || style.penTip;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(12, -4.5);
    ctx.lineTo(12, 4.5);
    ctx.closePath();
    ctx.fill();

    // Tapered collar
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(12, -5.5);
    ctx.lineTo(24, -7.5);
    ctx.lineTo(24, 7.5);
    ctx.lineTo(12, 5.5);
    ctx.closePath();
    ctx.fill();

    // Accent ring
    ctx.fillStyle = style.penAccent;
    ctx.fillRect(24, -7.5, 9, 15);

    // Marker barrel
    ctx.fillStyle = style.penBody;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(33, -7.5, 76, 15, [0, 6, 6, 0]) : ctx.rect(33, -7.5, 76, 15);
    ctx.fill();

    // Specular highlight along barrel
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(36, -5, 68, 3.5);

    ctx.restore();
  }

  function drawOverlayHud(ctx, W, H, stepIdx, totalSteps, captionText, showCaptions, style) {
    // Top-right subtle scene indicator
    if (totalSteps > 1) {
      const label = `Scene ${stepIdx + 1} / ${totalSteps}`;
      ctx.save();
      ctx.font = '600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      const tw = ctx.measureText(label).width;
      const bw = tw + 20;
      const bx = W - bw - 18;
      const by = 14;
      ctx.fillStyle = style.badgeBg;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(bx, by, bw, 26, 13) : ctx.rect(bx, by, bw, 26);
      ctx.fill();
      ctx.fillStyle = style.badgeFg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + bw / 2, by + 13.5);
      ctx.restore();
    }

    if (!showCaptions || !captionText) return;

    ctx.save();
    ctx.font = '500 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    const maxTextW = W - 140;
    const words = captionText.split(/\s+/);
    const lines = [];
    let cur = '';
    words.forEach((word) => {
      const test = cur ? `${cur} ${word}` : word;
      if (ctx.measureText(test).width > maxTextW && cur) {
        lines.push(cur);
        cur = word;
      } else {
        cur = test;
      }
    });
    if (cur) lines.push(cur);
    const visibleLines = lines.slice(0, 2);

    const lineH = 26;
    const maxW = Math.max(...visibleLines.map(l => ctx.measureText(l).width));
    const padX = 24;
    const padY = 11;
    const boxW = Math.min(W - 60, maxW + padX * 2);
    const boxH = visibleLines.length * lineH + padY * 2;
    const boxX = (W - boxW) / 2;
    const boxY = H - boxH - 18;

    ctx.fillStyle = style.captionBg;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(boxX, boxY, boxW, boxH, 10) : ctx.rect(boxX, boxY, boxW, boxH);
    ctx.fill();

    ctx.fillStyle = style.captionFg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    visibleLines.forEach((ln, i) => {
      ctx.fillText(ln, W / 2, boxY + padY + lineH * (i + 0.5));
    });
    ctx.restore();
  }

  function renderSceneFrame(ctx, W, H, scene, stepIdx, totalSteps, drawFrac, opts, penState = null) {
    const style = BOARD_STYLES[opts.boardStyle] || BOARD_STYLES.whiteboard;
    drawBoardBackground(ctx, W, H, style);
    if (!scene || !scene.primitives) return;

    const showCaptions = opts.showCaptions && !!(scene.narration && scene.narration.trim());
    const vp = computeViewportTransform(scene.vb, W, H, showCaptions);

    const newPrims = scene.primitives.filter(p => p.isNew);
    const totalWeight = newPrims.reduce((acc, p) => acc + (p.weight || 20), 0) || 1;
    const clampedDraw = Math.max(0, Math.min(1, drawFrac));

    let activeTip = null;
    let accum = 0;

    scene.primitives.forEach((prim) => {
      if (!prim.isNew) {
        drawPrimitive(ctx, prim, 1, vp);
        return;
      }
      if (clampedDraw >= 1) {
        drawPrimitive(ctx, prim, 1, vp);
        return;
      }
      const w = prim.weight || 20;
      const startF = accum / totalWeight;
      const endF = (accum + w) / totalWeight;
      accum += w;

      if (clampedDraw <= startF) return;
      if (clampedDraw >= endF) {
        drawPrimitive(ctx, prim, 1, vp);
      } else {
        const localP = (clampedDraw - startF) / Math.max(0.0001, endF - startF);
        const tip = drawPrimitive(ctx, prim, localP, vp);
        if (tip) activeTip = tip;
      }
    });

    if (opts.showPen && activeTip && clampedDraw < 1) {
      let drawTip = activeTip;
      if (penState) {
        if (!penState.ready) {
          penState.x = activeTip.x;
          penState.y = activeTip.y;
          penState.lift = 0;
          penState.ready = true;
        } else {
          const dx = activeTip.x - penState.x;
          const dy = activeTip.y - penState.y;
          const dist = Math.hypot(dx, dy);
          const alpha = dist > 55 ? 0.24 : 0.42;
          penState.x += dx * alpha;
          penState.y += dy * alpha;
          const targetLift = dist > 26 ? Math.min(12, (dist - 26) * 0.14) : 0;
          penState.lift += (targetLift - penState.lift) * 0.3;
        }
        drawTip = { x: penState.x, y: penState.y, color: activeTip.color, lift: penState.lift };
      }
      drawMarkerPen(ctx, drawTip, style);
    }
    drawOverlayHud(ctx, W, H, stepIdx, totalSteps, scene.narration, showCaptions, style);
  }

  // ---- Main Studio Controller ----
  document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('whiteboard-animator-modal');
    if (!modal) return;

    const triggerBtn = document.getElementById('record-whiteboard-btn');
    const closeBtn = document.getElementById('wb-close-btn');
    const titleInput = document.getElementById('wb-title-input');
    const templateSelect = document.getElementById('wb-template-select');
    const compileBtn = document.getElementById('wb-compile-btn');
    const recordSaveBtn = document.getElementById('wb-record-save-btn');
    const recordSaveLabel = document.getElementById('wb-record-save-label');

    const tabScript = document.getElementById('wb-tab-script');
    const tabScenes = document.getElementById('wb-tab-scenes');
    const panelScript = document.getElementById('wb-panel-script');
    const panelScenes = document.getElementById('wb-panel-scenes');
    const scenesBadge = document.getElementById('wb-scenes-badge');
    const scenesList = document.getElementById('wb-scenes-list');
    const addSceneBtn = document.getElementById('wb-add-scene-btn');
    const wrapToggle = document.getElementById('wb-wrap-toggle');
    const vimToggle = document.getElementById('wb-vim-toggle');
    const fontFamilySel = document.getElementById('wb-font-family');
    const fontDecBtn = document.getElementById('wb-font-dec');
    const fontIncBtn = document.getElementById('wb-font-inc');
    const fontSizeLabel = document.getElementById('wb-font-size-label');
    const vimModeEl = document.getElementById('wb-vim-mode');
    const d2Textarea = document.getElementById('wb-d2-textarea');

    const boardStyleSel = document.getElementById('wb-board-style');
    const voiceSel = document.getElementById('wb-voice-select');
    const rateSel = document.getElementById('wb-rate-select');
    const layoutSel = document.getElementById('wb-layout-select');
    const sketchToggle = document.getElementById('wb-sketch-toggle');
    const penToggle = document.getElementById('wb-pen-toggle');
    const captionsToggle = document.getElementById('wb-captions-toggle');
    const settingsBtn = document.getElementById('wb-settings-btn');
    const settingsMenu = document.getElementById('wb-settings-menu');
    const settingsWrapper = document.getElementById('wb-settings-wrapper');

    const canvas = document.getElementById('wb-stage-canvas');
    const ctx = canvas ? canvas.getContext('2d') : null;
    const errorBanner = document.getElementById('wb-error-banner');
    const playBtn = document.getElementById('wb-play-btn');
    const stopBtn = document.getElementById('wb-stop-btn');
    const scenePills = document.getElementById('wb-scene-pills');
    const statusText = document.getElementById('wb-status-text');
    const downloadWebmBtn = document.getElementById('wb-download-webm-btn');

    let cm = null;
    let compiledScenes = [];
    let activeSceneIdx = -1;
    let isDirty = false;
    let autoCompileTimer = null;
    let compileFlashTimer = null;
    let isPlaying = false;
    let isRecording = false;
    let stopFlag = false;
    let activeAudioCtx = null;
    let activeRecorder = null;
    let activeRafId = null;
    let lastWebmUrl = null;
    let editingVideoId = null;
    const COMPILE_BTN_DEFAULT_HTML = '<i class="fas fa-sync-alt"></i> Compile';

    const scheduleAutoCompile = () => {
      isDirty = true;
      if (autoCompileTimer) clearTimeout(autoCompileTimer);
      autoCompileTimer = setTimeout(() => {
        autoCompileTimer = null;
        if (modal.style.display === 'block' && !isPlaying && !isRecording) {
          compileScenes({ silentFlash: true });
        }
      }, 650);
    };

    const getCode = () => (cm ? cm.getValue() : (d2Textarea ? d2Textarea.value : ''));
    const setCode = (val) => {
      if (cm) cm.setValue(val || '');
      else if (d2Textarea) d2Textarea.value = val || '';
    };

    const setStatus = (msg, isError) => {
      if (statusText) {
        statusText.textContent = msg;
        statusText.style.color = isError ? '#f87171' : '#cbd5e1';
      }
    };

    const showError = (msg) => {
      if (!errorBanner) return;
      if (msg) {
        errorBanner.textContent = msg;
        errorBanner.style.display = 'block';
      } else {
        errorBanner.style.display = 'none';
        errorBanner.textContent = '';
      }
    };

    const getStageOpts = () => ({
      boardStyle: boardStyleSel ? boardStyleSel.value : 'slate',
      voice: voiceSel ? voiceSel.value : 'en-US-AndrewNeural',
      rate: rateSel ? rateSel.value : '+0%',
      layout: layoutSel ? layoutSel.value : 'tala',
      sketch: sketchToggle ? sketchToggle.checked : true,
      showPen: penToggle ? penToggle.checked : true,
      showCaptions: captionsToggle ? captionsToggle.checked : true
    });

    const EDITOR_FONTS = {
      courier: "'Courier New', Courier, monospace",
      mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
      consolas: "Consolas, 'Liberation Mono', Menlo, Courier, monospace",
      fira: "'Fira Code', 'JetBrains Mono', Consolas, monospace"
    };

    const readSharedEditorPrefs = () => {
      let fontSize = 13;
      let fontKey = 'courier';
      let lineWrap = false;
      let vimMode = false;
      try {
        const s = parseInt(localStorage.getItem('ctlabs_graphviz_font_size'), 10);
        if (!isNaN(s) && s >= 10 && s <= 26) fontSize = s;
        const f = localStorage.getItem('ctlabs_graphviz_font_family');
        if (f && EDITOR_FONTS[f]) fontKey = f;
        const w = localStorage.getItem('ctlabs_graphviz_line_wrap');
        if (w !== null) lineWrap = (w === 'true');
        const v = localStorage.getItem('ctlabs_graphviz_vim_mode');
        vimMode = (v !== null) ? (v === 'true') : (localStorage.getItem('ctlabs_md_vim_mode') === 'true');
      } catch (_) {}
      return { fontSize, fontKey, lineWrap, vimMode };
    };

    const applyEditorPrefs = () => {
      const prefs = readSharedEditorPrefs();
      const fontStack = EDITOR_FONTS[prefs.fontKey] || EDITOR_FONTS.courier;
      if (wrapToggle) wrapToggle.checked = prefs.lineWrap;
      if (vimToggle) vimToggle.checked = prefs.vimMode;
      if (fontFamilySel) fontFamilySel.value = prefs.fontKey;
      if (fontSizeLabel) fontSizeLabel.textContent = `${prefs.fontSize}px`;
      if (cm) {
        cm.setOption('lineWrapping', prefs.lineWrap);
        cm.setOption('keyMap', prefs.vimMode ? 'vim' : 'default');
        const wrapper = cm.getWrapperElement();
        if (wrapper) {
          wrapper.style.fontSize = `${prefs.fontSize}px`;
          wrapper.style.fontFamily = fontStack;
          wrapper.querySelectorAll('.CodeMirror-line, .CodeMirror-linenumber, .CodeMirror-lines').forEach((el) => {
            el.style.fontFamily = fontStack;
          });
        }
        cm.refresh();
      }
      if (!prefs.vimMode && vimModeEl) vimModeEl.textContent = '';
    };

    const initEditor = () => {
      if (cm) {
        applyEditorPrefs();
        return;
      }
      if (!d2Textarea || typeof CodeMirror === 'undefined') return;
      const prefs = readSharedEditorPrefs();

      cm = CodeMirror.fromTextArea(d2Textarea, {
        mode: (CodeMirror.modes && CodeMirror.modes.dot) ? 'dot' : 'text/plain',
        theme: 'material-ocean',
        lineNumbers: true,
        lineWrapping: prefs.lineWrap,
        tabSize: 2,
        indentWithTabs: false,
        viewportMargin: 10,
        gutters: ['CodeMirror-linenumbers', 'CodeMirror-foldgutter'],
        foldGutter: true,
        foldOptions: { scanUp: true },
        keyMap: prefs.vimMode ? 'vim' : 'default',
        extraKeys: {
          'Ctrl-Enter': () => compileScenes(),
          'Cmd-Enter': () => compileScenes(),
          'Ctrl-Q': (ed) => ed.foldCode(ed.getCursor(), { scanUp: true }),
          'Cmd-Q': (ed) => ed.foldCode(ed.getCursor(), { scanUp: true })
        }
      });
      cm.setSize('100%', '100%');
      cm.on('vim-mode-change', (e) => {
        if (vimModeEl) vimModeEl.textContent = e && e.mode ? `-- ${e.mode.toUpperCase()} --` : '';
      });
      cm.on('change', (_inst, changeObj) => {
        if (changeObj && changeObj.origin !== 'setValue') {
          scheduleAutoCompile();
        }
      });
      if (typeof CodeMirror.Vim !== 'undefined' && typeof CodeMirror.Vim.unmap === 'function') {
        try { CodeMirror.Vim.unmap('<C-c>', 'insert'); } catch (_) {}
      }
      applyEditorPrefs();
    };

    const switchTab = (tab) => {
      const isScript = tab === 'script';
      if (panelScript) panelScript.style.display = isScript ? 'flex' : 'none';
      if (panelScenes) panelScenes.style.display = isScript ? 'none' : 'flex';
      if (tabScript) {
        tabScript.style.background = isScript ? '#0284c7' : 'transparent';
        tabScript.style.color = isScript ? '#ffffff' : '#cbd5e1';
      }
      if (tabScenes) {
        tabScenes.style.background = !isScript ? '#0284c7' : 'transparent';
        tabScenes.style.color = !isScript ? '#ffffff' : '#cbd5e1';
      }
      if (isScript && cm) setTimeout(() => cm.refresh(), 20);
      if (!isScript) renderScenesCards();
    };

    // Keep `# @scene <key> | <text>` (and legacy `# @step <key> | <text>`) comments synced with per-scene narration cards
    const updateSceneNarrationInCode = (sceneKey, isRoot, newText) => {
      const clean = (newText || '').replace(/[\r\n]+/g, ' ').trim();
      const lines = getCode().split('\n');
      const escapedKey = sceneKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`^(\\s*)#\\s*@(?:scene|step)\\s+${escapedKey}\\s*[|:]\\s*.*$`, 'i');
      let replaced = false;
      for (let i = 0; i < lines.length; i++) {
        if (re.test(lines[i])) {
          const indent = lines[i].match(/^(\s*)/)[1];
          lines[i] = clean ? `${indent}# @scene ${sceneKey} | ${clean}` : '';
          replaced = true;
          break;
        }
      }
      if (!replaced && clean) {
        if (isRoot) {
          lines.unshift(`# @scene ${sceneKey} | ${clean}`);
        } else {
          const blockRe = new RegExp(`^(\\s*)(?:["']?${escapedKey}["']?)\\s*:\\s*\\{`);
          let inserted = false;
          for (let i = 0; i < lines.length; i++) {
            const m = lines[i].match(blockRe);
            if (m) {
              lines.splice(i, 0, `${m[1]}# @scene ${sceneKey} | ${clean}`);
              inserted = true;
              break;
            }
          }
          if (!inserted) lines.unshift(`# @scene ${sceneKey} | ${clean}`);
        }
      }
      setCode(lines.join('\n'));
    };

    const renderScenePills = (activeIdx = -1) => {
      activeSceneIdx = activeIdx;
      if (!scenePills) return;
      scenePills.innerHTML = '';
      compiledScenes.forEach((sc, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const isActive = idx === activeIdx;
        const isNumericKey = /^\d+$/.test(String(sc.key || ''));
        btn.textContent = (!sc.isRoot && sc.key && !isNumericKey)
          ? `Scene ${idx + 1}: ${sc.key}`
          : `Scene ${idx + 1}`;
        btn.style.cssText = `height: 24px; padding: 0 9px; border-radius: 999px; font-size: 0.74em; font-weight: 600; cursor: pointer; border: 1px solid ${isActive ? '#38bdf8' : '#475569'}; background: ${isActive ? '#0284c7' : '#0f172a'}; color: ${isActive ? '#ffffff' : '#cbd5e1'};`;
        btn.addEventListener('click', () => {
          stopPlayback();
          if (ctx) {
            renderSceneFrame(ctx, canvas.width, canvas.height, sc, idx, compiledScenes.length, 1, getStageOpts());
            renderScenePills(idx);
          }
        });
        scenePills.appendChild(btn);
      });
    };

    const fetchTtsAudioBytes = async (text, voice, rate) => {
      const resp = await fetch('/recordings/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice, rate })
      });
      if (!resp.ok) {
        let msg = `TTS HTTP ${resp.status}`;
        try {
          const j = await resp.json();
          if (j && j.error) msg = j.error;
        } catch (_) {}
        throw new Error(msg);
      }
      return await resp.arrayBuffer();
    };

    const renderScenesCards = () => {
      if (!scenesList) return;
      scenesList.innerHTML = '';
      if (compiledScenes.length === 0) {
        scenesList.innerHTML = '<div style="padding: 16px; color: #94a3b8; text-align: center; font-size: 0.85em;">Click <strong>Compile</strong> to extract whiteboard scenes from your D2 script.</div>';
        return;
      }

      compiledScenes.forEach((sc, idx) => {
        const card = document.createElement('div');
        card.style.cssText = 'background: #1e293b; border: 1px solid #334155; border-radius: 6px; padding: 10px; display: flex; flex-direction: column; gap: 6px;';
        const newCount = sc.primitives.filter(p => p.isNew).length;

        const hdr = document.createElement('div');
        hdr.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 8px;';
        const sceneNum = idx + 1;
        const subtitle = sc.isRoot
          ? '<span style="color: #94a3b8; font-weight: 400;">(Base Board)</span>'
          : (String(sc.key) !== String(sceneNum)
            ? `<span style="color: #94a3b8; font-weight: 400;">(${sc.key})</span>`
            : '');
        hdr.innerHTML = `<div style="font-weight: 700; font-size: 0.82em; color: #38bdf8;">Scene ${sceneNum} ${subtitle} <span style="color: #64748b; font-weight: 400;">&middot; ${newCount} drawn</span></div>`;

        const btnRow = document.createElement('div');
        btnRow.style.cssText = 'display: flex; gap: 6px;';

        const previewSceneBtn = document.createElement('button');
        previewSceneBtn.type = 'button';
        previewSceneBtn.innerHTML = '<i class="fas fa-eye"></i>';
        previewSceneBtn.title = 'Jump canvas to this scene';
        previewSceneBtn.style.cssText = 'padding: 2px 7px; border-radius: 4px; border: 1px solid #475569; background: #0f172a; color: #cbd5e1; font-size: 0.76em; cursor: pointer;';
        previewSceneBtn.addEventListener('click', () => {
          stopPlayback();
          if (ctx) {
            renderSceneFrame(ctx, canvas.width, canvas.height, sc, idx, compiledScenes.length, 1, getStageOpts());
            renderScenePills(idx);
          }
        });

        const testTtsBtn = document.createElement('button');
        testTtsBtn.type = 'button';
        testTtsBtn.innerHTML = '<i class="fas fa-volume-up"></i> Test Voice';
        testTtsBtn.style.cssText = 'padding: 2px 8px; border-radius: 4px; border: 1px solid #0284c7; background: rgba(2, 132, 199, 0.2); color: #38bdf8; font-size: 0.74em; font-weight: 600; cursor: pointer;';
        testTtsBtn.addEventListener('click', async () => {
          const text = (sc.narration || '').trim();
          if (!text) return;
          const opts = getStageOpts();
          if (opts.voice === 'none') {
            setStatus('Voice is set to Silent', true);
            return;
          }
          testTtsBtn.disabled = true;
          try {
            setStatus(`Synthesizing Scene ${idx + 1} voice...`);
            const ab = await fetchTtsAudioBytes(text, opts.voice, opts.rate);
            const blobUrl = URL.createObjectURL(new Blob([ab]));
            const audio = new Audio(blobUrl);
            audio.onended = () => URL.revokeObjectURL(blobUrl);
            await audio.play();
            setStatus(`Playing Scene ${idx + 1} voice`);
          } catch (err) {
            setStatus(`TTS error: ${err.message}`, true);
          } finally {
            testTtsBtn.disabled = false;
          }
        });

        btnRow.appendChild(previewSceneBtn);
        btnRow.appendChild(testTtsBtn);
        hdr.appendChild(btnRow);

        const ta = document.createElement('textarea');
        ta.rows = 2;
        ta.placeholder = 'Spoken narration for this scene (leave blank for silent scene)...';
        ta.value = sc.narration || '';
        ta.style.cssText = 'width: 100%; box-sizing: border-box; background: #0f172a; border: 1px solid #475569; border-radius: 4px; color: #f8fafc; padding: 6px 8px; font-size: 0.8em; resize: vertical; outline: none;';
        ta.addEventListener('input', () => {
          sc.narration = ta.value;
          updateSceneNarrationInCode(sc.key, sc.isRoot, ta.value);
        });

        card.appendChild(hdr);
        card.appendChild(ta);
        scenesList.appendChild(card);
      });
    };

    const compileScenes = async ({ silentFlash = false } = {}) => {
      if (autoCompileTimer) {
        clearTimeout(autoCompileTimer);
        autoCompileTimer = null;
      }
      if (compileFlashTimer) {
        clearTimeout(compileFlashTimer);
        compileFlashTimer = null;
      }
      stopPlayback();
      showError('');
      const src = getCode();
      if (!src.trim()) {
        showError('Enter a D2 diagram script to compile.');
        return false;
      }

      const opts = getStageOpts();
      const style = BOARD_STYLES[opts.boardStyle] || BOARD_STYLES.slate;
      setStatus('Compiling D2 scenes...');
      if (compileBtn) {
        compileBtn.disabled = true;
        compileBtn.style.background = '#0369a1';
        compileBtn.style.borderColor = '#0284c7';
        compileBtn.innerHTML = '<i class="fas fa-sync-alt fa-spin"></i> Compiling...';
      }

      try {
        const resp = await fetch('/recordings/whiteboard/compile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: src,
            layout: opts.layout,
            theme: style.d2Theme,
            sketch: opts.sketch,
            walkthrough: getActiveWalkthroughSlug()
          })
        });
        const data = await resp.json();
        if (!resp.ok || !data.ok) {
          showError(data.error || `Compile failed (HTTP ${resp.status})`);
          setStatus('Compile failed', true);
          return false;
        }

        const rawScenes = Array.isArray(data.scenes) ? data.scenes : (Array.isArray(data.steps) ? data.steps : []);
        const parsed = [];
        for (let i = 0; i < rawScenes.length; i++) {
          const s = rawScenes[i];
          const geom = await parseSvgScene(s.svg);
          parsed.push({
            key: s.key,
            isRoot: typeof s.is_root === 'boolean' ? s.is_root : (i === 0),
            target: s.target,
            narration: s.narration || '',
            svg: s.svg,
            vb: geom.vb,
            primitives: geom.primitives
          });
        }
        markIncrementalPrimitives(parsed);
        compiledScenes = parsed;
        isDirty = false;

        if (scenesBadge) scenesBadge.textContent = String(compiledScenes.length);
        const targetIdx = (activeSceneIdx >= 0 && activeSceneIdx < compiledScenes.length)
          ? activeSceneIdx
          : compiledScenes.length - 1;
        renderScenePills(targetIdx);
        renderScenesCards();

        if (ctx && compiledScenes.length > 0) {
          renderSceneFrame(ctx, canvas.width, canvas.height, compiledScenes[targetIdx], targetIdx, compiledScenes.length, 1, opts);
        }
        setStatus(`Compiled ${compiledScenes.length} scene${compiledScenes.length === 1 ? '' : 's'}`);
        if (compileBtn && !silentFlash) {
          compileBtn.style.background = '#059669';
          compileBtn.style.borderColor = '#10b981';
          compileBtn.innerHTML = '<i class="fas fa-check"></i> Compiled';
          compileFlashTimer = setTimeout(() => {
            compileFlashTimer = null;
            compileBtn.style.background = '#0369a1';
            compileBtn.style.borderColor = '#0284c7';
            compileBtn.innerHTML = COMPILE_BTN_DEFAULT_HTML;
          }, 1100);
        }
        return true;
      } catch (err) {
        showError(err.message || 'Compile error');
        setStatus('Compile error', true);
        return false;
      } finally {
        if (compileBtn) {
          compileBtn.disabled = false;
          if (!compileFlashTimer) {
            compileBtn.style.background = '#0369a1';
            compileBtn.style.borderColor = '#0284c7';
            compileBtn.innerHTML = COMPILE_BTN_DEFAULT_HTML;
          }
        }
      }
    };

    const stopPlayback = () => {
      stopFlag = true;
      isPlaying = false;
      if (activeRafId) {
        cancelAnimationFrame(activeRafId);
        activeRafId = null;
      }
      if (activeRecorder && activeRecorder.state === 'recording') {
        try { activeRecorder.stop(); } catch (_) {}
      }
      activeRecorder = null;
      if (activeAudioCtx) {
        try { activeAudioCtx.close(); } catch (_) {}
        activeAudioCtx = null;
      }
      isRecording = false;
      if (playBtn) playBtn.disabled = false;
      if (recordSaveBtn) recordSaveBtn.disabled = false;
      if (recordSaveLabel) recordSaveLabel.textContent = editingVideoId ? 'Re-Render & Update' : 'Render & Save Video';
    };

    const runTimeline = async ({ record = false } = {}) => {
      if (isPlaying || isRecording) {
        stopPlayback();
        return;
      }
      const ok = (compiledScenes.length > 0 && !isDirty) ? true : await compileScenes({ silentFlash: true });
      if (!ok || compiledScenes.length === 0) return;

      stopFlag = false;
      isPlaying = true;
      isRecording = record;
      showError('');
      if (playBtn) playBtn.disabled = true;
      if (recordSaveBtn) recordSaveBtn.disabled = true;
      if (record && recordSaveLabel) recordSaveLabel.textContent = 'Synthesizing TTS...';

      const opts = getStageOpts();
      const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtxClass();
      activeAudioCtx = audioCtx;
      if (audioCtx.state === 'suspended') {
        try { await audioCtx.resume(); } catch (_) {}
      }

      // 1. Synthesize & decode TTS audio buffers for all narrated scenes
      const sceneBuffers = [];
      try {
        for (let i = 0; i < compiledScenes.length; i++) {
          if (stopFlag) return;
          const sc = compiledScenes[i];
          const text = (sc.narration || '').trim();
          if (text && opts.voice !== 'none') {
            setStatus(`Synthesizing TTS (${i + 1}/${compiledScenes.length})...`);
            const ab = await fetchTtsAudioBytes(text, opts.voice, opts.rate);
            const buf = await audioCtx.decodeAudioData(ab.slice(0));
            sceneBuffers.push(buf);
          } else {
            sceneBuffers.push(null);
          }
        }
      } catch (err) {
        showError(`TTS synthesis failed: ${err.message}`);
        setStatus('TTS failed', true);
        stopPlayback();
        return;
      }

      if (stopFlag) return;

      // 2. Setup MediaRecorder if recording .webm
      let mediaDest = null;
      let recorder = null;
      const chunks = [];
      let recorderDonePromise = null;

      if (record) {
        if (recordSaveLabel) recordSaveLabel.textContent = 'Recording...';
        mediaDest = audioCtx.createMediaStreamDestination();

        // Keep an almost-silent oscillator attached so the audio track stays active
        // even during silent pauses or between narrated scenes
        const keepAliveOsc = audioCtx.createOscillator();
        const keepAliveGain = audioCtx.createGain();
        keepAliveGain.gain.value = 0.00001;
        keepAliveOsc.connect(keepAliveGain);
        keepAliveGain.connect(mediaDest);
        keepAliveOsc.start();

        const canvasStream = canvas.captureStream(30);
        const tracks = [...canvasStream.getVideoTracks(), ...mediaDest.stream.getAudioTracks()];
        const combined = new MediaStream(tracks);

        const mimeCandidates = [
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm'
        ];
        const mimeType = mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || '';
        recorder = new MediaRecorder(combined, mimeType ? { mimeType, videoBitsPerSecond: 3500000 } : { videoBitsPerSecond: 3500000 });
        activeRecorder = recorder;

        recorderDonePromise = new Promise((resolve) => {
          recorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) chunks.push(ev.data);
          };
          recorder.onstop = () => {
            try { keepAliveOsc.stop(); } catch (_) {}
            resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
          };
        });
        recorder.start(250);
      }

      // 3. Play each scene sequentially with synchronized stroke reveal + TTS audio
      const totalStartMs = performance.now();
      for (let idx = 0; idx < compiledScenes.length; idx++) {
        if (stopFlag) break;
        const sc = compiledScenes[idx];
        const buf = sceneBuffers[idx];
        const sceneDurSec = buf ? Math.max(buf.duration + 0.65, 2.2) : 3.2;
        const drawDurSec = buf ? Math.min(sceneDurSec * 0.78, Math.max(1.4, buf.duration * 0.85)) : 2.2;

        renderScenePills(idx);
        setStatus(`${record ? 'Recording' : 'Playing'} Scene ${idx + 1} / ${compiledScenes.length}...`);

        let srcNode = null;
        if (buf) {
          srcNode = audioCtx.createBufferSource();
          srcNode.buffer = buf;
          srcNode.connect(audioCtx.destination);
          if (mediaDest) srcNode.connect(mediaDest);
          srcNode.start();
        }

        await new Promise((resolve) => {
          const t0 = performance.now();
          const penState = { ready: false, x: 0, y: 0, lift: 0 };
          const tick = (now) => {
            if (stopFlag) {
              if (srcNode) { try { srcNode.stop(); } catch (_) {} }
              resolve();
              return;
            }
            const elapsedSec = (now - t0) / 1000;
            const drawFrac = Math.min(1, elapsedSec / Math.max(0.25, drawDurSec));
            renderSceneFrame(ctx, canvas.width, canvas.height, sc, idx, compiledScenes.length, drawFrac, opts, penState);
            if (elapsedSec >= sceneDurSec) {
              resolve();
            } else {
              activeRafId = requestAnimationFrame(tick);
            }
          };
          activeRafId = requestAnimationFrame(tick);
        });
      }

      // Short final hold on finished whiteboard
      if (!stopFlag && compiledScenes.length > 0) {
        const lastIdx = compiledScenes.length - 1;
        await new Promise((resolve) => {
          const t0 = performance.now();
          const holdTick = (now) => {
            if (stopFlag || (now - t0) >= 800) { resolve(); return; }
            renderSceneFrame(ctx, canvas.width, canvas.height, compiledScenes[lastIdx], lastIdx, compiledScenes.length, 1, opts);
            activeRafId = requestAnimationFrame(holdTick);
          };
          activeRafId = requestAnimationFrame(holdTick);
        });
      }

      const totalDurationSec = Math.max(1, (performance.now() - totalStartMs) / 1000);

      if (record && recorder && !stopFlag) {
        setStatus('Finalizing WebM video...');
        if (recordSaveLabel) recordSaveLabel.textContent = 'Uploading...';
        recorder.stop();
        const webmBlob = await recorderDonePromise;

        if (lastWebmUrl) URL.revokeObjectURL(lastWebmUrl);
        lastWebmUrl = URL.createObjectURL(webmBlob);
        if (downloadWebmBtn) downloadWebmBtn.style.display = 'inline-flex';

        try {
          const title = (titleInput && titleInput.value.trim()) || 'Whiteboard Animation';
          const fd = new FormData();
          const safeSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'whiteboard';
          fd.append('video', webmBlob, `${safeSlug}.webm`);
          fd.append('title', title);
          fd.append('duration', totalDurationSec.toFixed(2));
          fd.append('walkthrough', getActiveWalkthroughSlug());
          const afterId = getActiveRecordingId();
          if (afterId) fd.append('after_id', afterId);
          if (editingVideoId) fd.append('replace_id', editingVideoId);
          fd.append('whiteboard_source', getCode());
          fd.append('whiteboard_config', JSON.stringify(opts));

          const upResp = await fetch('/recordings/upload-video', { method: 'POST', body: fd });
          const upData = await upResp.json();
          if (!upResp.ok || !upData.ok) {
            throw new Error(upData.error || `Upload failed (HTTP ${upResp.status})`);
          }

          setStatus(`Saved "${title}" (${totalDurationSec.toFixed(1)}s) to notebook!`);
          stopPlayback();
          modal.style.display = 'none';
          const targetUrl = `/demo?walkthrough=${encodeURIComponent(upData.walkthrough || getActiveWalkthroughSlug())}&recording=${encodeURIComponent(upData.id)}`;
          window.location.href = targetUrl;
          return;
        } catch (err) {
          showError(`Save failed: ${err.message}`);
          setStatus('Upload failed (local .webm download available)', true);
        }
      } else if (!stopFlag) {
        setStatus(`Preview finished (${totalDurationSec.toFixed(1)}s)`);
      }

      stopPlayback();
    };

    const openModal = ({ title = null, source = null, config = null, replaceId = null } = {}) => {
      editingVideoId = replaceId || null;
      if (recordSaveLabel) recordSaveLabel.textContent = editingVideoId ? 'Re-Render & Update' : 'Render & Save Video';

      modal.style.display = 'block';
      initEditor();

      if (title && titleInput) titleInput.value = title;
      if (config && typeof config === 'object') {
        if (config.boardStyle && boardStyleSel) boardStyleSel.value = config.boardStyle;
        if (config.voice && voiceSel) voiceSel.value = config.voice;
        if (config.rate && rateSel) rateSel.value = config.rate;
        if (config.layout && layoutSel) layoutSel.value = config.layout;
        if (typeof config.sketch === 'boolean' && sketchToggle) sketchToggle.checked = config.sketch;
        if (typeof config.showPen === 'boolean' && penToggle) penToggle.checked = config.showPen;
        if (typeof config.showCaptions === 'boolean' && captionsToggle) captionsToggle.checked = config.showCaptions;
      }

      if (source !== null && source !== undefined) {
        setCode(source);
      } else if (!getCode().trim()) {
        const def = WB_TEMPLATES.arch_explainer;
        if (titleInput && !title) titleInput.value = def.title;
        setCode(def.source);
      }

      switchTab('script');
      setTimeout(() => {
        if (cm) cm.refresh();
        compileScenes();
      }, 40);
    };

    const openFromVideo = async (videoId) => {
      if (!videoId) return;
      try {
        const resp = await fetch(`/recordings/${encodeURIComponent(videoId)}/whiteboard?walkthrough=${encodeURIComponent(getActiveWalkthroughSlug())}`);
        const data = await resp.json();
        if (data && data.ok && data.whiteboard && data.whiteboard.source) {
          openModal({
            title: data.title || 'Whiteboard Animation',
            source: data.whiteboard.source,
            config: data.whiteboard.config || {},
            replaceId: videoId
          });
        } else {
          openModal();
        }
      } catch (_) {
        openModal();
      }
    };

    // Event bindings
    if (triggerBtn) {
      triggerBtn.addEventListener('click', () => {
        const dd = document.getElementById('record-dropdown-menu');
        if (dd) dd.style.display = 'none';
        openModal();
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        stopPlayback();
        if (settingsMenu) settingsMenu.style.display = 'none';
        modal.style.display = 'none';
      });
    }

    if (settingsBtn && settingsMenu) {
      settingsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        settingsMenu.style.display = settingsMenu.style.display === 'block' ? 'none' : 'block';
      });
      document.addEventListener('mousedown', (e) => {
        if (settingsMenu.style.display === 'block' && settingsWrapper && !settingsWrapper.contains(e.target)) {
          settingsMenu.style.display = 'none';
        }
      }, true);
    }

    if (tabScript) tabScript.addEventListener('click', () => switchTab('script'));
    if (tabScenes) tabScenes.addEventListener('click', () => switchTab('scenes'));
    if (compileBtn) compileBtn.addEventListener('click', () => compileScenes());
    if (playBtn) playBtn.addEventListener('click', () => runTimeline({ record: false }));
    if (stopBtn) stopBtn.addEventListener('click', () => { stopPlayback(); setStatus('Stopped'); });
    if (recordSaveBtn) recordSaveBtn.addEventListener('click', () => runTimeline({ record: true }));

    if (downloadWebmBtn) {
      downloadWebmBtn.addEventListener('click', () => {
        if (!lastWebmUrl) return;
        const a = document.createElement('a');
        const slug = ((titleInput && titleInput.value.trim()) || 'whiteboard').toLowerCase().replace(/[^a-z0-9]+/g, '_');
        a.href = lastWebmUrl;
        a.download = `${slug}.webm`;
        a.click();
      });
    }

    if (templateSelect) {
      templateSelect.addEventListener('change', () => {
        const tpl = WB_TEMPLATES[templateSelect.value];
        if (!tpl) return;
        if (titleInput) titleInput.value = tpl.title;
        setCode(tpl.source);
        templateSelect.value = '';
        compileScenes();
      });
    }

    if (addSceneBtn) {
      addSceneBtn.addEventListener('click', () => {
        const cur = getCode();
        const maxNumericKey = compiledScenes.reduce((max, sc) => {
          const n = /^\d+$/.test(String(sc.key || '')) ? parseInt(sc.key, 10) : 0;
          return Math.max(max, n);
        }, 0);
        const nextNum = Math.max(2, compiledScenes.length + 1, maxNumericKey + 1);

        // Locate the closing brace of an existing top-level `scenes: {` (or legacy `steps: {`) block
        const lines = cur.split('\n');
        let depth = 0;
        let inScenesBlock = false;
        let scenesDepth = 0;
        let closeLineIdx = -1;
        for (let i = 0; i < lines.length; i++) {
          const code = lines[i].replace(/#.*$/, '');
          if (!inScenesBlock && depth === 0 && /^\s*(?:scenes|steps)\s*:\s*\{/.test(code)) {
            inScenesBlock = true;
            scenesDepth = depth + 1;
          }
          const opens = (code.match(/\{/g) || []).length;
          const closes = (code.match(/\}/g) || []).length;
          depth = Math.max(0, depth + opens - closes);
          if (inScenesBlock && depth < scenesDepth) {
            closeLineIdx = i;
            break;
          }
        }

        let updated;
        if (closeLineIdx >= 0) {
          const addition = `  # @scene ${nextNum} | Explain scene ${nextNum} here.\n  ${nextNum}: {\n    n${nextNum}: Scene ${nextNum} Node\n  }`;
          lines.splice(closeLineIdx, 0, '', addition);
          updated = lines.join('\n');
        } else {
          updated = `${cur.trimEnd()}\n\nscenes: {\n  # @scene ${nextNum} | Explain scene ${nextNum} here.\n  ${nextNum}: {\n    n${nextNum}: Scene ${nextNum} Node\n  }\n}\n`;
        }
        setCode(updated);
        compileScenes();
      });
    }

    if (wrapToggle) {
      wrapToggle.addEventListener('change', () => {
        try { localStorage.setItem('ctlabs_graphviz_line_wrap', wrapToggle.checked ? 'true' : 'false'); } catch (_) {}
        applyEditorPrefs();
      });
    }

    if (vimToggle) {
      vimToggle.addEventListener('change', () => {
        try { localStorage.setItem('ctlabs_graphviz_vim_mode', vimToggle.checked ? 'true' : 'false'); } catch (_) {}
        applyEditorPrefs();
      });
    }

    if (fontFamilySel) {
      fontFamilySel.addEventListener('change', () => {
        try { localStorage.setItem('ctlabs_graphviz_font_family', fontFamilySel.value); } catch (_) {}
        applyEditorPrefs();
      });
    }

    if (fontDecBtn) {
      fontDecBtn.addEventListener('click', () => {
        const cur = readSharedEditorPrefs().fontSize;
        const next = Math.max(10, cur - 1);
        try { localStorage.setItem('ctlabs_graphviz_font_size', String(next)); } catch (_) {}
        applyEditorPrefs();
      });
    }

    if (fontIncBtn) {
      fontIncBtn.addEventListener('click', () => {
        const cur = readSharedEditorPrefs().fontSize;
        const next = Math.min(26, cur + 1);
        try { localStorage.setItem('ctlabs_graphviz_font_size', String(next)); } catch (_) {}
        applyEditorPrefs();
      });
    }

    // Recompile automatically when board style / layout / sketch toggles change
    [boardStyleSel, layoutSel, sketchToggle].forEach((el) => {
      if (el) el.addEventListener('change', () => { if (modal.style.display === 'block') compileScenes(); });
    });

    // Repaint canvas immediately when caption / pen toggle changes
    [captionsToggle, penToggle].forEach((el) => {
      if (el) {
        el.addEventListener('change', () => {
          if (!isPlaying && ctx && compiledScenes.length > 0) {
            const idx = compiledScenes.length - 1;
            renderSceneFrame(ctx, canvas.width, canvas.height, compiledScenes[idx], idx, compiledScenes.length, 1, getStageOpts());
          }
        });
      }
    });

    // Load live voice availability from server (disables neural voices only if unavailable)
    fetch('/recordings/tts/voices')
      .then(r => r.ok ? r.json() : null)
      .then((info) => {
        if (!info || !voiceSel) return;
        if (!info.edge_tts && info.espeak) {
          voiceSel.value = 'espeak';
        }
      })
      .catch(() => {});

    window.WhiteboardAnimator = {
      open: openModal,
      openFromVideo: openFromVideo,
      compile: compileScenes,
      stop: stopPlayback
    };
  });
})();
