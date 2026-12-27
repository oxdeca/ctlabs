// Interactive Terminal Cast Player Adapter (`.cast` steps)
// Mounts AsciinemaPlayer inside `#video-stage` and exposes an HTML5-media-compatible
// `mediaAdapter` so terminal recordings share `#video-annotations-overlay`,
// `#video-annotation-toolbar`, `#video-annotations-tray`, TTS voiceover narration,
// auto-paging captions, timeline scrubbing, zoom, speed, mute, and fullscreen.
(function () {
  'use strict';

  const mountEl = document.getElementById('cast-live-mount');
  const mediaListeners = new Map();

  let apInstance = null;
  let activeId = null;
  let activeSrc = null;
  let cachedCastText = null;
  let loadToken = 0;
  let isLoading = false;
  let isRebuilding = false;
  let pendingAutoPlay = false;

  let castDuration = 0;
  let castCurrentTime = 0;
  let castPlaying = false;
  let castEnded = false;
  let castMuted = false;
  let castPlaybackRate = 1;

  let rafId = null;
  let seekInFlight = false;
  let queuedSeekTime = null;
  let termResizeObserver = null;

  function emitMediaEvent(type) {
    const list = mediaListeners.get(type);
    if (!list || list.length === 0) return;
    list.slice().forEach((fn) => {
      try { fn({ type, target: mediaAdapter }); } catch (_) {}
    });
  }

  function getTermEl() {
    if (!mountEl) return null;
    return mountEl.querySelector('.ap-player') || mountEl.querySelector('.ap-term');
  }

  function refreshOverlayLayout() {
    if (window.VideoAnnotations && typeof window.VideoAnnotations.refreshLayout === 'function') {
      window.VideoAnnotations.refreshLayout();
    }
  }

  function disconnectTermObserver() {
    if (termResizeObserver) {
      try { termResizeObserver.disconnect(); } catch (_) {}
      termResizeObserver = null;
    }
  }

  function attachTermObserver() {
    disconnectTermObserver();
    if (!window.ResizeObserver || !mountEl) return;
    const target = getTermEl() || mountEl;
    termResizeObserver = new ResizeObserver(() => {
      refreshOverlayLayout();
    });
    try { termResizeObserver.observe(target); } catch (_) {}
  }

  function stopRaf() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function readPlayerTime() {
    if (!apInstance || typeof apInstance.getCurrentTime !== 'function') {
      return castCurrentTime;
    }
    try {
      const t = apInstance.getCurrentTime();
      if (typeof t === 'number' && isFinite(t) && t >= 0) {
        return castDuration > 0 ? Math.min(castDuration, t) : t;
      }
    } catch (_) {}
    return castCurrentTime;
  }

  function tickPlayback() {
    if (!castPlaying) {
      rafId = null;
      return;
    }
    const t = readPlayerTime();
    if (typeof t === 'number' && isFinite(t)) {
      castCurrentTime = t;
    }
    emitMediaEvent('timeupdate');
    rafId = requestAnimationFrame(tickPlayback);
  }

  function startRaf() {
    stopRaf();
    if (castPlaying) {
      rafId = requestAnimationFrame(tickPlayback);
    }
  }

  function flushSeekQueue() {
    if (seekInFlight || queuedSeekTime === null || !apInstance || typeof apInstance.seek !== 'function') {
      return;
    }
    const target = queuedSeekTime;
    queuedSeekTime = null;
    seekInFlight = true;
    const tokenAtSeek = loadToken;
    try {
      const res = apInstance.seek(target);
      Promise.resolve(res).finally(() => {
        seekInFlight = false;
        if (tokenAtSeek !== loadToken) return;
        if (queuedSeekTime !== null) {
          flushSeekQueue();
        }
      });
    } catch (_) {
      seekInFlight = false;
    }
  }

  function estimateCastDurationFromText(text) {
    if (!text || typeof text !== 'string') return 0;
    const lines = text.split('\n');
    let header = null;
    for (let i = 0; i < lines.length; i++) {
      const s = lines[i].trim();
      if (!s) continue;
      try { header = JSON.parse(s); } catch (_) {}
      break;
    }
    if (header && typeof header.duration === 'number' && isFinite(header.duration) && header.duration > 0) {
      return header.duration;
    }
    const version = header && header.version ? header.version : 2;
    if (version === 3) {
      let total = 0;
      for (let i = 1; i < lines.length; i++) {
        const s = lines[i].trim();
        if (!s || s[0] !== '[') continue;
        try {
          const ev = JSON.parse(s);
          if (Array.isArray(ev) && typeof ev[0] === 'number' && isFinite(ev[0])) {
            total += ev[0];
          }
        } catch (_) {}
      }
      return total;
    }
    // Asciicast v2: timestamps are absolute seconds from start; read backwards from end
    for (let i = lines.length - 1; i >= 1; i--) {
      const s = lines[i].trim();
      if (!s || s[0] !== '[') continue;
      try {
        const ev = JSON.parse(s);
        if (Array.isArray(ev) && typeof ev[0] === 'number' && isFinite(ev[0]) && ev[0] > 0) {
          return ev[0];
        }
      } catch (_) {}
    }
    return 0;
  }

  function formatPosterNpt(sec) {
    const clamped = Math.max(0, Number(sec) || 0);
    const mins = Math.floor(clamped / 60);
    const secs = (clamped % 60).toFixed(2);
    return `npt:${mins}:${secs.padStart(5, '0')}`;
  }

  function disposePlayerInstance() {
    stopRaf();
    disconnectTermObserver();
    seekInFlight = false;
    queuedSeekTime = null;
    if (apInstance && typeof apInstance.dispose === 'function') {
      try { apInstance.dispose(); } catch (_) {}
    }
    apInstance = null;
    if (mountEl) {
      mountEl.innerHTML = '';
    }
  }

  function mountAsciinemaInstance(source, opts = {}) {
    if (!mountEl || typeof AsciinemaPlayer === 'undefined' || typeof AsciinemaPlayer.create !== 'function') {
      return null;
    }
    const startAt = Math.max(0, Number(opts.startAt) || 0);
    const shouldAutoPlay = !!opts.autoPlay;
    const speed = Math.max(0.25, Math.min(4, Number(opts.speed) || castPlaybackRate || 1));
    const token = loadToken;

    const createOpts = {
      fit: 'both',
      controls: false,
      preload: true,
      speed: speed,
      startAt: startAt,
      autoplay: shouldAutoPlay,
      autoPlay: shouldAutoPlay
    };
    if (!shouldAutoPlay) {
      createOpts.poster = formatPosterNpt(startAt);
    }

    const inst = AsciinemaPlayer.create(source, mountEl, createOpts);
    apInstance = inst;

    const syncDurationFromInstance = () => {
      if (token !== loadToken || apInstance !== inst) return;
      try {
        const d = inst.getDuration();
        if (typeof d === 'number' && isFinite(d) && d > 0) {
          castDuration = d;
        }
      } catch (_) {}
    };

    const bind = (evt, fn) => {
      try { inst.addEventListener(evt, fn); } catch (_) {}
    };

    bind('metadata', (ev) => {
      if (token !== loadToken || apInstance !== inst) return;
      if (ev && typeof ev.duration === 'number' && isFinite(ev.duration) && ev.duration > 0) {
        castDuration = ev.duration;
      } else {
        syncDurationFromInstance();
      }
      attachTermObserver();
      emitMediaEvent('loadedmetadata');
      setTimeout(refreshOverlayLayout, 40);
    });

    bind('ready', () => {
      if (token !== loadToken || apInstance !== inst) return;
      isLoading = false;
      isRebuilding = false;
      syncDurationFromInstance();
      attachTermObserver();
      emitMediaEvent('loadedmetadata');
      setTimeout(refreshOverlayLayout, 50);
      setTimeout(refreshOverlayLayout, 180);

      if (pendingAutoPlay) {
        pendingAutoPlay = false;
        mediaAdapter.play();
      } else if (shouldAutoPlay) {
        castPlaying = true;
        castEnded = false;
        startRaf();
        emitMediaEvent('play');
      } else {
        emitMediaEvent('timeupdate');
      }
    });

    bind('playing', () => {
      if (token !== loadToken || apInstance !== inst || isRebuilding) return;
      castEnded = false;
      if (!castPlaying) {
        castPlaying = true;
        startRaf();
        emitMediaEvent('play');
      }
    });

    bind('pause', () => {
      if (token !== loadToken || apInstance !== inst || isRebuilding) return;
      castCurrentTime = readPlayerTime();
      if (castPlaying) {
        castPlaying = false;
        stopRaf();
        emitMediaEvent('pause');
      }
    });

    bind('ended', () => {
      if (token !== loadToken || apInstance !== inst || isRebuilding) return;
      castPlaying = false;
      castEnded = true;
      stopRaf();
      if (castDuration > 0) {
        castCurrentTime = castDuration;
      } else {
        castCurrentTime = readPlayerTime();
      }
      emitMediaEvent('timeupdate');
      emitMediaEvent('pause');
      emitMediaEvent('ended');
    });

    bind('seeked', () => {
      if (token !== loadToken || apInstance !== inst || isRebuilding) return;
      if (queuedSeekTime === null) {
        const t = readPlayerTime();
        if (typeof t === 'number' && isFinite(t)) {
          castCurrentTime = t;
        }
      }
      emitMediaEvent('seeked');
      emitMediaEvent('timeupdate');
    });

    bind('resize', () => {
      if (token !== loadToken || apInstance !== inst) return;
      attachTermObserver();
      refreshOverlayLayout();
    });

    return inst;
  }

  function rebuildAtSpeed(newSpeed) {
    const resumeTime = mediaAdapter.currentTime;
    const wasPlaying = castPlaying;
    castPlaybackRate = newSpeed;

    if (!activeSrc && !cachedCastText) return;
    if (!mountEl || mountEl.style.display === 'none') return;

    isRebuilding = true;
    disposePlayerInstance();

    const source = cachedCastText ? { data: cachedCastText } : activeSrc;
    castCurrentTime = resumeTime;
    castPlaying = wasPlaying;
    castEnded = (castDuration > 0 && resumeTime >= castDuration - 0.02);

    mountAsciinemaInstance(source, {
      startAt: resumeTime,
      speed: castPlaybackRate,
      autoPlay: wasPlaying
    });
  }

  const mediaAdapter = {
    get currentTime() {
      if (castPlaying && !isRebuilding && queuedSeekTime === null) {
        const t = readPlayerTime();
        if (typeof t === 'number' && isFinite(t)) {
          castCurrentTime = t;
        }
      }
      return castCurrentTime;
    },
    set currentTime(val) {
      const num = Number(val);
      if (!Number.isFinite(num)) return;
      const clamped = castDuration > 0
        ? Math.max(0, Math.min(castDuration, num))
        : Math.max(0, num);
      castCurrentTime = clamped;
      castEnded = (castDuration > 0 && clamped >= castDuration - 0.02);
      if (apInstance && !isLoading) {
        queuedSeekTime = clamped;
        flushSeekQueue();
      }
      emitMediaEvent('seeked');
      emitMediaEvent('timeupdate');
    },
    get duration() {
      return castDuration;
    },
    get paused() {
      return !castPlaying;
    },
    get ended() {
      return castEnded;
    },
    get seeking() {
      return false;
    },
    get muted() {
      return castMuted;
    },
    set muted(val) {
      castMuted = !!val;
      emitMediaEvent('volumechange');
    },
    get volume() {
      return 1;
    },
    set volume(_v) {},
    get playbackRate() {
      return castPlaybackRate;
    },
    set playbackRate(val) {
      const spd = Math.max(0.25, Math.min(4, Number(val) || 1));
      if (Math.abs(spd - castPlaybackRate) < 0.001) return;
      rebuildAtSpeed(spd);
    },
    get videoWidth() {
      const term = getTermEl();
      return (term && term.clientWidth > 0) ? term.clientWidth : 1280;
    },
    get videoHeight() {
      const term = getTermEl();
      return (term && term.clientHeight > 0) ? term.clientHeight : 720;
    },
    getContentRect(stageRect) {
      const term = getTermEl();
      if (!term || !stageRect) return null;
      const tr = term.getBoundingClientRect();
      if (!tr || tr.width < 10 || tr.height < 10) return null;
      return {
        left: tr.left - stageRect.left,
        top: tr.top - stageRect.top,
        width: tr.width,
        height: tr.height
      };
    },
    get src() {
      return '';
    },
    get currentSrc() {
      return '';
    },
    play() {
      if (isLoading || !apInstance) {
        pendingAutoPlay = true;
        return Promise.resolve();
      }
      if (castEnded || (castDuration > 0 && castCurrentTime >= castDuration - 0.05)) {
        castCurrentTime = 0;
        castEnded = false;
        queuedSeekTime = 0;
        flushSeekQueue();
      }
      castPlaying = true;
      castEnded = false;
      startRaf();
      emitMediaEvent('play');
      try {
        const p = apInstance.play();
        if (p && typeof p.catch === 'function') {
          return p.catch(() => {});
        }
      } catch (_) {}
      return Promise.resolve();
    },
    pause() {
      pendingAutoPlay = false;
      if (!castPlaying) return;
      castCurrentTime = readPlayerTime();
      castPlaying = false;
      stopRaf();
      try {
        if (apInstance && typeof apInstance.pause === 'function') {
          const p = apInstance.pause();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } catch (_) {}
      emitMediaEvent('pause');
    },
    addEventListener(type, fn) {
      if (!type || typeof fn !== 'function') return;
      if (!mediaListeners.has(type)) mediaListeners.set(type, []);
      const list = mediaListeners.get(type);
      if (!list.includes(fn)) list.push(fn);
    },
    removeEventListener(type, fn) {
      const list = mediaListeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx !== -1) list.splice(idx, 1);
    }
  };

  function loadStep(src, id, opts = {}) {
    const token = ++loadToken;
    disposePlayerInstance();

    activeSrc = src;
    activeId = id || null;
    cachedCastText = null;
    castCurrentTime = 0;
    castPlaying = false;
    castEnded = false;
    isRebuilding = false;
    isLoading = true;
    pendingAutoPlay = !!opts.autoPlay;

    // Seed initial duration from sidebar button attribute if available
    castDuration = 0;
    if (id) {
      const btn = document.querySelector(`.rec-item[data-id="${CSS.escape(id)}"]`);
      if (btn) {
        const parsed = parseFloat(btn.getAttribute('data-duration'));
        if (parsed && isFinite(parsed) && parsed > 0) {
          castDuration = parsed;
        }
      }
    }

    if (mountEl) {
      mountEl.style.display = 'flex';
    }

    emitMediaEvent('loadedmetadata');

    // Fetch raw .cast text once so runtime speed changes rebuild instantaneously with zero network lag
    fetch(src, { credentials: 'same-origin' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (token !== loadToken) return;
        cachedCastText = text;
        const estDur = estimateCastDurationFromText(text);
        if (estDur > 0 && (!castDuration || Math.abs(estDur - castDuration) > 0.25)) {
          castDuration = estDur;
        }
        mountAsciinemaInstance({ data: text }, {
          startAt: 0,
          speed: castPlaybackRate,
          autoPlay: false
        });
      })
      .catch(() => {
        if (token !== loadToken) return;
        // Fallback: let AsciinemaPlayer fetch directly by URL
        mountAsciinemaInstance(src, {
          startAt: 0,
          speed: castPlaybackRate,
          autoPlay: false
        });
      });
  }

  function stop() {
    loadToken++;
    isLoading = false;
    isRebuilding = false;
    pendingAutoPlay = false;
    castPlaying = false;
    castEnded = false;
    castCurrentTime = 0;
    castDuration = 0;
    activeId = null;
    activeSrc = null;
    cachedCastText = null;
    disposePlayerInstance();
    if (mountEl) {
      mountEl.style.display = 'none';
    }
  }

  function getActiveWalkthroughSlug() {
    const cfg = window.WalkthroughConfig || {};
    return cfg.activeWalkthrough || '';
  }

  function computeExportGeometry(ctx, cols, rows, fontFamily, maxW, maxH) {
    const safeCols = Math.max(10, cols || 80);
    const safeRows = Math.max(4, rows || 24);
    const lineHeightRatio = 1.3333333333;

    // Measure font char-width-to-size ratio once
    ctx.font = `20px ${fontFamily}`;
    const charAspect = Math.max(0.45, Math.min(0.75, (ctx.measureText('M').width || 12) / 20));

    // Fit (cols * charAspect + 1.5) * fontPx <= maxW and (rows * lineHeightRatio + 1.5) * fontPx <= maxH
    const maxFontW = maxW / (safeCols * charAspect + 1.5);
    const maxFontH = maxH / (safeRows * lineHeightRatio + 1.5);
    const fontPx = Math.max(10, Math.min(28, Math.floor(Math.min(maxFontW, maxFontH))));

    ctx.font = `${fontPx}px ${fontFamily}`;
    const cellW = ctx.measureText('M').width || (fontPx * charAspect);
    const cellH = fontPx * lineHeightRatio;
    const padX = Math.round(fontPx * 0.75);
    const padY = Math.round(fontPx * 0.75);

    // Ensure even dimensions for VP9/VP8/H.264 video encoders
    const rawW = Math.ceil(safeCols * cellW + padX * 2);
    const rawH = Math.ceil(safeRows * cellH + padY * 2);
    const outW = rawW + (rawW % 2);
    const outH = rawH + (rawH % 2);

    return {
      cols: safeCols,
      rows: safeRows,
      fontPx,
      cellW,
      cellH,
      padX: (outW - safeCols * cellW) / 2,
      padY: (outH - safeRows * cellH) / 2,
      innerW: safeCols * cellW,
      innerH: safeRows * cellH,
      outW,
      outH
    };
  }

  function fitColsRowsInsideCanvas(ctx, cols, rows, fontFamily, outW, outH) {
    const safeCols = Math.max(10, cols || 80);
    const safeRows = Math.max(4, rows || 24);
    const lineHeightRatio = 1.3333333333;
    ctx.font = `20px ${fontFamily}`;
    const charAspect = Math.max(0.45, Math.min(0.75, (ctx.measureText('M').width || 12) / 20));
    const maxFontW = outW / (safeCols * charAspect + 1.5);
    const maxFontH = outH / (safeRows * lineHeightRatio + 1.5);
    const fontPx = Math.max(8, Math.min(32, Math.floor(Math.min(maxFontW, maxFontH))));
    ctx.font = `${fontPx}px ${fontFamily}`;
    const cellW = ctx.measureText('M').width || (fontPx * charAspect);
    const cellH = fontPx * lineHeightRatio;
    const innerW = safeCols * cellW;
    const innerH = safeRows * cellH;
    return {
      cols: safeCols,
      rows: safeRows,
      fontPx,
      cellW,
      cellH,
      padX: (outW - innerW) / 2,
      padY: (outH - innerH) / 2,
      innerW,
      innerH,
      outW,
      outH
    };
  }

  function createSvgSymbolRasterizer() {
    let lastMarkup = '';
    let cachedImg = null;
    let loadingMarkup = '';

    return {
      draw(ctx, symSvg, x, y, w, h) {
        if (!symSvg) return;
        // Fast path: skip if no <use> vector symbols exist on screen
        if (!symSvg.querySelector('use')) {
          lastMarkup = '';
          cachedImg = null;
          return;
        }
        const markup = symSvg.outerHTML;
        if (markup !== lastMarkup && markup !== loadingMarkup) {
          loadingMarkup = markup;
          try {
            const blob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const img = new Image();
            img.onload = () => {
              URL.revokeObjectURL(url);
              lastMarkup = markup;
              cachedImg = img;
              loadingMarkup = '';
            };
            img.onerror = () => {
              URL.revokeObjectURL(url);
              loadingMarkup = '';
            };
            img.src = url;
          } catch (_) {
            loadingMarkup = '';
          }
        }
        if (cachedImg) {
          try { ctx.drawImage(cachedImg, x, y, w, h); } catch (_) {}
        }
      }
    };
  }

  function drawTerminalFrameToCanvas(offHost, ctx, geom, fontFamily, symRasterizer) {
    const apPlayer = offHost.querySelector('.ap-player');
    const apTerm = offHost.querySelector('.ap-term');
    if (!apTerm) return geom;

    const termCanvas = apTerm.querySelector('canvas');
    const preText = apTerm.querySelector('pre.ap-term-text');
    const symSvg = apTerm.querySelector('svg.ap-term-symbols');

    // Detect dynamic terminal resize events mid-cast
    const liveCols = termCanvas && termCanvas.width > 0 ? Math.round(termCanvas.width / 8) : geom.cols;
    const liveRows = termCanvas && termCanvas.height > 0 ? Math.round(termCanvas.height / 24) : geom.rows;
    if (liveCols !== geom.cols || liveRows !== geom.rows) {
      geom = fitColsRowsInsideCanvas(ctx, liveCols, liveRows, fontFamily, geom.outW, geom.outH);
    }

    const csTerm = window.getComputedStyle(apTerm);
    const csPlayer = apPlayer ? window.getComputedStyle(apPlayer) : csTerm;
    const bgColor = (csTerm && csTerm.borderTopColor && csTerm.borderTopColor !== 'rgba(0, 0, 0, 0)')
      ? csTerm.borderTopColor
      : ((csPlayer && csPlayer.backgroundColor && csPlayer.backgroundColor !== 'rgba(0, 0, 0, 0)') ? csPlayer.backgroundColor : '#121314');
    const csPre = preText ? window.getComputedStyle(preText) : null;
    const defaultFg = (csPre && csPre.color) || (csTerm && csTerm.color) || (csPlayer && csPlayer.color) || '#f8fafc';

    // 1. Terminal background
    ctx.save();
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, geom.outW, geom.outH);

    // 2. Cell backgrounds, cursor & raster block/braille glyphs from Asciinema's internal canvas
    if (termCanvas && termCanvas.width > 0 && termCanvas.height > 0) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(termCanvas, geom.padX, geom.padY, geom.innerW, geom.innerH);
      ctx.imageSmoothingEnabled = true;
    }

    // 3. Optional vector box-drawing / powerline symbols
    if (symSvg && symRasterizer) {
      symRasterizer.draw(ctx, symSvg, geom.padX, geom.padY, geom.innerW, geom.innerH);
    }

    // 4. Crisp terminal text lines from pre.ap-term-text
    if (preText) {
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      const fontRegular = `${geom.fontPx}px ${fontFamily}`;
      const fontBold = `bold ${geom.fontPx}px ${fontFamily}`;
      const fontItalic = `italic ${geom.fontPx}px ${fontFamily}`;
      const fontBoldItalic = `italic bold ${geom.fontPx}px ${fontFamily}`;
      const midOffset = geom.cellH * 0.52;
      const underOffset = Math.max(1, geom.cellH - Math.max(1.5, geom.fontPx * 0.1));
      const strikeOffset = geom.cellH * 0.52;
      const lineThick = Math.max(1, geom.fontPx * 0.075);

      const lineEls = preText.children;
      for (let r = 0; r < lineEls.length; r++) {
        const lineEl = lineEls[r];
        if (!lineEl || lineEl.children.length === 0) continue;
        const rowAttr = lineEl.style.getPropertyValue('--row');
        const rowIdx = rowAttr !== '' ? (parseInt(rowAttr, 10) || 0) : r;
        const yTop = geom.padY + rowIdx * geom.cellH;
        const yMid = yTop + midOffset;

        const spans = lineEl.children;
        for (let s = 0; s < spans.length; s++) {
          const sp = spans[s];
          const text = sp.textContent;
          if (!text) continue;
          const colAttr = sp.style.getPropertyValue('--offset');
          const colIdx = colAttr !== '' ? (parseFloat(colAttr) || 0) : 0;
          const x = geom.padX + colIdx * geom.cellW;

          const cls = sp.className || '';
          const isBold = cls.indexOf('ap-bold') !== -1;
          const isItalic = cls.indexOf('ap-italic') !== -1;
          const isFaint = cls.indexOf('ap-faint') !== -1;
          const isUnderline = cls.indexOf('ap-underline') !== -1;
          const isStrike = cls.indexOf('ap-strike') !== -1;

          ctx.font = isBold
            ? (isItalic ? fontBoldItalic : fontBold)
            : (isItalic ? fontItalic : fontRegular);
          ctx.globalAlpha = isFaint ? 0.5 : 1.0;
          const fg = sp.style.color || defaultFg;
          ctx.fillStyle = fg;
          ctx.fillText(text, x, yMid);

          if (isUnderline || isStrike) {
            const segW = text.length * geom.cellW;
            ctx.fillRect(x, yTop + (isUnderline ? underOffset : strikeOffset), segW, lineThick);
            if (isUnderline && isStrike) {
              ctx.fillRect(x, yTop + strikeOffset, segW, lineThick);
            }
          }
        }
      }
    }

    ctx.restore();
    return geom;
  }

  async function exportVideo({
    mode = 'download',
    filename = null,
    includeAnnotations = true,
    speed = 1,
    onProgress = null,
    onStatus = null,
    signal = null
  } = {}) {
    if (!activeSrc && !cachedCastText) {
      throw new Error('No active terminal cast is loaded.');
    }
    if (typeof AsciinemaPlayer === 'undefined' || typeof AsciinemaPlayer.create !== 'function') {
      throw new Error('Asciinema player is not loaded.');
    }
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('MediaRecorder is not supported in this browser.');
    }

    mediaAdapter.pause();

    const exportSpeed = Math.max(0.25, Math.min(4, Number(speed) || 1));
    let aborted = false;
    let offHost = null;
    let offPlayer = null;
    let exportAudioCtx = null;
    let keepAliveOsc = null;
    let recorder = null;
    let combinedStream = null;
    let rafId = null;
    let stopFallbackTimer = null;
    const activeTtsNodes = [];

    const cleanup = () => {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      if (stopFallbackTimer) { clearTimeout(stopFallbackTimer); stopFallbackTimer = null; }
      activeTtsNodes.forEach((n) => { try { n.stop(); } catch (_) {} });
      activeTtsNodes.length = 0;
      if (keepAliveOsc) { try { keepAliveOsc.stop(); } catch (_) {} keepAliveOsc = null; }
      if (exportAudioCtx) { try { exportAudioCtx.close(); } catch (_) {} exportAudioCtx = null; }
      if (combinedStream) {
        try { combinedStream.getTracks().forEach(t => t.stop()); } catch (_) {}
        combinedStream = null;
      }
      if (offPlayer && typeof offPlayer.dispose === 'function') {
        try { offPlayer.dispose(); } catch (_) {}
      }
      offPlayer = null;
      if (offHost && offHost.parentNode) {
        offHost.parentNode.removeChild(offHost);
      }
      offHost = null;
    };

    const onAbort = () => {
      aborted = true;
      if (recorder && recorder.state === 'recording') {
        try { recorder.stop(); } catch (_) {}
      }
      cleanup();
    };

    if (signal) {
      if (signal.aborted) {
        throw new Error('Export cancelled');
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    try {
      // Ensure we have cast text loaded
      let castText = cachedCastText;
      if (!castText && activeSrc) {
        if (typeof onStatus === 'function') onStatus('Loading terminal cast...');
        const res = await fetch(activeSrc, { credentials: 'same-origin' });
        if (!res.ok) throw new Error(`Failed to fetch terminal cast (HTTP ${res.status})`);
        castText = await res.text();
        cachedCastText = castText;
      }
      if (aborted) throw new Error('Export cancelled');

      // Mount a dedicated offscreen AsciinemaPlayer so the live stage is never disrupted
      offHost = document.createElement('div');
      offHost.style.cssText = 'position: fixed; left: -10000px; top: 0; width: 1280px; height: 720px; opacity: 0.001; pointer-events: none; overflow: hidden; z-index: -1;';
      document.body.appendChild(offHost);

      if (typeof onStatus === 'function') onStatus('Initializing terminal renderer...');

      let offDuration = castDuration || estimateCastDurationFromText(castText) || 0;
      await new Promise((resolve, reject) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        const fail = (err) => {
          if (settled) return;
          settled = true;
          reject(err);
        };

        offPlayer = AsciinemaPlayer.create({ data: castText }, offHost, {
          fit: 'both',
          controls: false,
          preload: true,
          poster: 'npt:0:00.00',
          speed: exportSpeed,
          startAt: 0,
          autoplay: false,
          autoPlay: false
        });

        try {
          offPlayer.addEventListener('metadata', (ev) => {
            if (ev && typeof ev.duration === 'number' && isFinite(ev.duration) && ev.duration > 0) {
              offDuration = ev.duration;
            }
          });
          offPlayer.addEventListener('ready', () => {
            try {
              const d = offPlayer.getDuration();
              if (typeof d === 'number' && isFinite(d) && d > 0) offDuration = d;
            } catch (_) {}
            // Give solid-js / WASM one animation frame to paint initial ap-term DOM
            requestAnimationFrame(() => requestAnimationFrame(done));
          });
          offPlayer.addEventListener('error', (e) => {
            fail(new Error((e && e.message) || 'Failed to initialize terminal cast player'));
          });
        } catch (err) {
          fail(err);
        }

        setTimeout(() => {
          if (!settled) done();
        }, 4000);
      });

      if (aborted) throw new Error('Export cancelled');
      if (!offDuration || offDuration <= 0) {
        throw new Error('Terminal cast duration is unknown; cannot export video.');
      }

      // Measure terminal dimensions & font family from the offscreen player
      const apTermInit = offHost.querySelector('.ap-term');
      const termCanvasInit = apTermInit ? apTermInit.querySelector('canvas') : null;
      const initCols = (termCanvasInit && termCanvasInit.width > 0) ? Math.round(termCanvasInit.width / 8) : 80;
      const initRows = (termCanvasInit && termCanvasInit.height > 0) ? Math.round(termCanvasInit.height / 24) : 24;
      const computedFontFamily = (apTermInit && window.getComputedStyle(apTermInit).fontFamily)
        || '"Cascadia Code", "Source Code Pro", Menlo, Consolas, "DejaVu Sans Mono", monospace';

      const exportCanvas = document.createElement('canvas');
      const exportCtx = exportCanvas.getContext('2d');
      let geom = computeExportGeometry(exportCtx, initCols, initRows, computedFontFamily, 1440, 900);
      exportCanvas.width = geom.outW;
      exportCanvas.height = geom.outH;

      const drawAnns = (includeAnnotations && window.VideoAnnotations && typeof window.VideoAnnotations.drawAnnotationsOnCanvas === 'function')
        ? window.VideoAnnotations.drawAnnotationsOnCanvas
        : null;

      // Prepare TTS voiceover clips if annotations are included
      const allAnns = (includeAnnotations && window.VideoAnnotations && typeof window.VideoAnnotations.getAnnotations === 'function')
        ? window.VideoAnnotations.getAnnotations()
        : [];
      const ttsAnns = allAnns.filter(a => a.type === 'tts' && String(a.text || '').trim().length > 0);

      const tracks = [];
      const canvasStream = exportCanvas.captureStream(30);
      canvasStream.getVideoTracks().forEach(t => tracks.push(t));

      let mixDest = null;
      let hasAudio = false;
      const preparedTts = [];

      if (ttsAnns.length > 0 && window.VideoAnnotations && typeof window.VideoAnnotations.fetchTtsClip === 'function') {
        const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
        if (AudioCtxClass) {
          exportAudioCtx = new AudioCtxClass();
          if (exportAudioCtx.state === 'suspended') {
            try { await exportAudioCtx.resume(); } catch (_) {}
          }
          const defaultVoice = typeof window.VideoAnnotations.getDefaultTtsVoice === 'function'
            ? window.VideoAnnotations.getDefaultTtsVoice()
            : 'kokoro:am_michael';
          const defaultRate = typeof window.VideoAnnotations.getDefaultTtsRate === 'function'
            ? window.VideoAnnotations.getDefaultTtsRate()
            : '+0%';

          for (let i = 0; i < ttsAnns.length; i++) {
            if (aborted) throw new Error('Export cancelled');
            const ann = ttsAnns[i];
            if (typeof onStatus === 'function') {
              onStatus(`Synthesizing TTS voiceover (${i + 1}/${ttsAnns.length})...`);
            }
            const clip = await window.VideoAnnotations.fetchTtsClip(
              ann.text,
              ann.voice || defaultVoice,
              ann.rate || defaultRate
            );
            if (aborted) throw new Error('Export cancelled');
            const audioBuf = await exportAudioCtx.decodeAudioData(clip.bytes.slice(0));
            preparedTts.push({ ann, buffer: audioBuf, triggered: false });
          }

          mixDest = exportAudioCtx.createMediaStreamDestination();
          keepAliveOsc = exportAudioCtx.createOscillator();
          const keepGain = exportAudioCtx.createGain();
          keepGain.gain.value = 0.00001;
          keepAliveOsc.connect(keepGain);
          keepGain.connect(mixDest);
          keepAliveOsc.start();

          mixDest.stream.getAudioTracks().forEach(t => tracks.push(t));
          hasAudio = mixDest.stream.getAudioTracks().length > 0;
        }
      }

      if (aborted) throw new Error('Export cancelled');

      combinedStream = new MediaStream(tracks);
      const mimeCandidates = hasAudio
        ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
        : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
      const mimeType = (MediaRecorder.isTypeSupported)
        ? (mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || 'video/webm')
        : 'video/webm';

      const chunks = [];
      try {
        recorder = new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 4000000 });
      } catch (_) {
        recorder = new MediaRecorder(combinedStream);
      }

      // Compute true target duration: include cast duration + any active TTS clip tails
      let targetTotalDur = offDuration;
      preparedTts.forEach((item) => {
        const annEnd = Number(item.ann.endTime) || 0;
        const clipEnd = (Number(item.ann.startTime) || 0) + Math.min(item.buffer.duration, Math.max(0.1, annEnd - (Number(item.ann.startTime) || 0) + 0.25));
        if (clipEnd > targetTotalDur) targetTotalDur = clipEnd;
      });
      // Add a short tail hold (0.5s in cast-time) so final terminal output & VP9 encoder tail flush completely
      const tailHoldCastSec = 0.5 * exportSpeed;
      const finalTargetCastTime = targetTotalDur + tailHoldCastSec;

      let finished = false;
      let finalizing = false;
      const symRasterizer = createSvgSymbolRasterizer();

      // Paint initial frame at t=0 before starting recorder
      geom = drawTerminalFrameToCanvas(offHost, exportCtx, geom, computedFontFamily, symRasterizer);
      if (drawAnns) {
        try { drawAnns(exportCtx, geom.outW, geom.outH, 0); } catch (_) {}
      }

      const webmBlob = await new Promise((resolve, reject) => {
        const completeBlob = () => {
          if (finished || aborted) return;
          finished = true;
          if (stopFallbackTimer) { clearTimeout(stopFallbackTimer); stopFallbackTimer = null; }
          resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
        };

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onerror = (ev) => {
          if (!finished && !aborted) {
            finished = true;
            reject(new Error((ev && ev.error && ev.error.message) || 'MediaRecorder error'));
          }
        };
        recorder.onstop = completeBlob;

        const stopRecorderCleanly = () => {
          if (finalizing || finished || aborted) return;
          finalizing = true;
          if (rafId) { cancelAnimationFrame(rafId); rafId = null; }

          try {
            geom = drawTerminalFrameToCanvas(offHost, exportCtx, geom, computedFontFamily, symRasterizer);
            if (drawAnns) drawAnns(exportCtx, geom.outW, geom.outH, targetTotalDur);
          } catch (_) {}

          // Important: Do NOT stop combinedStream tracks before recorder.onstop fires!
          // Stopping tracks synchronously truncates VP9/Opus lookahead buffers (~1-2s at the end).
          if (recorder && recorder.state !== 'inactive') {
            try { recorder.stop(); } catch (_) { completeBlob(); }
            stopFallbackTimer = setTimeout(completeBlob, 5000);
          } else {
            completeBlob();
          }
        };

        let playbackEnded = false;
        let endedAtPerfMs = 0;
        let playStartedPerfMs = 0;
        let lastTime = 0;

        try {
          offPlayer.addEventListener('ended', () => {
            if (!playbackEnded) {
              playbackEnded = true;
              endedAtPerfMs = performance.now();
              lastTime = Math.max(lastTime, offDuration);
            }
          });
        } catch (_) {}

        const renderLoop = (now) => {
          if (aborted || finalizing || finished) return;

          let cur = lastTime;
          if (!playbackEnded) {
            try {
              const t = offPlayer.getCurrentTime();
              if (typeof t === 'number' && isFinite(t) && t >= 0) {
                cur = Math.min(offDuration, t);
                lastTime = cur;
              }
            } catch (_) {}
            // Safety fallback if AsciinemaPlayer doesn't emit 'ended' on an empty/short tail
            if (playStartedPerfMs > 0) {
              const wallCastTime = ((now - playStartedPerfMs) / 1000) * exportSpeed;
              if (wallCastTime >= offDuration + 1.0) {
                playbackEnded = true;
                endedAtPerfMs = now;
                cur = offDuration;
                lastTime = offDuration;
              }
            }
          } else {
            // Advance smoothly past offDuration during any remaining TTS tail + final frame hold
            const postEndCastSec = ((now - endedAtPerfMs) / 1000) * exportSpeed;
            cur = offDuration + postEndCastSec;
          }

          if (exportAudioCtx && mixDest && preparedTts.length > 0) {
            preparedTts.forEach((item) => {
              if (!item.triggered && cur >= item.ann.startTime) {
                item.triggered = true;
                try {
                  const srcNode = exportAudioCtx.createBufferSource();
                  srcNode.buffer = item.buffer;
                  srcNode.playbackRate.value = exportSpeed;
                  srcNode.connect(mixDest);
                  const remainingCastSec = Math.max(0.1, item.ann.endTime - cur + 0.25);
                  const playDur = Math.min(item.buffer.duration, remainingCastSec);
                  srcNode.start(0, 0, Math.max(0.05, playDur));
                  activeTtsNodes.push(srcNode);
                } catch (_) {}
              }
            });
          }

          // Keep painting every RAF frame (including through the tail hold) so captureStream(30)
          // continuously feeds frames and Asciinema's final DOM RAF has painted completely
          const displayTime = Math.min(targetTotalDur, cur);
          geom = drawTerminalFrameToCanvas(offHost, exportCtx, geom, computedFontFamily, symRasterizer);
          if (drawAnns) {
            try { drawAnns(exportCtx, geom.outW, geom.outH, displayTime); } catch (_) {}
          }

          if (typeof onProgress === 'function') {
            const pct = Math.min(99, Math.round((displayTime / Math.max(0.1, targetTotalDur)) * 100));
            onProgress(pct, displayTime, targetTotalDur);
          }

          if (playbackEnded && cur >= finalTargetCastTime) {
            stopRecorderCleanly();
            return;
          }
          rafId = requestAnimationFrame(renderLoop);
        };

        if (typeof onStatus === 'function') onStatus('Rendering terminal cast video...');
        recorder.start(100);
        Promise.resolve(offPlayer.play()).then(() => {
          if (aborted) return;
          playStartedPerfMs = performance.now();
          rafId = requestAnimationFrame(renderLoop);
        }).catch((err) => {
          if (!finished && !aborted) {
            finished = true;
            reject(err || new Error('Failed to play terminal cast for export'));
          }
        });
      });

      cleanup();
      if (signal) signal.removeEventListener('abort', onAbort);
      if (aborted) throw new Error('Export cancelled');
      if (typeof onProgress === 'function') onProgress(100, targetTotalDur, targetTotalDur);

      const activeBtn = activeId ? document.querySelector(`.rec-item[data-id="${CSS.escape(activeId)}"]`) : null;
      const stepTitle = activeBtn ? (activeBtn.getAttribute('data-title') || activeId) : (activeId || 'terminal_cast');
      const cleanBase = (filename || stepTitle || 'terminal_cast')
        .replace(/\.(webm|cast)$/i, '')
        .replace(/[^a-zA-Z0-9_.-]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'terminal_cast';

      if (mode === 'notebook') {
        if (typeof onStatus === 'function') onStatus('Uploading video to notebook...');
        const exportedDur = finalTargetCastTime / exportSpeed;
        const fd = new FormData();
        fd.append('video', webmBlob, `${cleanBase}.webm`);
        fd.append('title', (filename ? filename.replace(/\.(webm|cast)$/i, '') : stepTitle) || 'Terminal Cast');
        fd.append('duration', exportedDur.toFixed(2));
        fd.append('walkthrough', getActiveWalkthroughSlug());
        if (activeId) fd.append('after_id', activeId);

        const upResp = await fetch('/recordings/upload-video', { method: 'POST', body: fd });
        const upData = await upResp.json().catch(() => ({}));
        if (!upResp.ok || !upData.ok) {
          throw new Error(upData.error || `Upload failed (HTTP ${upResp.status})`);
        }
        window.location.href = `/demo?walkthrough=${encodeURIComponent(upData.walkthrough || getActiveWalkthroughSlug())}&recording=${encodeURIComponent(upData.id)}`;
        return upData;
      }

      const url = URL.createObjectURL(webmBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${cleanBase}.webm`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      return { ok: true, filename: `${cleanBase}.webm` };
    } catch (err) {
      cleanup();
      if (signal) signal.removeEventListener('abort', onAbort);
      throw err;
    }
  }

  window.CastLivePlayer = {
    mediaAdapter,
    loadStep,
    stop,
    exportVideo,
    isActive: () => !!activeId,
    getActiveId: () => activeId
  };
})();
