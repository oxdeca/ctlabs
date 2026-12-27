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

  window.CastLivePlayer = {
    mediaAdapter,
    loadStep,
    stop,
    isActive: () => !!activeId,
    getActiveId: () => activeId
  };
})();
