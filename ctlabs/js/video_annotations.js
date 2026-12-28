/**
 * -----------------------------------------------------------------------------
 * File        : ctlabs/js/video_annotations.js
 * Description : Timeline Video Annotations Engine for ctlabs Walkthroughs
 * License     : MIT License
 * -----------------------------------------------------------------------------
 */

(function() {
  'use strict';

  // State
  let currentRecordingId = null;
  let annotations = []; // Array of annotation objects
  let selectedId = null;
  let isEditMode = false;
  let activeTool = 'callout'; // select, callout, arrow, rect, badge, text
  let activeColor = '#38bdf8'; // sky blue default
  let activeFontSize = 13;
  let activeStrokeWidth = 4;
  let saveDebounceTimer = null;

  // Dragging state
  let isDragging = false;
  let dragTarget = null; // { annId, handle: 'move'|'resize'|'tip'|'start'|'end', startX, startY, origX, origY, origW, origH, origX2, origY2 }

  // Drawing new annotation state
  let isDrawingNew = false;
  let drawState = null; // { tool, startX, startY, startPctX, startPctY, currPctX, currPctY }
  let drawPreviewEl = null;
  let ignoreNextClick = false;

  // DOM elements cache
  let containerEl = null;
  let stageEl = null;
  let videoEl = null;
  let nativeVideoEl = null;
  let bindMediaEventsFn = null;
  let syncVolumeUIFn = null;
  let overlayEl = null;
  let svgEl = null;
  let domEl = null;
  let toolbarEl = null;
  let toggleBtnEl = null;
  let trayEl = null;
  let chipsEl = null;
  let tlStartBtnEl = null;
  let tlPlayBtnEl = null;
  let tlPlayIconEl = null;
  let tlBackBtnEl = null;
  let tlFwdBtnEl = null;
  let tlCurTimeEl = null;
  let tlDurTimeEl = null;
  let tlCountNumEl = null;
  let tlSelInfoEl = null;
  let tlSelLabelEl = null;
  let tlSelTimeEl = null;
  let tlRulerEl = null;
  let tlTrackEl = null;
  let tlLaneGuidesEl = null;
  let tlInnerEl = null;
  let tlProgressEl = null;
  let tlSegmentsEl = null;
  let tlContextMenuEl = null;
  let tlContextMenuAnnId = null;
  let tlPlayheadEl = null;
  let tlLanesBadgeEl = null;
  let tlLanesNumEl = null;
  let tlLaneUpBtnEl = null;
  let tlLaneDownBtnEl = null;
  let tlSelLaneNumEl = null;
  let tlAutoArrangeBtnEl = null;
  let tlToggleBtnEl = null;
  let tlCollapseBtnEl = null;
  let tlCollapseIconEl = null;
  let tlSettingsBtnEl = null;
  let tlSettingsMenuEl = null;
  let tlSettingTimelineCheckboxEl = null;
  let tlSettingAudioLaneCheckboxEl = null;
  let tlSettingTtsEnabledCheckboxEl = null;
  let tlSettingTtsCaptionsCheckboxEl = null;
  let tlTtsBtnEl = null;
  let tlCcBtnEl = null;
  let ttsBarEl = null;
  let ttsTextEl = null;
  let ttsVoiceEl = null;
  let ttsRateEl = null;
  let ttsCaptionEl = null;
  let ttsDuckEl = null;
  let ttsStatusEl = null;
  let ttsStart0BtnEl = null;
  let ttsTestBtnEl = null;
  let ttsFitBtnEl = null;
  let tlAudioLaneEl = null;
  let tlAudioCanvasEl = null;
  let tlAudioPlayheadEl = null;
  let audioWaveformCache = new Map();
  let audioWaveformLoadingId = null;

  // TTS Voiceover state & cache
  const DEFAULT_TTS_VOICE = 'kokoro:am_michael';
  const DEFAULT_TTS_RATE = '+0%';
  let ttsFallbackDefaultVoice = DEFAULT_TTS_VOICE;
  const ttsAudioCache = new Map(); // cacheKey -> Promise<{ bytes, audioBuf, duration, timings, key, contentType, engine }>
  const ttsDecodedBufferMap = new Map(); // cacheKey -> AudioBuffer
  const ttsDurationMap = new Map(); // cacheKey -> number (seconds)
  const ttsTimingsMap = new Map(); // cacheKey -> Array<[startSec, speechEndSec, pauseEndSec]>
  let ttsMeasureCtx = null;
  let ttsAudioCtx = null;
  const ttsActiveSources = new Map(); // annId -> { srcNode, key, duck, ctxStartTime, bufferOffset, playbackRate, bufferDuration }
  const ttsTriggeredIds = new Set();
  let ttsLastSyncTime = -1;
  let ttsPreDuckVolume = null;
  let ttsPreviewAudio = null;
  let ttsPreviewUrl = null;
  let ttsPlayPreloadToken = 0;
  let ttsAutoMeasureTimer = null;
  let ttsMeasuringKey = null;
  let tlScrollEl = null;
  let tlZoomInnerEl = null;
  let tlZoomOutBtnEl = null;
  let tlZoomInBtnEl = null;
  let tlZoomLabelEl = null;
  let tlZoomGroupEl = null;
  let tlFollowBtnEl = null;
  let tlSpeedDownBtnEl = null;
  let tlSpeedUpBtnEl = null;
  let tlSpeedLabelEl = null;
  let tlSpeedGroupEl = null;
  let tlSpeedTextEl = null;
  let tlSpeedIconEl = null;
  let tlVolBtnEl = null;
  let tlVolIconEl = null;
  let tlFsBtnEl = null;
  let tlFsIconEl = null;
  let timelineZoom = 1;
  let playbackSpeed = 1;
  let playheadRafId = null;
  let propsEl = null;
  let startInputEl = null;
  let endInputEl = null;
  let textInputEl = null;
  let stepLinkEl = null;
  let fontSizeEl = null;
  let badgeWrapEl = null;
  let badgeValEl = null;
  let saveBtnEl = null;

  // Colors
  const COLOR_PALETTE = ['#38bdf8', '#10b981', '#f59e0b', '#ef4444', '#a855f7'];

  // Helper: Toast
  let toastHideTimer = null;
  function showToast(message, icon = 'fas fa-check-circle', color = '#10b981', durationMs = 2200) {
    if (toastHideTimer) {
      clearTimeout(toastHideTimer);
      toastHideTimer = null;
    }
    const existing = document.querySelector('.video-ann-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'video-ann-toast';
    toast.style.cssText = 'position: absolute; top: 16px; left: 50%; transform: translateX(-50%); background: rgba(15,23,42,0.95); border: 1px solid #334155; color: #f8fafc; padding: 6px 14px; border-radius: 6px; font-size: 0.82em; font-weight: 500; display: flex; align-items: center; gap: 8px; box-shadow: 0 8px 24px rgba(0,0,0,0.6); z-index: 100; transition: opacity 0.2s; pointer-events: none; max-width: 88%; text-align: left;';
    toast.innerHTML = `<i class="${icon}" style="color: ${color}; flex-shrink: 0;"></i><span>${message}</span>`;
    if (stageEl) {
      stageEl.appendChild(toast);
      toastHideTimer = setTimeout(() => {
        toastHideTimer = null;
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 250);
      }, durationMs);
    }
  }

  // Format seconds to mm:ss or mm:ss.s
  function formatTime(sec, showDecimal = false) {
    if (isNaN(sec) || sec === null || sec === undefined) return '00:00';
    const s = Math.max(0, parseFloat(sec));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    if (showDecimal) {
      return `${mins.toString().padStart(2, '0')}:${secs.toFixed(1).padStart(4, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${Math.floor(secs).toString().padStart(2, '0')}`;
  }

  // Format seconds to mm:ss.mmm (millisecond precision)
  function formatTimeMs(sec) {
    if (isNaN(sec) || sec === null || sec === undefined) return '00:00.000';
    const s = Math.max(0, parseFloat(sec));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toFixed(3).padStart(6, '0')}`;
  }

  // Parse mm:ss or ss.s to seconds
  function parseTime(str) {
    if (!str) return 0;
    const clean = str.trim();
    if (clean.includes(':')) {
      const parts = clean.split(':');
      const m = parseFloat(parts[0]) || 0;
      const s = parseFloat(parts[1]) || 0;
      return Math.max(0, m * 60 + s);
    }
    return Math.max(0, parseFloat(clean) || 0);
  }

  function hexToRgba(hex, alpha = 1) {
    let c = hex.replace('#', '');
    if (c.length === 3) c = c.split('').map(x => x + x).join('');
    const num = parseInt(c, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  // ---- TTS Voiceover Preferences, Synthesis Cache & Synchronized Playback ----
  function isTtsEnabled() {
    try { return localStorage.getItem('ctlabs_video_tts_enabled') !== 'false'; } catch (_) { return true; }
  }

  function isTtsCaptionsEnabled() {
    try { return localStorage.getItem('ctlabs_video_tts_captions') !== 'false'; } catch (_) { return true; }
  }

  function getDefaultTtsVoice() {
    try {
      const saved = localStorage.getItem('ctlabs_video_tts_voice');
      if (saved) return saved;
    } catch (_) {}
    return ttsFallbackDefaultVoice || DEFAULT_TTS_VOICE;
  }

  function getDefaultTtsRate() {
    try {
      const saved = localStorage.getItem('ctlabs_video_tts_rate');
      if (saved) return saved;
    } catch (_) {}
    return DEFAULT_TTS_RATE;
  }

  function getTtsCacheKey(text, voice, rate) {
    return `${voice || getDefaultTtsVoice()}|${rate || getDefaultTtsRate()}|${String(text || '').trim()}`;
  }

  function ensureTtsAudioContext() {
    const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtxClass) return null;
    if (!ttsAudioCtx || ttsAudioCtx.state === 'closed') {
      ttsAudioCtx = new AudioCtxClass();
    }
    if (ttsAudioCtx.state === 'suspended') {
      ttsAudioCtx.resume().catch(() => {});
    }
    return ttsAudioCtx;
  }

  function decodeAudioBufferFromBytes(arrayBuffer) {
    const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtxClass) return Promise.resolve(null);
    const ctx = ensureTtsAudioContext();
    if (!ctx) return Promise.resolve(null);
    return ctx.decodeAudioData(arrayBuffer.slice(0))
      .then(buf => (buf && isFinite(buf.duration)) ? buf : null)
      .catch(() => null);
  }

  function getKnownTtsDuration(ann) {
    if (!ann || ann.type !== 'tts') return 0;
    const text = String(ann.text || '').trim();
    if (!text) return 0;
    const key = getTtsCacheKey(text, ann.voice || getDefaultTtsVoice(), ann.rate || getDefaultTtsRate());
    const mapped = ttsDurationMap.get(key);
    if (mapped && isFinite(mapped) && mapped > 0) return mapped;
    if (ann.audioDuration > 0 && (!ann.audioDurationKey || ann.audioDurationKey === key)) {
      return ann.audioDuration;
    }
    return 0;
  }

  function parseTtsRateFactor(rateStr) {
    const m = String(rateStr || '+0%').trim().match(/^([+-]?\d+(?:\.\d+)?)%$/);
    if (m) {
      return Math.max(0.6, Math.min(1.6, 1 + parseFloat(m[1]) / 100));
    }
    const f = parseFloat(rateStr);
    if (isFinite(f) && f > 0.3 && f < 2.5) return f;
    return 1.0;
  }

  function estimateTtsDurationSec(text, rate) {
    const raw = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!raw) return 0;

    let syls = 0;
    let pauses = 0;
    let punct = 0;
    const paras = raw.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
    paras.forEach((para, pi) => {
      const lines = para.split('\n').map(l => l.trim()).filter(Boolean);
      lines.forEach((line, li) => {
        const sents = splitTtsLineIntoSentences(line);
        sents.forEach((sent, si) => {
          const words = sent.split(/\s+/).filter(Boolean);
          words.forEach((w) => {
            syls += estimateTtsWordSyllables(w);
            if (/[,;:]$/.test(w)) punct += 0.16;
            if (/^[\(\[\{]/.test(w) || /[\)\]\}]/.test(w)) punct += 0.10;
          });
          const isLastSent = (si === sents.length - 1);
          const isLastLine = (li === lines.length - 1);
          const isLastPara = (pi === paras.length - 1);
          if (!(isLastSent && isLastLine && isLastPara)) {
            pauses += isLastSent ? (isLastLine ? 0.62 : 0.36) : 0.25;
          }
        });
      });
    });

    const speed = parseTtsRateFactor(rate || getDefaultTtsRate());
    // Empirically calibrated against Kokoro-82M (real speech + exact pause durations)
    return Math.max(0.5, (syls * 0.225 + punct + pauses + 0.35) / speed);
  }

  function cancelTtsAutoMeasure() {
    if (ttsAutoMeasureTimer) {
      clearTimeout(ttsAutoMeasureTimer);
      ttsAutoMeasureTimer = null;
    }
    ttsMeasuringKey = null;
  }

  function scheduleTtsAutoMeasure(ann, delayMs = 1100) {
    if (ttsAutoMeasureTimer) {
      clearTimeout(ttsAutoMeasureTimer);
      ttsAutoMeasureTimer = null;
    }
    if (!ann || ann.type !== 'tts') {
      ttsMeasuringKey = null;
      return;
    }
    const text = String(ann.text || '').trim();
    if (!text) {
      ttsMeasuringKey = null;
      if (selectedId === ann.id) updateTtsStatusUI(ann);
      return;
    }
    const voice = ann.voice || getDefaultTtsVoice();
    const rate = ann.rate || getDefaultTtsRate();
    const key = getTtsCacheKey(text, voice, rate);
    const cachedDur = ttsDurationMap.get(key);
    if (cachedDur && cachedDur > 0) {
      ttsMeasuringKey = null;
      ann.audioDuration = Math.round(cachedDur * 100) / 100;
      ann.audioDurationKey = key;
      lastTimelineKey = '';
      if (selectedId === ann.id) updateTtsStatusUI(ann);
      renderTimeline(videoEl ? (videoEl.currentTime || 0) : 0);
      return;
    }

    const annId = ann.id;
    const recId = currentRecordingId;
    ttsAutoMeasureTimer = setTimeout(() => {
      ttsAutoMeasureTimer = null;
      if (currentRecordingId !== recId) return;
      const latest = annotations.find(a => a.id === annId);
      if (!latest || latest.type !== 'tts') return;
      const curKey = getTtsCacheKey(latest.text, latest.voice || getDefaultTtsVoice(), latest.rate || getDefaultTtsRate());
      if (curKey !== key) return;

      ttsMeasuringKey = key;
      if (selectedId === annId) updateTtsStatusUI(latest);

      fetchTtsClip(latest.text, latest.voice || getDefaultTtsVoice(), latest.rate || getDefaultTtsRate())
        .then((clip) => {
          if (ttsMeasuringKey === key) ttsMeasuringKey = null;
          if (currentRecordingId !== recId) return;
          const curAnn = annotations.find(a => a.id === annId);
          if (!curAnn || curAnn.type !== 'tts') return;
          const stillKey = getTtsCacheKey(curAnn.text, curAnn.voice || getDefaultTtsVoice(), curAnn.rate || getDefaultTtsRate());
          if (stillKey !== key) return;

          if (clip && clip.duration > 0) {
            curAnn.audioDuration = Math.round(clip.duration * 100) / 100;
            curAnn.audioDurationKey = key;
            scheduleAutosave();
          }
          lastTimelineKey = '';
          const curTime = videoEl ? (videoEl.currentTime || 0) : 0;
          renderTimeline(curTime);
          updateTtsCaptionHighlights(curTime);
          if (selectedId === annId) updateTtsStatusUI(curAnn);
        })
        .catch(() => {
          if (ttsMeasuringKey === key) ttsMeasuringKey = null;
          const curAnn = annotations.find(a => a.id === annId);
          if (curAnn && selectedId === annId) updateTtsStatusUI(curAnn);
        });
    }, delayMs);
  }

  function getTtsFitMetrics(ann) {
    const vDur = getVideoDuration();
    const startTime = Math.max(0, Number(ann && ann.startTime) || 0);
    const endTime = Math.max(startTime, Number(ann && ann.endTime) || startTime);
    const remainingMedia = Math.max(0, vDur - startTime);
    const slotDur = Math.max(0, endTime - startTime);
    const knownDur = getKnownTtsDuration(ann);
    const estDur = knownDur > 0 ? knownDur : estimateTtsDurationSec(ann && ann.text, ann && ann.rate);
    const effectiveDur = knownDur > 0 ? knownDur : estDur;
    const isEstimate = !(knownDur > 0);
    const overflowMedia = effectiveDur - remainingMedia;
    const overflowSlot = effectiveDur - slotDur;
    return { vDur, startTime, endTime, remainingMedia, slotDur, knownDur, estDur, effectiveDur, isEstimate, overflowMedia, overflowSlot };
  }

  function updateTtsStatusUI(ann) {
    if (!ttsStatusEl && !ttsStart0BtnEl) return;
    const text = ann && ann.type === 'tts' ? String(ann.text || '').trim() : '';
    if (!text) {
      if (ttsStatusEl) ttsStatusEl.style.display = 'none';
      if (ttsStart0BtnEl) ttsStart0BtnEl.style.display = 'none';
      return;
    }

    const m = getTtsFitMetrics(ann);
    const curKey = getTtsCacheKey(text, ann.voice || getDefaultTtsVoice(), ann.rate || getDefaultTtsRate());
    const isMeasuring = m.isEstimate && ttsMeasuringKey === curKey;
    const durLabel = isMeasuring ? 'measuring...' : (m.isEstimate ? `~${m.effectiveDur.toFixed(1)}s est.` : `${m.effectiveDur.toFixed(1)}s`);
    const clipScope = m.startTime < 0.05 ? `${m.vDur.toFixed(1)}s clip` : `${m.remainingMedia.toFixed(1)}s left`;

    if (ttsStatusEl) {
      ttsStatusEl.style.display = 'inline-flex';
      if (isMeasuring) {
        ttsStatusEl.style.background = 'rgba(168, 85, 247, 0.14)';
        ttsStatusEl.style.border = '1px solid rgba(192, 132, 252, 0.45)';
        ttsStatusEl.style.color = '#d8b4fe';
        ttsStatusEl.innerHTML = `<i class="fas fa-spinner fa-spin"></i> <span>Measuring (~${m.effectiveDur.toFixed(1)}s)...</span>`;
        ttsStatusEl.title = 'Synthesizing audio in background to measure exact duration...';
      } else if (m.overflowMedia > 0.15) {
        const overStr = `+${m.overflowMedia.toFixed(1)}s`;
        const isHard = !m.isEstimate;
        ttsStatusEl.style.background = isHard ? 'rgba(239, 68, 68, 0.18)' : 'rgba(245, 158, 11, 0.16)';
        ttsStatusEl.style.border = isHard ? '1px solid rgba(248, 113, 113, 0.65)' : '1px solid rgba(251, 191, 36, 0.55)';
        ttsStatusEl.style.color = isHard ? '#fca5a5' : '#fcd34d';
        ttsStatusEl.innerHTML = `<i class="fas fa-exclamation-triangle"></i> <span>${durLabel} &gt; ${clipScope} (${overStr} cut off)</span>`;
        ttsStatusEl.title = `TTS audio (${durLabel}) exceeds remaining clip duration (${m.remainingMedia.toFixed(1)}s of ${m.vDur.toFixed(1)}s total) by ${m.overflowMedia.toFixed(1)}s and will be cut off at the end. Shorten narration, increase speech rate, or move start time earlier.`;
      } else if (m.overflowSlot > 0.2) {
        ttsStatusEl.style.background = 'rgba(245, 158, 11, 0.16)';
        ttsStatusEl.style.border = '1px solid rgba(251, 191, 36, 0.55)';
        ttsStatusEl.style.color = '#fcd34d';
        ttsStatusEl.innerHTML = `<i class="fas fa-exclamation-circle"></i> <span>${durLabel} &gt; ${m.slotDur.toFixed(1)}s seg · Fit</span>`;
        ttsStatusEl.title = `TTS audio (${durLabel}) is longer than the current timeline segment (${m.slotDur.toFixed(1)}s). Click Fit to expand the segment to match the audio.`;
      } else {
        ttsStatusEl.style.background = m.isEstimate ? 'rgba(100, 116, 139, 0.16)' : 'rgba(16, 185, 129, 0.14)';
        ttsStatusEl.style.border = m.isEstimate ? '1px solid rgba(100, 116, 139, 0.4)' : '1px solid rgba(52, 211, 153, 0.45)';
        ttsStatusEl.style.color = m.isEstimate ? '#94a3b8' : '#6ee7b7';
        const icon = m.isEstimate ? 'fas fa-clock' : 'fas fa-check-circle';
        ttsStatusEl.innerHTML = `<i class="${icon}"></i> <span>${durLabel} / ${clipScope}</span>`;
        ttsStatusEl.title = m.isEstimate
          ? `Estimated speech duration ${durLabel} (fits within ${clipScope}). Click Test & Fit or Fit for exact audio length.`
          : `Exact synthesized audio duration ${durLabel} fits within ${clipScope}.`;
      }
    }

    if (ttsStart0BtnEl) {
      const canMoveEarlier = m.overflowMedia > 0.15 && m.startTime > 0.15;
      ttsStart0BtnEl.style.display = canMoveEarlier ? 'inline-flex' : 'none';
      if (canMoveEarlier) {
        const targetStart = Math.max(0, Math.floor((m.vDur - m.effectiveDur - 0.15) * 10) / 10);
        ttsStart0BtnEl.title = targetStart <= 0.05
          ? `Move TTS start from ${formatTime(m.startTime, true)} to 00:00.0`
          : `Move TTS start from ${formatTime(m.startTime, true)} to ${formatTime(targetStart, true)} so full audio fits`;
      }
    }
  }

  function fetchTtsClip(text, voice, rate) {
    const cleanText = String(text || '').trim();
    if (!cleanText) return Promise.reject(new Error('Narration text is empty'));
    const v = voice || getDefaultTtsVoice();
    const r = rate || getDefaultTtsRate();
    const key = getTtsCacheKey(cleanText, v, r);
    if (ttsAudioCache.has(key)) {
      return ttsAudioCache.get(key);
    }

    const p = fetch('/recordings/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleanText, voice: v, rate: r })
    })
      .then(async (resp) => {
        if (!resp.ok) {
          let msg = `TTS HTTP ${resp.status}`;
          try {
            const j = await resp.json();
            if (j && j.error) msg = j.error;
          } catch (_) {}
          throw new Error(msg);
        }
        const bytes = await resp.arrayBuffer();
        const contentType = resp.headers.get('Content-Type') || (v.startsWith('kokoro:') ? 'audio/wav' : 'audio/mpeg');
        const engine = resp.headers.get('X-TTS-Engine') || '';
        const hdrDur = parseFloat(resp.headers.get('X-TTS-Duration') || '0');
        let timings = null;
        const hdrTimings = resp.headers.get('X-TTS-Timings');
        if (hdrTimings) {
          try {
            const parsed = JSON.parse(hdrTimings);
            if (Array.isArray(parsed) && parsed.length > 0) timings = parsed;
          } catch (_) {}
        }
        const audioBuf = await decodeAudioBufferFromBytes(bytes);
        const duration = (audioBuf && audioBuf.duration > 0)
          ? audioBuf.duration
          : ((isFinite(hdrDur) && hdrDur > 0) ? hdrDur : 0);
        if (audioBuf) ttsDecodedBufferMap.set(key, audioBuf);
        if (duration > 0) ttsDurationMap.set(key, duration);
        if (timings) ttsTimingsMap.set(key, timings);
        return { bytes, audioBuf, duration, timings, key, contentType, engine };
      })
      .catch((err) => {
        ttsAudioCache.delete(key);
        throw err;
      });

    ttsAudioCache.set(key, p);
    return p;
  }

  function prefetchTtsAnnotations() {
    if (!isTtsEnabled()) return;
    const recIdAtStart = currentRecordingId;
    const ttsAnns = annotations.filter(a => a.type === 'tts' && String(a.text || '').trim().length > 0);
    ttsAnns.forEach((ann) => {
      fetchTtsClip(ann.text, ann.voice || getDefaultTtsVoice(), ann.rate || getDefaultTtsRate())
        .then(() => {
          if (currentRecordingId !== recIdAtStart) return;
          lastTimelineKey = '';
          const curTime = videoEl ? (videoEl.currentTime || 0) : 0;
          renderTimeline(curTime);
          updateTtsCaptionHighlights(curTime);
          if (selectedId === ann.id) updateTtsStatusUI(ann);
        })
        .catch(() => {});
    });
  }

  function stopTtsPreview() {
    if (ttsPreviewAudio) {
      try { ttsPreviewAudio.pause(); } catch (_) {}
      ttsPreviewAudio = null;
    }
    if (ttsPreviewUrl) {
      try { URL.revokeObjectURL(ttsPreviewUrl); } catch (_) {}
      ttsPreviewUrl = null;
    }
  }

  function updateVideoDucking() {
    if (!videoEl || (nativeVideoEl && videoEl !== nativeVideoEl)) return;
    let shouldDuck = false;
    ttsActiveSources.forEach((entry) => {
      if (entry && entry.duck) shouldDuck = true;
    });
    if (shouldDuck && !videoEl.paused && !videoEl.muted) {
      if (ttsPreDuckVolume === null) {
        ttsPreDuckVolume = typeof videoEl.volume === 'number' ? videoEl.volume : 1;
      }
      const ducked = Math.min(ttsPreDuckVolume, 0.2);
      if (Math.abs(videoEl.volume - ducked) > 0.01) {
        try { videoEl.volume = ducked; } catch (_) {}
      }
    } else if (ttsPreDuckVolume !== null) {
      const restore = ttsPreDuckVolume;
      ttsPreDuckVolume = null;
      try { videoEl.volume = restore; } catch (_) {}
    }
  }

  function stopAllTtsPlayback(clearTriggers = true) {
    ttsActiveSources.forEach((entry) => {
      try { entry.srcNode.onended = null; } catch (_) {}
      try { entry.srcNode.stop(); } catch (_) {}
      try { entry.srcNode.disconnect(); } catch (_) {}
    });
    ttsActiveSources.clear();
    if (clearTriggers) {
      ttsTriggeredIds.clear();
      ttsLastSyncTime = -1;
    }
    updateVideoDucking();
  }

  function rebaseTtsSourceRate(entry, newRate) {
    if (!entry || !ttsAudioCtx) return;
    const nowCtx = ttsAudioCtx.currentTime;
    const elapsed = Math.max(0, nowCtx - entry.ctxStartTime);
    entry.bufferOffset = entry.bufferOffset + elapsed * entry.playbackRate;
    entry.ctxStartTime = nowCtx;
    entry.playbackRate = newRate;
    if (entry.srcNode && entry.srcNode.playbackRate) {
      try { entry.srcNode.playbackRate.value = newRate; } catch (_) {}
    }
  }

  function startTtsBufferNode(latestAnn, clipKey, audioBuf) {
    if (!audioBuf || !videoEl || videoEl.paused || videoEl.ended || videoEl.muted || !isTtsEnabled()) {
      return false;
    }
    const nowT = videoEl.currentTime || 0;
    if (nowT < latestAnn.startTime - 0.1 || nowT > latestAnn.endTime - 0.04) {
      return false;
    }
    const ctx = ensureTtsAudioContext();
    if (!ctx) return false;

    const offset = Math.max(0, nowT - latestAnn.startTime);
    if (offset >= audioBuf.duration - 0.05) return false;

    const rateNow = (typeof videoEl.playbackRate === 'number' && videoEl.playbackRate > 0) ? videoEl.playbackRate : 1;
    const srcNode = ctx.createBufferSource();
    srcNode.buffer = audioBuf;
    srcNode.playbackRate.value = rateNow;
    srcNode.connect(ctx.destination);

    const entry = {
      srcNode,
      key: clipKey,
      duck: latestAnn.duckVideo !== false,
      ctxStartTime: ctx.currentTime,
      bufferOffset: offset,
      playbackRate: rateNow,
      bufferDuration: audioBuf.duration
    };
    ttsActiveSources.set(latestAnn.id, entry);
    srcNode.onended = () => {
      if (ttsActiveSources.get(latestAnn.id) === entry) {
        ttsActiveSources.delete(latestAnn.id);
        updateVideoDucking();
      }
    };
    srcNode.start(0, offset);
    updateVideoDucking();
    return true;
  }

  function syncTtsPlayback() {
    if (!videoEl || videoEl.paused || videoEl.ended || videoEl.muted || !isTtsEnabled()) {
      if (ttsActiveSources.size > 0 || ttsPreDuckVolume !== null) {
        stopAllTtsPlayback(true);
      }
      return;
    }

    const curTime = videoEl.currentTime || 0;
    const rateNow = (typeof videoEl.playbackRate === 'number' && videoEl.playbackRate > 0) ? videoEl.playbackRate : 1;

    // Reset triggers on backward seek or large forward jump
    if (ttsLastSyncTime >= 0 && (curTime < ttsLastSyncTime - 0.12 || curTime - ttsLastSyncTime > 0.65)) {
      stopAllTtsPlayback(true);
    }
    ttsLastSyncTime = curTime;

    // Clear trigger flags for clips whose startTime is now ahead of playhead
    const byId = new Map();
    annotations.forEach(a => byId.set(a.id, a));

    for (const id of Array.from(ttsTriggeredIds)) {
      const ann = byId.get(id);
      if (!ann || curTime < ann.startTime - 0.1 || curTime > ann.endTime + 0.25) {
        ttsTriggeredIds.delete(id);
      }
    }

    // Stop any playing source whose annotation disappeared, changed, or left active range
    for (const [id, entry] of Array.from(ttsActiveSources.entries())) {
      const ann = byId.get(id);
      const expectedKey = ann ? getTtsCacheKey(ann.text, ann.voice, ann.rate) : '';
      if (!ann || ann.type !== 'tts' || expectedKey !== entry.key || curTime < ann.startTime - 0.15 || curTime > ann.endTime + 0.15) {
        try { entry.srcNode.onended = null; } catch (_) {}
        try { entry.srcNode.stop(); } catch (_) {}
        try { entry.srcNode.disconnect(); } catch (_) {}
        ttsActiveSources.delete(id);
      } else if (Math.abs(entry.playbackRate - rateNow) > 0.01) {
        rebaseTtsSourceRate(entry, rateNow);
      }
    }

    // Launch any newly active TTS annotation clips
    const activeTts = annotations.filter(a =>
      a.type === 'tts' &&
      String(a.text || '').trim().length > 0 &&
      curTime >= a.startTime &&
      curTime < a.endTime - 0.04
    );

    activeTts.forEach((ann) => {
      if (ttsActiveSources.has(ann.id) || ttsTriggeredIds.has(ann.id)) return;
      ttsTriggeredIds.add(ann.id);
      const voice = ann.voice || getDefaultTtsVoice();
      const rate = ann.rate || getDefaultTtsRate();
      const clipKey = getTtsCacheKey(ann.text, voice, rate);

      // Fast synchronous start when AudioBuffer is already decoded (0ms drift!)
      const cachedBuf = ttsDecodedBufferMap.get(clipKey);
      if (cachedBuf) {
        if (!startTtsBufferNode(ann, clipKey, cachedBuf)) {
          ttsTriggeredIds.delete(ann.id);
        }
        return;
      }

      const recIdAtStart = currentRecordingId;
      fetchTtsClip(ann.text, voice, rate)
        .then(async (clip) => {
          if (currentRecordingId !== recIdAtStart) return;
          const latestAnn = annotations.find(a => a.id === ann.id);
          if (!latestAnn || getTtsCacheKey(latestAnn.text, latestAnn.voice, latestAnn.rate) !== clipKey) {
            ttsTriggeredIds.delete(ann.id);
            return;
          }
          const audioBuf = clip.audioBuf || ttsDecodedBufferMap.get(clipKey) || await decodeAudioBufferFromBytes(clip.bytes);
          if (audioBuf) ttsDecodedBufferMap.set(clipKey, audioBuf);
          if (!startTtsBufferNode(latestAnn, clipKey, audioBuf)) {
            ttsTriggeredIds.delete(ann.id);
          }
        })
        .catch(() => {
          ttsTriggeredIds.delete(ann.id);
        });
    });

    updateVideoDucking();
  }

  function updateTtsTimelineButtonsUI() {
    const hasTts = annotations.some(a => a.type === 'tts');
    const ttsOn = isTtsEnabled();
    const ccOn = isTtsCaptionsEnabled();

    if (tlSettingTtsEnabledCheckboxEl) tlSettingTtsEnabledCheckboxEl.checked = ttsOn;
    if (tlSettingTtsCaptionsCheckboxEl) tlSettingTtsCaptionsCheckboxEl.checked = ccOn;

    if (tlTtsBtnEl) {
      tlTtsBtnEl.style.display = hasTts ? 'inline-flex' : 'none';
      tlTtsBtnEl.style.color = ttsOn ? '#d8b4fe' : '#64748b';
      tlTtsBtnEl.style.borderColor = ttsOn ? 'rgba(168, 85, 247, 0.45)' : '#334155';
      tlTtsBtnEl.style.background = ttsOn ? 'rgba(168, 85, 247, 0.15)' : '#1e293b';
      tlTtsBtnEl.title = ttsOn ? 'TTS Voiceover ON — Click to mute TTS narration' : 'TTS Voiceover OFF — Click to enable TTS narration';
    }
    if (tlCcBtnEl) {
      tlCcBtnEl.style.display = hasTts ? 'inline-flex' : 'none';
      tlCcBtnEl.style.color = ccOn ? '#38bdf8' : '#64748b';
      tlCcBtnEl.style.borderColor = ccOn ? 'rgba(56, 189, 248, 0.45)' : '#334155';
      tlCcBtnEl.style.background = ccOn ? 'rgba(56, 189, 248, 0.15)' : '#1e293b';
      tlCcBtnEl.title = ccOn ? 'TTS Subtitles ON — Click to hide captions' : 'TTS Subtitles OFF — Click to show captions';
    }
  }

  async function fitTtsAnnotationDuration(ann, { playPreview = false } = {}) {
    if (!ann || ann.type !== 'tts') return false;
    const text = String(ann.text || '').trim();
    if (!text) {
      showToast('Enter narration text first', 'fas fa-exclamation-circle', '#f59e0b');
      return false;
    }
    const voice = ann.voice || getDefaultTtsVoice();
    const rate = ann.rate || getDefaultTtsRate();
    cancelTtsAutoMeasure();
    stopTtsPreview();

    try {
      const clip = await fetchTtsClip(text, voice, rate);
      let overflowMedia = 0;
      let remainingMedia = 0;
      if (clip.duration > 0) {
        ann.audioDuration = Math.round(clip.duration * 100) / 100;
        ann.audioDurationKey = clip.key;
        const vDur = getVideoDuration();
        remainingMedia = Math.max(0, vDur - ann.startTime);
        overflowMedia = clip.duration - remainingMedia;
        const targetEnd = Math.round((ann.startTime + Math.max(0.6, clip.duration + 0.15)) * 10) / 10;
        ann.endTime = (vDur > 0 && vDur > ann.startTime + 0.5) ? Math.min(vDur, targetEnd) : targetEnd;
        resolveLaneCollision(ann);
        lastTimelineKey = '';
        render(true);
        scheduleAutosave();
      }
      if (playPreview) {
        const blob = new Blob([clip.bytes], { type: clip.contentType || (voice.startsWith('kokoro:') ? 'audio/wav' : 'audio/mpeg') });
        ttsPreviewUrl = URL.createObjectURL(blob);
        ttsPreviewAudio = new Audio(ttsPreviewUrl);
        ttsPreviewAudio.onended = () => stopTtsPreview();
        await ttsPreviewAudio.play();
      }
      const engineTag = clip.engine ? ` \u00B7 ${clip.engine}` : '';
      if (clip.duration > 0 && remainingMedia > 0 && overflowMedia > 0.15) {
        showToast(
          `Audio (${clip.duration.toFixed(1)}s) is +${overflowMedia.toFixed(1)}s longer than remaining clip (${remainingMedia.toFixed(1)}s) — will cut off at end!`,
          'fas fa-exclamation-triangle',
          '#f59e0b',
          4600
        );
      } else {
        showToast(`TTS ready (${clip.duration > 0 ? clip.duration.toFixed(1) + 's' : 'synthesized'}${engineTag})`, 'fas fa-microphone-alt', '#c084fc');
      }
      return true;
    } catch (err) {
      showToast(`TTS error: ${err.message || 'failed'}`, 'fas fa-exclamation-triangle', '#ef4444', 3500);
      return false;
    }
  }

  // Calculate and align overlay bounds with the video's active content rectangle
  let lastOverlayRectKey = '';
  function updateOverlayBounds() {
    if (!stageEl || !videoEl || !overlayEl) return;
    const sw = stageEl.clientWidth;
    const sh = stageEl.clientHeight;
    if (!sw || !sh) return;

    let rw, rh, rx, ry;
    const customRect = (typeof videoEl.getContentRect === 'function')
      ? videoEl.getContentRect(stageEl.getBoundingClientRect())
      : null;

    if (customRect && customRect.width > 10 && customRect.height > 10) {
      rx = customRect.left;
      ry = customRect.top;
      rw = customRect.width;
      rh = customRect.height;
    } else {
      const vw = videoEl.videoWidth || sw;
      const vh = videoEl.videoHeight || sh;
      const stageRatio = sw / sh;
      const videoRatio = vw / vh;

      if (stageRatio > videoRatio) {
        // Pillarbox (black bars left and right)
        rh = sh;
        rw = rh * videoRatio;
        ry = 0;
        rx = (sw - rw) / 2;
      } else {
        // Letterbox (black bars top and bottom)
        rw = sw;
        rh = rw / videoRatio;
        rx = 0;
        ry = (sh - rh) / 2;
      }
    }

    const rLeft = Math.round(rx);
    const rTop = Math.round(ry);
    const rWidth = Math.round(rw);
    const rHeight = Math.round(rh);
    const key = `${rLeft}|${rTop}|${rWidth}|${rHeight}`;
    if (key === lastOverlayRectKey) return;
    lastOverlayRectKey = key;

    overlayEl.style.left = `${rLeft}px`;
    overlayEl.style.top = `${rTop}px`;
    overlayEl.style.width = `${rWidth}px`;
    overlayEl.style.height = `${rHeight}px`;
  }

  function isStageBackgroundTarget(target) {
    if (!target) return false;
    if (target === stageEl || target === videoEl || target === overlayEl || target === domEl || target === svgEl) {
      return true;
    }
    if (target.id === 'wb-live-canvas' || target.id === 'cast-live-mount') return true;
    if (typeof target.closest === 'function' && target.closest('#cast-live-mount')) return true;
    return false;
  }

  // Convert mouse client coordinates to percentage within the active video overlay
  function getOverlayPctCoords(clientX, clientY) {
    if (!overlayEl) return { x: 50, y: 50 };
    const rect = overlayEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: 50, y: 50 };
    const pctX = Math.max(0, Math.min(100, parseFloat((((clientX - rect.left) / rect.width) * 100).toFixed(1))));
    const pctY = Math.max(0, Math.min(100, parseFloat((((clientY - rect.top) / rect.height) * 100).toFixed(1))));
    return { x: pctX, y: pctY };
  }

  // Helper: Retrieve Walkthrough Step Info
  function getStepInfo(stepId) {
    if (!stepId) return { label: 'Step', shortLabel: 'Step', stepNum: '', title: '' };
    const btn = document.querySelector(`.rec-item[data-id="${CSS.escape(stepId)}"]`);
    if (!btn) return { label: stepId, shortLabel: stepId, stepNum: '', title: stepId };
    const stepNum = btn.getAttribute('data-step') || '';
    const title = btn.getAttribute('data-title') || stepId;
    const shortLabel = stepNum ? `#${stepNum}` : (title.length > 12 ? title.substring(0, 10) + '..' : title);
    const label = stepNum ? `Step #${stepNum}: ${title}` : title;
    return { label, shortLabel, stepNum, title };
  }

  // Helper: Jump to Walkthrough Step
  function jumpToStep(stepId) {
    if (!stepId) return;
    const targetBtn = document.querySelector(`.rec-item[data-id="${CSS.escape(stepId)}"]`);
    if (!targetBtn) {
      showToast(`Step not found in current walkthrough`, 'fas fa-exclamation-triangle', '#ef4444');
      return;
    }
    if (videoEl && !videoEl.paused) {
      videoEl.pause();
    }
    const info = getStepInfo(stepId);
    showToast(`Navigating to ${info.label}...`, 'fas fa-arrow-right', '#38bdf8');
    if (typeof window.selectRecording === 'function') {
      window.selectRecording(targetBtn, true);
    } else {
      targetBtn.click();
    }
    targetBtn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  // Main Render Cycle
  let lastActiveKey = '';

  function render(force = false) {
    updateOverlayBounds();
    if (!overlayEl || !svgEl || !domEl) return;

    const curTime = videoEl ? videoEl.currentTime : 0;
    const hasAnnotations = annotations.length > 0;

    // Update video timeline track
    renderTimeline(curTime);

    // Identify which annotations are active at current timestamp
    const activeAnns = annotations.filter((ann) => {
      const inRange = curTime >= ann.startTime && curTime <= ann.endTime;
      const isSelected = ann.id === selectedId;
      return isEditMode ? (inRange || isSelected) : inRange;
    });

    const activeKey = `${isEditMode ? '1' : '0'}|${isTtsCaptionsEnabled() ? '1' : '0'}|${selectedId || ''}|` + 
      activeAnns.map(a => `${a.id}:${a.x}:${a.y}:${a.x2 !== undefined ? a.x2 : ''}:${a.y2 !== undefined ? a.y2 : ''}:${a.w}:${a.h}:${a.color}:${a.title || ''}:${a.text}:${a.fontSize || 13}:${a.strokeWidth || 4}:${a.badge || ''}:${a.targetStepId || ''}:${a.showCaption !== false ? '1' : '0'}:${a.voice || ''}:${a.rate || ''}:${a.duckVideo !== false ? '1' : '0'}:${a.startTime}:${a.endTime}`).join(';');

    if (!force && activeKey === lastActiveKey) {
      return; // DOM already matches current state, avoid destroying nodes mid-click!
    }
    lastActiveKey = activeKey;

    svgEl.innerHTML = '';
    domEl.innerHTML = '';

    activeAnns.forEach((ann) => {
      const isSelected = ann.id === selectedId;
      renderAnnotationElement(ann, isSelected);
    });

    updatePropertiesPanel();
  }

  // Render individual annotation
  function renderAnnotationElement(ann, isSelected) {
    const color = ann.color || activeColor;
    const isEditing = isEditMode;

    switch (ann.type) {
      case 'callout':
        renderCallout(ann, color, isSelected, isEditing);
        break;
      case 'arrow':
        renderArrow(ann, color, isSelected, isEditing);
        break;
      case 'rect':
        renderRect(ann, color, isSelected, isEditing);
        break;
      case 'highlight':
        renderHighlight(ann, color, isSelected, isEditing);
        break;
      case 'badge':
        renderBadge(ann, color, isSelected, isEditing);
        break;
      case 'text':
        renderText(ann, color, isSelected, isEditing);
        break;
      case 'tts':
        renderTtsCaption(ann, color, isSelected, isEditing);
        break;
    }
  }

  const TTS_ABBREV_RE = /\b(?:e\.g|i\.e|vs|etc|dr|mr|mrs|ms|prof|sr|jr|st|no|fig|approx|min|max)\.$/i;
  const TTS_MAX_CHUNK_CHARS = 360;

  function splitTtsLineIntoSentences(line) {
    const rawParts = String(line || '').split(/(?<=[.!?…])\s+/).map(s => s.trim()).filter(Boolean);
    if (rawParts.length <= 1) return rawParts;

    const merged = [];
    rawParts.forEach((part) => {
      if (merged.length > 0 && TTS_ABBREV_RE.test(merged[merged.length - 1])) {
        merged[merged.length - 1] = `${merged[merged.length - 1]} ${part}`;
      } else {
        merged.push(part);
      }
    });

    const finalParts = [];
    merged.forEach((s) => {
      if (s.length <= TTS_MAX_CHUNK_CHARS) {
        finalParts.push(s);
      } else {
        const clauses = s.split(/(?<=[,;:])\s+/).map(c => c.trim()).filter(Boolean);
        let buf = '';
        clauses.forEach((c) => {
          if (buf && buf.length + 1 + c.length > TTS_MAX_CHUNK_CHARS) {
            finalParts.push(buf);
            buf = c;
          } else {
            buf = buf ? `${buf} ${c}` : c;
          }
        });
        if (buf) finalParts.push(buf);
      }
    });
    return finalParts;
  }

  function estimateTtsWordSyllables(word) {
    const raw = String(word || '').replace(/^[`'"(\[{]+|[`'".,!?;:\])}]$/g, '');
    if (!raw) return 1;

    // Dotted IPs, versions, hostnames, paths, or hyphenated/underscored CLI tokens
    if (/^\d+(?:\.\d+){1,3}(?:\/\d+)?$/.test(raw)) {
      const digits = (raw.match(/\d/g) || []).length;
      const dots = (raw.match(/[./]/g) || []).length;
      return Math.max(2.5, digits * 1.65 + dots * 1.2);
    }
    if (/[\/_\-:]/.test(raw) && raw.length > 4) {
      const parts = raw.split(/[\/_\-:]+/).filter(Boolean);
      if (parts.length > 1) {
        return parts.reduce((sum, p) => sum + estimateTtsWordSyllables(p), 0) + (parts.length - 1) * 0.9;
      }
    }

    const clean = raw.replace(/[^a-zA-Z0-9]/g, '');
    if (!clean) return 1;
    if (/^\d+$/.test(clean)) return Math.max(1.5, clean.length * 1.8);
    if (/^[A-Z0-9]{2,6}$/.test(clean)) return Math.max(2.0, clean.length * 1.45);

    const lower = clean.toLowerCase().replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    const groups = lower.match(/[aeiouy]{1,2}/g);
    if (!groups || groups.length === 0) {
      // Consonants-only technical command like vtysh, sshd, ctl, dnsmasq
      return Math.max(2.0, clean.length * 0.85);
    }
    return Math.max(1, groups.length);
  }

  function buildTtsCaptionTokens(captionText, serverTimings = null, totalDurSec = 0) {
    const raw = String(captionText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!raw) return [];

    const chunks = [];
    const tokens = [];
    const paras = raw.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
    let idx = 0;

    paras.forEach((para, pIdx) => {
      const lines = para.split('\n').map(l => l.trim()).filter(Boolean);
      lines.forEach((line, lIdx) => {
        const sents = splitTtsLineIntoSentences(line);
        sents.forEach((sent, sIdx) => {
          const words = sent.split(/\s+/).filter(Boolean);
          if (words.length === 0) return;
          const isLastSentInLine = (sIdx === sents.length - 1);
          const isLastLineInPara = (lIdx === lines.length - 1);
          const isLastPara = (pIdx === paras.length - 1);
          const isLastOverall = isLastSentInLine && isLastLineInPara && isLastPara;

          const chunkTokens = [];
          words.forEach((w, wIdx) => {
            const isLastWordInSent = (wIdx === words.length - 1);
            let weight = Math.max(1.2, estimateTtsWordSyllables(w) + Math.min(2.5, w.length * 0.12));
            if (/[,;:]$/.test(w)) weight += 1.5;
            else if (/[.!?…]$/.test(w)) weight += 2.2;
            if (/[\)\]\}]/.test(w)) weight += 0.9;

            const tok = {
              idx: idx++,
              text: w,
              weight,
              breakAfter: isLastWordInSent && isLastSentInLine && !(isLastLineInPara && isLastPara)
            };
            chunkTokens.push(tok);
            tokens.push(tok);
          });

          const trailingPauseWeight = isLastOverall ? 0 : (isLastSentInLine ? (isLastLineInPara ? 4.8 : 2.8) : 1.8);
          chunks.push({ tokens: chunkTokens, trailingPauseWeight });
        });
      });
    });

    if (tokens.length === 0) return [];

    // 1. Exact sentence/line timings from Kokoro-82M when chunk counts match 1:1
    if (Array.isArray(serverTimings) && serverTimings.length === chunks.length) {
      const lastEntry = serverTimings[serverTimings.length - 1];
      const maxTime = Math.max(
        0.25,
        totalDurSec || 0,
        (Array.isArray(lastEntry) ? Number(lastEntry[2] || lastEntry[1]) : 0) || 0
      );
      chunks.forEach((ch, cIdx) => {
        const entry = serverTimings[cIdx];
        const s = Math.max(0, Number(entry[0]) || 0);
        const e = Math.max(s + 0.05, Number(entry[1]) || s + 0.05);
        const pe = Math.max(e, Number(entry[2]) || e);
        const speechSpan = e - s;
        const chunkWeight = ch.tokens.reduce((sum, t) => sum + t.weight, 0) || 1;
        let acc = 0;
        ch.tokens.forEach((t, tIdx) => {
          const tStart = s + (acc / chunkWeight) * speechSpan;
          acc += t.weight;
          // Attach trailing pause to the last word of this chunk so next page flips right when next sentence starts
          const tEnd = (tIdx === ch.tokens.length - 1) ? pe : (s + (acc / chunkWeight) * speechSpan);
          t.startSec = tStart;
          t.endSec = tEnd;
          t.startFrac = Math.min(1, tStart / maxTime);
          t.endFrac = Math.min(1, tEnd / maxTime);
        });
      });
      return tokens;
    }

    // 2. Improved fallback weighted distribution (Edge TTS or uncached clip)
    let totalWeight = 0;
    chunks.forEach((ch) => {
      ch.tokens.forEach((t) => { totalWeight += t.weight; });
      totalWeight += ch.trailingPauseWeight;
    });
    if (totalWeight <= 0) totalWeight = 1;

    const effDur = totalDurSec > 0 ? totalDurSec : 1;
    let acc = 0;
    chunks.forEach((ch) => {
      ch.tokens.forEach((t, tIdx) => {
        const startF = acc / totalWeight;
        acc += t.weight;
        if (tIdx === ch.tokens.length - 1) acc += ch.trailingPauseWeight;
        const endF = acc / totalWeight;
        t.startFrac = startF;
        t.endFrac = endF;
        t.startSec = startF * effDur;
        t.endSec = endF * effDur;
      });
    });
    return tokens;
  }

  function getTtsSpeechProgress(ann, curTime) {
    const key = getTtsCacheKey(ann.text, ann.voice || getDefaultTtsVoice(), ann.rate || getDefaultTtsRate());
    const knownDur = getKnownTtsDuration(ann);
    const spanDur = Math.max(0.25, (ann.endTime || 0) - (ann.startTime || 0));
    const timings = ttsTimingsMap.get(key) || null;

    // Never clamp speechDur down to spanDur! The audio plays at its real duration (knownDur),
    // so clamping to spanDur compresses the entire caption into the truncated clip length.
    const active = ttsActiveSources.get(ann.id);
    if (active && active.key === key && ttsAudioCtx && active.bufferDuration > 0) {
      const liveSec = Math.max(0, active.bufferOffset + Math.max(0, ttsAudioCtx.currentTime - active.ctxStartTime) * active.playbackRate);
      const speechDur = active.bufferDuration;
      const frac = Math.max(0, Math.min(1, liveSec / Math.max(0.25, speechDur)));
      return { speechSec: Math.min(speechDur, liveSec), speechDur, speechFrac: frac, timings };
    }

    const speechDur = (knownDur > 0) ? knownDur : spanDur;
    const elapsed = Math.max(0, curTime - (ann.startTime || 0));
    const speechSec = Math.min(speechDur, elapsed);
    const speechFrac = Math.max(0, Math.min(1, elapsed / Math.max(0.25, speechDur)));
    return { speechSec, speechDur, speechFrac, timings };
  }

  function wrapTtsCaptionLines(tokens, measureCtx, maxTextW) {
    const spaceW = measureCtx.measureText(' ').width;
    const wrapped = [];
    let curLine = [];
    let curW = 0;
    tokens.forEach((tok) => {
      const wW = measureCtx.measureText(tok.text).width;
      const needed = curLine.length > 0 ? (curW + spaceW + wW) : wW;
      if (curLine.length > 0 && needed > maxTextW) {
        wrapped.push({ tokens: curLine, width: curW });
        curLine = [tok];
        curW = wW;
      } else {
        curLine.push(tok);
        curW = needed;
      }
      if (tok.breakAfter) {
        wrapped.push({ tokens: curLine, width: curW });
        curLine = [];
        curW = 0;
      }
    });
    if (curLine.length > 0) wrapped.push({ tokens: curLine, width: curW });
    return wrapped;
  }

  function getTtsCaptionPageState(tokens, wrappedLines, speechProgress, maxLinesPerPage = 2) {
    let activeWordIdx = -1;
    if (speechProgress && typeof speechProgress === 'object') {
      const { speechSec, speechDur, speechFrac } = speechProgress;
      if (typeof speechSec === 'number' && isFinite(speechSec) && tokens.length > 0 && typeof tokens[0].startSec === 'number') {
        if (speechSec >= speechDur - 0.01) {
          activeWordIdx = tokens.length;
        } else {
          const hit = tokens.find(t => speechSec >= t.startSec && speechSec < t.endSec);
          if (hit) {
            activeWordIdx = hit.idx;
          } else {
            // Find last token whose startSec <= speechSec
            let lastBefore = 0;
            for (let i = 0; i < tokens.length; i++) {
              if (tokens[i].startSec <= speechSec) lastBefore = i;
              else break;
            }
            activeWordIdx = lastBefore;
          }
        }
      } else if (typeof speechFrac === 'number' && isFinite(speechFrac)) {
        if (speechFrac >= 0.998) {
          activeWordIdx = tokens.length;
        } else {
          const clamped = Math.max(0, Math.min(0.9999, speechFrac));
          const hit = tokens.find(t => clamped >= t.startFrac && clamped < t.endFrac);
          activeWordIdx = hit ? hit.idx : (tokens.length - 1);
        }
      }
    }

    let visibleLines = wrappedLines;
    let pageIdx = 0;
    let totalPages = 1;
    if (wrappedLines.length > maxLinesPerPage) {
      totalPages = Math.ceil(wrappedLines.length / maxLinesPerPage);
      const lookupIdx = activeWordIdx >= 0 ? Math.min(tokens.length - 1, Math.max(0, activeWordIdx)) : 0;
      let activeLineIdx = wrappedLines.findIndex(ln => ln.tokens.some(t => t.idx === lookupIdx));
      if (activeLineIdx < 0) activeLineIdx = 0;
      pageIdx = Math.floor(activeLineIdx / maxLinesPerPage);
      visibleLines = wrappedLines.slice(pageIdx * maxLinesPerPage, pageIdx * maxLinesPerPage + maxLinesPerPage);
    }

    return { activeWordIdx, pageIdx, totalPages, visibleLines };
  }

  function populateTtsCaptionDom(bar, ann, isSelected, isEditing, curTime) {
    const showGlobal = isTtsCaptionsEnabled();
    const showClip = ann.showCaption !== false;
    const hiddenNote = (!showGlobal || !showClip);
    const text = String(ann.text || '').trim();

    const prefix = isEditing
      ? `<span style="display:inline-flex;align-items:center;gap:4px;padding:1px 6px;border-radius:4px;background:rgba(168,85,247,0.22);border:1px solid rgba(168,85,247,0.45);color:#d8b4fe;font-size:0.75em;font-weight:700;flex-shrink:0;"><i class="fas fa-microphone-alt"></i>${hiddenNote ? ' TTS (CC off)' : ' TTS'}</span>`
      : '';

    if (!text) {
      bar.dataset.ttsStateKey = 'empty';
      bar.innerHTML = `${prefix}<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml('Type TTS narration in toolbar above...')}</span>`;
      return;
    }

    bar.style.maxHeight = '';
    bar.style.overflowY = '';

    // Always preview the real single-line rolling subtitle page for the current timestamp
    // (full editable script already lives in #video-ann-tts-text above the stage).
    const clampedPreviewTime = Math.max(ann.startTime || 0, Math.min(ann.endTime || 0, curTime));
    const progress = getTtsSpeechProgress(ann, clampedPreviewTime);
    const tokens = buildTtsCaptionTokens(text, progress.timings, progress.speechDur);
    if (tokens.length === 0) {
      bar.dataset.ttsStateKey = 'empty';
      bar.innerHTML = `${prefix}<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml('Type TTS narration in toolbar above...')}</span>`;
      return;
    }

    // Measure wrapped lines using the exact rendered fontPx so each page fits cleanly on 1 line
    if (!ttsMeasureCtx) {
      const c = document.createElement('canvas');
      ttsMeasureCtx = c.getContext('2d');
    }
    const overlayW = (overlayEl && overlayEl.clientWidth > 120) ? overlayEl.clientWidth : 960;
    const overlayH = (overlayEl && overlayEl.clientHeight > 80) ? overlayEl.clientHeight : 540;
    const fontPx = Math.max(12, Math.min(18, Math.round(overlayH * 0.028)));
    bar.style.fontSize = `${fontPx}px`;
    ttsMeasureCtx.font = `500 ${fontPx}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    const chromeW = (isEditing ? (hiddenNote ? 92 : 56) : 0) + 46;
    const maxTextW = Math.max(180, Math.min(overlayW * 0.84 - 36 - chromeW, fontPx * 42));
    const wrappedLines = wrapTtsCaptionLines(tokens, ttsMeasureCtx, maxTextW);

    const isInOrPastSpan = !!(videoEl && curTime >= (ann.startTime || 0));
    const effectiveProgress = isInOrPastSpan ? progress : { speechSec: 0, speechDur: progress.speechDur, speechFrac: 0, timings: progress.timings };
    const { pageIdx, totalPages, visibleLines } = getTtsCaptionPageState(tokens, wrappedLines, effectiveProgress, 1);

    const stateKey = `${pageIdx}|${totalPages}|${hiddenNote ? '1' : '0'}|${isEditing ? '1' : '0'}|${overlayW}|${fontPx}|${Math.round(progress.speechDur * 10)}|${text}`;
    if (bar.dataset.ttsStateKey === stateKey) return;
    bar.dataset.ttsStateKey = stateKey;

    const pageBadge = totalPages > 1
      ? `<span style="font-family:ui-monospace,monospace;font-size:0.72em;color:#94a3b8;font-weight:600;flex-shrink:0;">${pageIdx + 1}/${totalPages}</span>`
      : '';

    const lineText = visibleLines.length > 0 ? visibleLines[0].tokens.map(tok => tok.text).join(' ') : '';
    bar.innerHTML = `${prefix}<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;">${escapeHtml(lineText)}</span>${pageBadge}`;
  }

  function updateTtsCaptionHighlights(curTime) {
    if (!domEl) return;
    const bars = domEl.querySelectorAll('.video-ann-tts-caption');
    if (!bars.length) return;
    bars.forEach((bar) => {
      const id = bar.getAttribute('data-id');
      const ann = annotations.find(a => a.id === id);
      if (ann && ann.type === 'tts') {
        populateTtsCaptionDom(bar, ann, ann.id === selectedId, isEditMode, curTime);
      }
    });
  }

  function renderTtsCaption(ann, color, isSelected, isEditing) {
    const showGlobal = isTtsCaptionsEnabled();
    const showClip = ann.showCaption !== false;
    if (!((showGlobal && showClip) || (isEditing && isSelected))) return;

    const text = String(ann.text || '').trim();
    if (!text && !(isEditing && isSelected)) return;

    const bar = document.createElement('div');
    bar.className = 'video-ann-tts-caption';
    bar.setAttribute('data-id', ann.id);
    const accent = color || '#c084fc';
    const hiddenNote = (!showGlobal || !showClip);
    bar.style.cssText = `
      position: absolute;
      left: 50%;
      bottom: 4.5%;
      transform: translateX(-50%);
      max-width: 90%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 7px 16px;
      border-radius: 8px;
      background: rgba(15, 23, 42, ${hiddenNote ? 0.72 : 0.90});
      border: ${isSelected && isEditing ? `1.5px solid ${accent}` : '1px solid rgba(148, 163, 184, 0.28)'};
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
      color: ${hiddenNote ? '#94a3b8' : '#f8fafc'};
      font-size: clamp(12px, 2.2vh, 18px);
      line-height: 1.35;
      text-align: center;
      white-space: nowrap;
      pointer-events: ${isEditing ? 'auto' : 'none'};
      cursor: ${isEditing ? 'pointer' : 'default'};
      z-index: ${isSelected ? 40 : 30};
      box-sizing: border-box;
    `;

    const curTime = videoEl ? (videoEl.currentTime || 0) : 0;
    populateTtsCaptionDom(bar, ann, isSelected, isEditing, curTime);

    if (isEditing) {
      bar.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        selectAnnotation(ann.id);
      });
    }

    domEl.appendChild(bar);
  }

  function buildStepLinkSelect(ann, isSelected, maxWidth = 'none') {
    const linkRow = document.createElement('div');
    linkRow.style.cssText = 'display: inline-flex; align-items: center; gap: 5px; max-width: 100%;';
    const linkIcon = document.createElement('i');
    linkIcon.className = 'fas fa-link';
    linkIcon.style.cssText = 'color: #38bdf8; font-size: 10px; flex-shrink: 0;';
    linkRow.appendChild(linkIcon);

    const stepSel = document.createElement('select');
    stepSel.style.cssText = `flex: 1; min-width: 0; max-width: ${maxWidth}; background: #0f172a; border: 1px solid #334155; color: #cbd5e1; padding: 2px 5px; border-radius: 4px; font-size: 11px; outline: none; cursor: pointer;`;
    stepSel.innerHTML = '<option value="">(No linked step)</option>';
    document.querySelectorAll('.rec-item-wrapper .rec-item').forEach((btn) => {
      const sid = btn.getAttribute('data-id');
      if (!sid || sid === currentRecordingId) return;
      const sNum = btn.getAttribute('data-step') || '';
      const sTitle = btn.getAttribute('data-title') || sid;
      const opt = document.createElement('option');
      opt.value = sid;
      opt.textContent = sNum ? `#${sNum}: ${sTitle}` : sTitle;
      if (sid === ann.targetStepId) opt.selected = true;
      stepSel.appendChild(opt);
    });
    stepSel.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      if (!isSelected) selectAnnotation(ann.id);
    });
    stepSel.addEventListener('click', (e) => e.stopPropagation());
    stepSel.addEventListener('change', (e) => {
      e.stopPropagation();
      ann.targetStepId = stepSel.value || null;
      render(true);
      scheduleAutosave();
    });
    linkRow.appendChild(stepSel);
    return linkRow;
  }

  function renderRichTextWithLinks(containerEl, rawText, linkColor = '#38bdf8') {
    const str = String(rawText || '');
    // Match [label](https://...) or bare https://... URLs
    const tokenRe = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>"']+)/g;
    let lastIdx = 0;
    let m;
    while ((m = tokenRe.exec(str)) !== null) {
      if (m.index > lastIdx) {
        containerEl.appendChild(document.createTextNode(str.slice(lastIdx, m.index)));
      }
      const label = m[1] || m[3];
      const href = m[2] || m[3];
      const a = document.createElement('a');
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = label;
      a.style.cssText = `color: ${linkColor}; text-decoration: underline; cursor: pointer; pointer-events: auto;`;
      a.addEventListener('mousedown', (e) => e.stopPropagation());
      a.addEventListener('click', (e) => e.stopPropagation());
      containerEl.appendChild(a);
      lastIdx = tokenRe.lastIndex;
    }
    if (lastIdx < str.length) {
      containerEl.appendChild(document.createTextNode(str.slice(lastIdx)));
    }
  }

  // 1. Callout Note
  function renderCallout(ann, color, isSelected, isEditing) {
    const card = document.createElement('div');
    card.className = 'video-ann-callout';
    card.setAttribute('data-id', ann.id);

    const left = ann.x || 30;
    const top = ann.y || 30;

    const strokeW = ann.strokeWidth || 4;
    const cardBorderW = Math.max(1.5, Math.round(strokeW * 0.5 * 10) / 10);
    card.style.cssText = `
      position: absolute;
      left: ${left}%;
      top: ${top}%;
      transform: translate(-10%, -10%);
      background: rgba(15, 23, 42, 0.95);
      border: ${cardBorderW}px solid ${color};
      border-radius: 8px;
      box-shadow: 0 8px 26px rgba(0,0,0,0.7), 0 0 15px ${hexToRgba(color, 0.35)};
      color: #f8fafc;
      padding: 8px 12px;
      min-width: 140px;
      max-width: ${(ann.fontSize || 13) >= 20 ? 460 : 340}px;
      font-size: ${ann.fontSize || 13}px;
      line-height: 1.4;
      pointer-events: auto;
      cursor: ${isEditing ? 'move' : (ann.targetStepId ? 'pointer' : 'default')};
      user-select: none;
      z-index: ${isSelected ? 50 : 25};
      transition: box-shadow 0.15s, border-color 0.15s;
    `;

    if (isSelected) {
      card.style.outline = '2px dashed #ffffff';
      card.style.outlineOffset = '3px';
    }

    // Callout Header (Drag Handle + Editable Title)
    const headerEl = document.createElement('div');
    headerEl.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; border-bottom: 1px solid rgba(255,255,255,0.12); padding-bottom: 3px; cursor: move;';

    const titleWrap = document.createElement('span');
    titleWrap.style.cssText = `font-weight: 700; color: ${color}; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; display: flex; align-items: center; gap: 5px; min-width: 0; flex: 1;`;
    const iconEl = document.createElement('i');
    iconEl.className = 'fas fa-comment-dots';
    iconEl.style.flexShrink = '0';
    titleWrap.appendChild(iconEl);

    const titleSpan = document.createElement('span');
    titleSpan.innerText = ann.title || 'Step Note';
    titleSpan.style.cssText = 'outline: none; border-radius: 3px; padding: 0 3px; min-width: 40px;';
    if (isEditing) {
      titleSpan.contentEditable = 'true';
      titleSpan.style.cursor = 'text';
      titleSpan.style.userSelect = 'text';
      if (isSelected) {
        titleSpan.style.background = 'rgba(15, 23, 42, 0.6)';
      }
      titleSpan.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        if (!isSelected) selectAnnotation(ann.id);
      });
      titleSpan.addEventListener('click', (e) => e.stopPropagation());
      titleSpan.addEventListener('input', () => {
        ann.title = titleSpan.innerText.trim();
        const titleInput = document.getElementById('video-ann-title');
        if (titleInput && selectedId === ann.id) titleInput.value = ann.title;
        scheduleAutosave();
      });
      titleSpan.addEventListener('blur', () => {
        ann.title = titleSpan.innerText.trim() || 'Step Note';
        render();
        scheduleAutosave();
      });
      titleSpan.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter' || e.key === 'Escape') {
          e.preventDefault();
          titleSpan.blur();
        }
      });
    }
    titleWrap.appendChild(titleSpan);
    headerEl.appendChild(titleWrap);
    card.appendChild(headerEl);

    // Callout Note Body (inline editable directly on the video)
    const noteBody = document.createElement('div');
    noteBody.className = 'video-ann-note-body';
    noteBody.style.cssText = 'color: #f1f5f9; font-weight: 500; word-break: break-word; outline: none; border-radius: 4px; padding: 2px 4px; min-height: 22px; line-height: 1.4;';
    if (isEditing) {
      noteBody.contentEditable = 'true';
      noteBody.style.cursor = 'text';
      noteBody.style.userSelect = 'text';
      noteBody.style.background = isSelected ? 'rgba(15, 23, 42, 0.75)' : 'transparent';
      noteBody.style.border = isSelected ? `1px dashed ${color}` : '1px solid transparent';
      noteBody.innerText = ann.text || (isSelected ? '' : 'Click to add step note...');
      noteBody.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        if (!isSelected) selectAnnotation(ann.id);
      });
      noteBody.addEventListener('click', (e) => e.stopPropagation());
      noteBody.addEventListener('input', () => {
        ann.text = noteBody.innerText.trim();
        scheduleAutosave();
      });
      noteBody.addEventListener('blur', () => {
        ann.text = noteBody.innerText.trim();
        render();
        scheduleAutosave();
      });
      noteBody.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') noteBody.blur();
      });
    } else {
      noteBody.innerHTML = '';
      renderRichTextWithLinks(noteBody, ann.text || '', color);
    }
    card.appendChild(noteBody);

    // Prevent any click/mousedown inside the card from reaching the underlying video element
    card.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      if (isEditing) {
        selectAnnotation(ann.id);
        startDrag(e, ann.id, 'move');
      }
    });
    card.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!isEditing && ann.targetStepId) {
        jumpToStep(ann.targetStepId);
      }
    });

    // Optional Link to Walkthrough Step (inline selector in edit mode, clickable link in view mode)
    if (isEditing) {
      const linkRow = buildStepLinkSelect(ann, isSelected);
      linkRow.style.display = 'flex';
      linkRow.style.marginTop = '8px';
      linkRow.style.borderTop = '1px solid rgba(255,255,255,0.1)';
      linkRow.style.paddingTop = '6px';
      card.appendChild(linkRow);
    } else if (ann.targetStepId) {
      const stepInfo = getStepInfo(ann.targetStepId);
      const linkBtn = document.createElement('div');
      linkBtn.className = 'video-ann-step-link-btn';
      linkBtn.style.cssText = `
        margin-top: 8px;
        padding: 5px 10px;
        background: rgba(56, 189, 248, 0.22);
        border: 1px solid #38bdf8;
        border-radius: 4px;
        color: #38bdf8;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        pointer-events: auto;
        user-select: none;
        transition: background 0.15s;
      `;
      linkBtn.innerHTML = `<span><i class="fas fa-external-link-alt" style="margin-right: 5px;"></i> Open ${escapeHtml(stepInfo.label)}</span><i class="fas fa-arrow-right"></i>`;
      linkBtn.addEventListener('mouseenter', () => {
        linkBtn.style.background = 'rgba(56, 189, 248, 0.4)';
      });
      linkBtn.addEventListener('mouseleave', () => {
        linkBtn.style.background = 'rgba(56, 189, 248, 0.22)';
      });
      linkBtn.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        e.preventDefault();
      });
      linkBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        jumpToStep(ann.targetStepId);
      });
      card.appendChild(linkBtn);
    }

    // Ensure anchor coordinates exist when editing
    if (isEditing && isSelected && (ann.x2 === undefined || ann.y2 === undefined)) {
      ann.x2 = Math.min(95, (left + 15));
      ann.y2 = Math.min(95, (top + 15));
    }

    // If pointer/tail coordinates exist, draw connecting tail in SVG
    if (ann.x2 !== undefined && ann.y2 !== undefined) {
      const tipX = ann.x2;
      const tipY = ann.y2;
      const svgPath = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      svgPath.setAttribute('x1', `${left}%`);
      svgPath.setAttribute('y1', `${top}%`);
      svgPath.setAttribute('x2', `${tipX}%`);
      svgPath.setAttribute('y2', `${tipY}%`);
      svgPath.setAttribute('stroke', color);
      svgPath.setAttribute('stroke-width', String(Math.max(1.5, strokeW * 0.65)));
      svgPath.setAttribute('stroke-dasharray', '4,3');
      svgPath.setAttribute('stroke-linecap', 'round');
      svgEl.appendChild(svgPath);

      // Dot at pointer tip
      const tipCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      tipCircle.setAttribute('cx', `${tipX}%`);
      tipCircle.setAttribute('cy', `${tipY}%`);
      tipCircle.setAttribute('r', '7');
      tipCircle.setAttribute('fill', color);
      tipCircle.setAttribute('stroke', '#ffffff');
      tipCircle.setAttribute('stroke-width', '2');
      if (isEditing) {
        tipCircle.style.pointerEvents = 'all';
        tipCircle.style.cursor = 'crosshair';
        tipCircle.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          selectAnnotation(ann.id);
          startDrag(e, ann.id, 'tip');
        });
      }
      svgEl.appendChild(tipCircle);

      if (isEditing && isSelected) {
        // Draggable handle for tip / anchor point
        const tipHandle = document.createElement('div');
        tipHandle.className = 'video-ann-handle';
        tipHandle.title = 'Drag anchor point';
        tipHandle.style.cssText = `position: absolute; left: ${tipX}%; top: ${tipY}%; width: 22px; height: 22px; transform: translate(-50%, -50%); background: #ffffff; border: 3px solid ${color}; border-radius: 50%; pointer-events: auto; cursor: crosshair; z-index: 60; box-shadow: 0 2px 8px rgba(0,0,0,0.6);`;
        tipHandle.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          selectAnnotation(ann.id);
          startDrag(e, ann.id, 'tip');
        });
        domEl.appendChild(tipHandle);
      }
    }

    if (isEditing) {
      card.addEventListener('mousedown', (e) => {
        selectAnnotation(ann.id);
        startDrag(e, ann.id, 'move');
      });
    }

    domEl.appendChild(card);
  }

  // 2. Arrow
  function renderArrow(ann, color, isSelected, isEditing) {
    const x1 = ann.x || 30;
    const y1 = ann.y || 40;
    const x2 = ann.x2 !== undefined ? ann.x2 : x1 + 15;
    const y2 = ann.y2 !== undefined ? ann.y2 : y1 - 10;

    // Group in SVG
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('data-id', ann.id);

    // Compute angle & arrowhead
    const ow = overlayEl.clientWidth || 800;
    const oh = overlayEl.clientHeight || 450;
    const px1 = (x1 / 100) * ow;
    const py1 = (y1 / 100) * oh;
    const px2 = (x2 / 100) * ow;
    const py2 = (y2 / 100) * oh;

    const dx = px2 - px1;
    const dy = py2 - py1;
    const angle = Math.atan2(dy, dx);
    const strokeW = ann.strokeWidth || 4;
    const headLen = Math.max(12, strokeW * 3 + 4);

    // Arrow line
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', `${px1}`);
    line.setAttribute('y1', `${py1}`);
    line.setAttribute('x2', `${px2}`);
    line.setAttribute('y2', `${py2}`);
    line.setAttribute('stroke', color);
    line.setAttribute('stroke-width', String(strokeW));
    line.setAttribute('stroke-linecap', 'round');
    line.style.filter = 'drop-shadow(0 2px 4px rgba(0,0,0,0.85))';
    g.appendChild(line);

    // Arrowhead polygon
    const p1x = px2 - headLen * Math.cos(angle - Math.PI / 6);
    const p1y = py2 - headLen * Math.sin(angle - Math.PI / 6);
    const p2x = px2 - headLen * Math.cos(angle + Math.PI / 6);
    const p2y = py2 - headLen * Math.sin(angle + Math.PI / 6);

    const head = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    head.setAttribute('points', `${px2},${py2} ${p1x},${p1y} ${p2x},${p2y}`);
    head.setAttribute('fill', color);
    head.setAttribute('stroke', '#ffffff');
    head.setAttribute('stroke-width', '1.5');
    if (isEditing) {
      head.style.pointerEvents = 'all';
      head.style.cursor = 'crosshair';
      head.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        selectAnnotation(ann.id);
        startDrag(e, ann.id, 'end');
      });
    }
    g.appendChild(head);

    svgEl.appendChild(g);

    // Optional text badge near the start of the arrow
    if (ann.text) {
      const label = document.createElement('div');
      label.style.cssText = `position: absolute; left: ${x1}%; top: ${y1}%; transform: translate(-50%, -130%); background: rgba(15,23,42,0.92); border: 1.5px solid ${color}; border-radius: 4px; padding: 2px 6px; color: #fff; font-size: 11px; font-weight: 600; white-space: nowrap; pointer-events: none; box-shadow: 0 4px 12px rgba(0,0,0,0.7);`;
      label.textContent = ann.text;
      domEl.appendChild(label);
    }

    if (isEditing) {
      // Clickable line hit area
      const hitLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      hitLine.setAttribute('x1', `${px1}`);
      hitLine.setAttribute('y1', `${py1}`);
      hitLine.setAttribute('x2', `${px2}`);
      hitLine.setAttribute('y2', `${py2}`);
      hitLine.setAttribute('stroke', 'transparent');
      hitLine.setAttribute('stroke-width', '24');
      hitLine.style.pointerEvents = 'stroke';
      hitLine.style.cursor = 'move';
      hitLine.addEventListener('mousedown', (e) => {
        selectAnnotation(ann.id);
        startDrag(e, ann.id, 'move');
      });
      svgEl.appendChild(hitLine);

      if (isSelected) {
        // Start handle (arrow tail)
        const startH = document.createElement('div');
        startH.className = 'video-ann-handle';
        startH.title = 'Drag arrow tail';
        startH.style.cssText = `position: absolute; left: ${x1}%; top: ${y1}%; width: 22px; height: 22px; transform: translate(-50%, -50%); background: #ffffff; border: 3px solid ${color}; border-radius: 50%; pointer-events: auto; cursor: crosshair; z-index: 60; box-shadow: 0 2px 8px rgba(0,0,0,0.6);`;
        startH.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          selectAnnotation(ann.id);
          startDrag(e, ann.id, 'start');
        });
        domEl.appendChild(startH);

        // End/Tip handle (arrow head)
        const endH = document.createElement('div');
        endH.className = 'video-ann-handle';
        endH.title = 'Drag arrow head';
        endH.style.cssText = `position: absolute; left: ${x2}%; top: ${y2}%; width: 22px; height: 22px; transform: translate(-50%, -50%); background: #ffffff; border: 3px solid ${color}; border-radius: 50%; pointer-events: auto; cursor: crosshair; z-index: 60; box-shadow: 0 2px 8px rgba(0,0,0,0.6);`;
        endH.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          selectAnnotation(ann.id);
          startDrag(e, ann.id, 'end');
        });
        domEl.appendChild(endH);
      }
    }
  }

  // 3. Rectangle Box (pure stroke, transparent fill matching picture annotator)
  function renderRect(ann, color, isSelected, isEditing) {
    const box = document.createElement('div');
    box.className = 'video-ann-rect';
    box.setAttribute('data-id', ann.id);

    const x = ann.x || 25;
    const y = ann.y || 25;
    const w = ann.w || 20;
    const h = ann.h || 15;

    box.style.cssText = `
      position: absolute;
      left: ${x}%;
      top: ${y}%;
      width: ${w}%;
      height: ${h}%;
      border: ${ann.strokeWidth || 3}px solid ${color};
      background: rgba(0, 0, 0, 0.001);
      border-radius: 4px;
      pointer-events: auto;
      cursor: ${isEditing ? 'move' : (ann.targetStepId ? 'pointer' : 'default')};
      box-sizing: border-box;
      z-index: ${isSelected ? 50 : 25};
      transition: border-color 0.15s;
    `;

    if (isSelected) {
      box.style.outline = '2px dashed #ffffff';
      box.style.outlineOffset = '2px';
    }

    // Only show label if text was explicitly set
    if (ann.text) {
      const tag = document.createElement('div');
      tag.className = 'video-ann-box-label';
      tag.style.cssText = `
        position: absolute;
        top: -24px;
        left: -2px;
        background: ${color};
        color: #ffffff;
        font-size: ${Math.max(10, (ann.fontSize || 13) - 2)}px;
        font-weight: 700;
        padding: 2px 7px;
        border-radius: 4px 4px 0 0;
        white-space: nowrap;
        box-shadow: 0 2px 6px rgba(0,0,0,0.5);
        pointer-events: none;
      `;
      tag.textContent = ann.text;
      box.appendChild(tag);
    }

    box.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      if (isEditing) {
        selectAnnotation(ann.id);
        startDrag(e, ann.id, 'move');
      }
    });
    box.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!isEditing && ann.targetStepId) {
        jumpToStep(ann.targetStepId);
      }
    });

    if (isEditing && isSelected) {
      // Top-left corner move handle
      const mh = document.createElement('div');
      mh.className = 'video-ann-handle';
      mh.title = 'Drag to move box';
      mh.style.cssText = `
        position: absolute;
        left: -10px;
        top: -10px;
        width: 20px;
        height: 20px;
        background: #ffffff;
        border: 2px solid ${color};
        border-radius: 50%;
        cursor: move;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 8px rgba(0,0,0,0.6);
        pointer-events: auto;
        z-index: 60;
      `;
      mh.innerHTML = '<i class="fas fa-arrows-alt" style="font-size: 10px; color: #0f172a;"></i>';
      mh.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        selectAnnotation(ann.id);
        startDrag(e, ann.id, 'move');
      });
      box.appendChild(mh);

      // Bottom-right resize handle
      const rh = document.createElement('div');
      rh.style.cssText = `
        position: absolute;
        right: -6px;
        bottom: -6px;
        width: 14px;
        height: 14px;
        background: #ffffff;
        border: 2px solid ${color};
        border-radius: 3px;
        cursor: se-resize;
        pointer-events: auto;
        z-index: 60;
      `;
      rh.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        startDrag(e, ann.id, 'resize');
      });
      box.appendChild(rh);
    }

    domEl.appendChild(box);
  }

  // 4. Highlight Area (translucent fill matching picture annotator)
  function renderHighlight(ann, color, isSelected, isEditing) {
    const box = document.createElement('div');
    box.className = 'video-ann-highlight';
    box.setAttribute('data-id', ann.id);

    const x = ann.x || 25;
    const y = ann.y || 25;
    const w = ann.w || 20;
    const h = ann.h || 15;

    box.style.cssText = `
      position: absolute;
      left: ${x}%;
      top: ${y}%;
      width: ${w}%;
      height: ${h}%;
      background: ${hexToRgba(color, 0.35)};
      border-radius: 4px;
      pointer-events: auto;
      cursor: ${isEditing ? 'move' : (ann.targetStepId ? 'pointer' : 'default')};
      box-sizing: border-box;
      z-index: ${isSelected ? 50 : 25};
      transition: background-color 0.15s;
    `;

    if (isSelected) {
      box.style.outline = '2px dashed #ffffff';
      box.style.outlineOffset = '2px';
    }

    if (ann.text) {
      const tag = document.createElement('div');
      tag.style.cssText = `
        position: absolute;
        top: -24px;
        left: 0;
        background: ${color};
        color: #ffffff;
        font-size: ${Math.max(10, (ann.fontSize || 13) - 2)}px;
        font-weight: 700;
        padding: 2px 7px;
        border-radius: 4px;
        white-space: nowrap;
        pointer-events: none;
      `;
      tag.textContent = ann.text;
      box.appendChild(tag);
    }

    box.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      if (isEditing) {
        selectAnnotation(ann.id);
        startDrag(e, ann.id, 'move');
      }
    });
    box.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!isEditing && ann.targetStepId) {
        jumpToStep(ann.targetStepId);
      }
    });

    if (isEditing && isSelected) {
      // Top-left corner move handle
      const mh = document.createElement('div');
      mh.className = 'video-ann-handle';
      mh.title = 'Drag to move highlight';
      mh.style.cssText = `
        position: absolute;
        left: -10px;
        top: -10px;
        width: 20px;
        height: 20px;
        background: #ffffff;
        border: 2px solid ${color};
        border-radius: 50%;
        cursor: move;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 8px rgba(0,0,0,0.6);
        pointer-events: auto;
        z-index: 60;
      `;
      mh.innerHTML = '<i class="fas fa-arrows-alt" style="font-size: 10px; color: #0f172a;"></i>';
      mh.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        selectAnnotation(ann.id);
        startDrag(e, ann.id, 'move');
      });
      box.appendChild(mh);

      const rh = document.createElement('div');
      rh.style.cssText = `
        position: absolute;
        right: -6px;
        bottom: -6px;
        width: 14px;
        height: 14px;
        background: #ffffff;
        border: 2px solid ${color};
        border-radius: 3px;
        cursor: se-resize;
        pointer-events: auto;
        z-index: 60;
      `;
      rh.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        startDrag(e, ann.id, 'resize');
      });
      box.appendChild(rh);
    }

    domEl.appendChild(box);
  }

  // 4. Numbered Step Badge
  function renderBadge(ann, color, isSelected, isEditing) {
    const wrap = document.createElement('div');
    wrap.className = 'video-ann-badge-wrap';
    wrap.setAttribute('data-id', ann.id);

    const x = ann.x || 30;
    const y = ann.y || 30;
    const fs = ann.fontSize || 13;
    const badgeRadius = Math.max(11, Math.round(fs * 1.15));
    const badgeDiameter = badgeRadius * 2;
    const badgeNumSize = Math.max(10, Math.round(fs * 1.1));

    wrap.style.cssText = `
      position: absolute;
      left: ${x}%;
      top: ${y}%;
      transform: translate(-50%, -50%);
      display: flex;
      align-items: center;
      gap: 6px;
      pointer-events: auto;
      cursor: ${isEditing ? 'move' : (ann.targetStepId ? 'pointer' : 'default')};
      user-select: none;
      z-index: ${isSelected ? 50 : 25};
    `;

    // Circular badge
    const circle = document.createElement('div');
    circle.style.cssText = `
      position: relative;
      width: ${badgeDiameter}px;
      height: ${badgeDiameter}px;
      border-radius: 50%;
      background: ${color};
      color: #ffffff;
      font-weight: 800;
      font-size: ${badgeNumSize}px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 14px rgba(0,0,0,0.7), 0 0 0 2px #ffffff;
      flex-shrink: 0;
    `;
    circle.textContent = ann.badge || '1';
    wrap.appendChild(circle);

    // Optional Step Link Indicator
    if (ann.targetStepId) {
      const stepInfo = getStepInfo(ann.targetStepId);
      wrap.title = `Click to jump to ${stepInfo.label}`;
      const linkDot = document.createElement('span');
      linkDot.style.cssText = `
        position: absolute;
        top: -3px;
        right: -3px;
        width: 14px;
        height: 14px;
        background: #0284c7;
        border: 1.5px solid #ffffff;
        border-radius: 50%;
        color: #ffffff;
        font-size: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 5px rgba(0,0,0,0.5);
      `;
      linkDot.innerHTML = '<i class="fas fa-arrow-right"></i>';
      circle.style.position = 'relative';
      circle.appendChild(linkDot);
    }

    // Optional label text
    if (ann.text) {
      const lbl = document.createElement('div');
      lbl.style.cssText = `
        background: rgba(15,23,42,0.92);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        border: 1.5px solid ${color};
        color: #f8fafc;
        font-size: ${fs}px;
        font-weight: 600;
        padding: 4px 8px;
        border-radius: 6px;
        white-space: nowrap;
        box-shadow: 0 4px 12px rgba(0,0,0,0.6);
      `;
      lbl.textContent = ann.text;
      wrap.appendChild(lbl);
    }

    if (isSelected) {
      circle.style.boxShadow = `0 4px 14px rgba(0,0,0,0.7), 0 0 0 3px #ffffff, 0 0 0 6px ${color}`;
      if (isEditing) {
        const rh = document.createElement('div');
        rh.title = 'Drag to resize badge';
        rh.style.cssText = `
          position: absolute;
          right: -6px;
          bottom: -6px;
          width: 14px;
          height: 14px;
          background: #ffffff;
          border: 2px solid ${color};
          border-radius: 3px;
          cursor: nwse-resize;
          z-index: 60;
          box-shadow: 0 2px 6px rgba(0,0,0,0.6);
        `;
        rh.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          selectAnnotation(ann.id);
          startDrag(e, ann.id, 'scale-badge');
        });
        circle.appendChild(rh);
      }
    }

    wrap.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      if (isEditing) {
        selectAnnotation(ann.id);
        startDrag(e, ann.id, 'move');
      }
    });
    wrap.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!isEditing && ann.targetStepId) {
        jumpToStep(ann.targetStepId);
      }
    });

    domEl.appendChild(wrap);
  }

  // 5. Floating Text
  function renderText(ann, color, isSelected, isEditing) {
    const box = document.createElement('div');
    box.className = 'video-ann-text';
    box.setAttribute('data-id', ann.id);

    const x = ann.x || 30;
    const y = ann.y || 30;

    box.style.cssText = `
      position: absolute;
      left: ${x}%;
      top: ${y}%;
      transform: translate(-10%, -50%);
      background: rgba(15, 23, 42, 0.95);
      border-left: 4px solid ${color};
      border-radius: 4px;
      color: ${color};
      font-weight: 700;
      font-size: ${ann.fontSize || 16}px;
      padding: 5px 10px;
      box-shadow: 0 4px 14px rgba(0,0,0,0.6);
      pointer-events: auto;
      cursor: ${isEditing ? 'move' : (ann.targetStepId ? 'pointer' : 'default')};
      white-space: nowrap;
      z-index: ${isSelected ? 50 : 25};
      outline: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    `;

    if (isSelected) {
      box.style.outline = '2px dashed #ffffff';
      box.style.outlineOffset = '2px';
    }

    // Grip move handle on the left of text
    if (isEditing) {
      const grip = document.createElement('span');
      grip.className = 'video-ann-text-grip';
      grip.title = 'Drag to move text';
      grip.style.cssText = `
        cursor: move;
        color: ${color};
        display: inline-flex;
        align-items: center;
        opacity: 0.85;
        font-size: 11px;
        user-select: none;
      `;
      grip.innerHTML = '<i class="fas fa-grip-vertical"></i>';
      grip.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        selectAnnotation(ann.id);
        startDrag(e, ann.id, 'move');
      });
      box.appendChild(grip);
    }

    // Inline editable text body
    const textEl = document.createElement('span');
    textEl.className = 'video-ann-text-body';
    textEl.style.cssText = `
      color: ${color};
      outline: none;
      min-width: 24px;
      cursor: ${isEditing ? 'text' : (ann.targetStepId ? 'pointer' : 'default')};
      user-select: ${isEditing ? 'text' : 'none'};
      display: inline-block;
    `;

    if (isEditing) {
      textEl.contentEditable = 'true';
      textEl.innerText = ann.text || 'Text note';
      textEl.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        if (!isSelected) selectAnnotation(ann.id);
      });
      textEl.addEventListener('input', () => {
        ann.text = textEl.innerText.trim();
        scheduleAutosave();
      });
      textEl.addEventListener('blur', () => {
        ann.text = textEl.innerText.trim();
        render();
        scheduleAutosave();
      });
      textEl.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          textEl.blur();
        } else if (e.key === 'Escape') {
          textEl.blur();
        }
      });
    } else {
      textEl.innerHTML = '';
      renderRichTextWithLinks(textEl, ann.text || 'Text note', '#38bdf8');
    }
    box.appendChild(textEl);

    // Inline step link inside text block (selector when selected/linked in edit mode; pill in view mode)
    if (isEditing && (isSelected || ann.targetStepId)) {
      const linkRow = buildStepLinkSelect(ann, isSelected, '140px');
      linkRow.style.marginLeft = '4px';
      linkRow.style.paddingLeft = '6px';
      linkRow.style.borderLeft = '1px solid rgba(255,255,255,0.15)';
      box.appendChild(linkRow);
    } else if (!isEditing && ann.targetStepId) {
      const stepInfo = getStepInfo(ann.targetStepId);
      const pill = document.createElement('span');
      pill.style.cssText = 'margin-left: 4px; padding: 1px 6px; background: rgba(56, 189, 248, 0.22); border: 1px solid #38bdf8; border-radius: 4px; color: #38bdf8; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; cursor: pointer;';
      pill.title = `Jump to ${stepInfo.label}`;
      pill.innerHTML = `<i class="fas fa-external-link-alt" style="font-size: 9px;"></i> ${escapeHtml(stepInfo.shortLabel)}`;
      box.appendChild(pill);
    }

    // Mousedown on box outside textEl (border, padding, background) drags to move
    box.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      if (isEditing) {
        selectAnnotation(ann.id);
        if (e.target !== textEl) {
          startDrag(e, ann.id, 'move');
        }
      }
    });

    box.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!isEditing && ann.targetStepId) {
        jumpToStep(ann.targetStepId);
      }
    });

    if (isEditing && isSelected) {
      // Top-left corner move handle
      const mh = document.createElement('div');
      mh.className = 'video-ann-handle';
      mh.title = 'Drag to move text';
      mh.style.cssText = `
        position: absolute;
        left: -10px;
        top: -10px;
        width: 20px;
        height: 20px;
        background: #ffffff;
        border: 2px solid ${color};
        border-radius: 50%;
        cursor: move;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 8px rgba(0,0,0,0.6);
        pointer-events: auto;
        z-index: 60;
      `;
      mh.innerHTML = '<i class="fas fa-arrows-alt" style="font-size: 10px; color: #0f172a;"></i>';
      mh.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        selectAnnotation(ann.id);
        startDrag(e, ann.id, 'move');
      });
      box.appendChild(mh);
    }

    domEl.appendChild(box);
  }

  // Get active video duration reliably (prefers actual video duration; falls back to annotations only if unknown)
  function getVideoDuration() {
    let vDur = 0;
    if (videoEl && !isNaN(videoEl.duration) && isFinite(videoEl.duration) && videoEl.duration > 0) {
      vDur = videoEl.duration;
    }
    if (!vDur && currentRecordingId) {
      const btn = document.querySelector(`.rec-item[data-id="${CSS.escape(currentRecordingId)}"]`);
      if (btn) {
        const dur = parseFloat(btn.getAttribute('data-duration'));
        if (dur && !isNaN(dur) && dur > 0) vDur = dur;
      }
    }
    if (vDur > 0) return vDur;

    let maxEnd = 0;
    for (const a of annotations) {
      if (a.endTime > maxEnd) maxEnd = a.endTime;
    }
    return maxEnd > 0 ? maxEnd : 10;
  }

  function getMinVisualSpanSec() {
    if (tlInnerEl && tlInnerEl.clientWidth > 0) {
      return (26 / tlInnerEl.clientWidth) * getVideoDuration();
    }
    return 0.05;
  }

  function hasLaneCollision(lane, startTime, endTime, excludeId = null) {
    const minSpan = getMinVisualSpanSec();
    const visEnd = Math.max(endTime, startTime + minSpan);
    return annotations.some(a => {
      if (excludeId && a.id === excludeId) return false;
      const aLane = typeof a.lane === 'number' ? a.lane : 0;
      if (aLane !== lane) return false;
      const aVisEnd = Math.max(a.endTime, a.startTime + minSpan);
      return !(visEnd <= a.startTime - 0.02 || startTime >= aVisEnd + 0.02);
    });
  }

  function findNonCollidingLane(startTime, endTime, excludeId = null) {
    let lane = 0;
    while (hasLaneCollision(lane, startTime, endTime, excludeId)) {
      lane++;
    }
    return lane;
  }

  function resolveLaneCollision(ann) {
    if (!ann) return;
    const curLane = typeof ann.lane === 'number' ? ann.lane : 0;
    if (hasLaneCollision(curLane, ann.startTime, ann.endTime, ann.id)) {
      ann.lane = findNonCollidingLane(ann.startTime, ann.endTime, ann.id);
    }
  }

  // Stable multi-lane allocation (preserves assigned lanes so moving objects does not cause them to jump)
  function ensureLanes() {
    let unassigned = annotations.filter(a => typeof a.lane !== 'number');
    if (unassigned.length === 0) return;

    unassigned.forEach(a => {
      a.lane = findNonCollidingLane(a.startTime, a.endTime, a.id);
    });
  }

  function getTotalLanes() {
    ensureLanes();
    let max = 0;
    for (const a of annotations) {
      const l = typeof a.lane === 'number' ? a.lane : 0;
      if (l > max) max = l;
    }
    return max + 1;
  }

  function autoArrangeLanes() {
    const sorted = [...annotations].sort((a, b) => a.startTime - b.startTime);
    const laneEndTimes = [];
    sorted.forEach((ann) => {
      let assignedLane = -1;
      for (let i = 0; i < laneEndTimes.length; i++) {
        if (laneEndTimes[i] <= ann.startTime + 0.05) {
          assignedLane = i;
          laneEndTimes[i] = ann.endTime;
          break;
        }
      }
      if (assignedLane === -1) {
        assignedLane = laneEndTimes.length;
        laneEndTimes.push(ann.endTime);
      }
      ann.lane = assignedLane;
    });
  }

  // Render proportional tick marks along the timeline ruler
  let lastRulerDuration = -1;
  let lastRulerZoom = -1;

  function renderTimelineRuler(duration) {
    if (!tlRulerEl) return;
    const durRound = Math.round(duration * 10);
    if (durRound === lastRulerDuration && timelineZoom === lastRulerZoom) return;
    lastRulerDuration = durRound;
    lastRulerZoom = timelineZoom;

    tlRulerEl.innerHTML = '';
    if (duration <= 0) return;

    // Effective visible duration per viewport width shrinks as we zoom in
    const effectiveDur = duration / timelineZoom;
    let step = 5;
    let showDecimal = false;
    if (effectiveDur <= 2) { step = 0.2; showDecimal = true; }
    else if (effectiveDur <= 5) { step = 0.5; showDecimal = true; }
    else if (effectiveDur <= 12) { step = 1; }
    else if (effectiveDur <= 25) { step = 2; }
    else if (effectiveDur <= 60) { step = 5; }
    else if (effectiveDur <= 150) { step = 15; }
    else if (effectiveDur <= 300) { step = 30; }
    else if (effectiveDur <= 900) { step = 60; }
    else step = 120;

    for (let t = 0; t <= duration + 0.0001; t += step) {
      const clampedT = Math.min(duration, t);
      const pct = (clampedT / duration) * 100;
      const mark = document.createElement('div');
      mark.style.cssText = `
        position: absolute;
        left: ${pct}%;
        top: 0;
        transform: translateX(-50%);
        display: flex;
        flex-direction: column;
        align-items: center;
        pointer-events: none;
        user-select: none;
        white-space: nowrap;
      `;
      mark.innerHTML = `
        <span style="font-size: 8.5px; line-height: 10px; color: #64748b;">${formatTime(clampedT, showDecimal)}</span>
        <div style="width: 1px; height: 4px; background: #334155; margin-top: 1px;"></div>
      `;
      tlRulerEl.appendChild(mark);
    }
  }

  function setTimelineZoom(newZoom) {
    const ZOOM_STEPS = [1, 1.5, 2, 3, 5, 8, 10];
    const clamped = Math.max(1, Math.min(10, newZoom));
    timelineZoom = clamped;

    if (tlZoomInnerEl) {
      tlZoomInnerEl.style.width = `${timelineZoom * 100}%`;
    }
    if (tlZoomLabelEl) {
      tlZoomLabelEl.textContent = `${Math.round(timelineZoom * 100)}%`;
      tlZoomLabelEl.style.color = timelineZoom > 1 ? '#38bdf8' : '#cbd5e1';
    }
    if (tlZoomGroupEl) {
      tlZoomGroupEl.style.borderColor = timelineZoom > 1 ? 'rgba(56, 189, 248, 0.5)' : '#334155';
      tlZoomGroupEl.style.background = timelineZoom > 1 ? 'rgba(56, 189, 248, 0.12)' : '#1e293b';
    }

    lastRulerDuration = -1;
    lastTimelineKey = '';
    lastWaveformKey = '';
    lastOverlayRectKey = '';
    const dur = getVideoDuration();
    renderTimelineRuler(dur);

    // Keep playhead visible/centered when zooming
    if (tlScrollEl && videoEl) {
      const curPct = Math.max(0, Math.min(1, (videoEl.currentTime || 0) / (dur > 0 ? dur : 1)));
      const maxScroll = Math.max(0, tlScrollEl.scrollWidth - tlScrollEl.clientWidth);
      const targetScroll = curPct * tlScrollEl.scrollWidth - (tlScrollEl.clientWidth / 2);
      tlScrollEl.scrollLeft = Math.max(0, Math.min(maxScroll, targetScroll));
    }

    renderAudioWaveform(videoEl ? videoEl.currentTime : 0, dur);

    return ZOOM_STEPS;
  }

  // Update playhead needle, progress fill, and time readouts
  function updatePlayheadUI(curTime, duration) {
    if (!tlPlayheadEl || !tlProgressEl) return;
    const dur = duration > 0 ? duration : 1;
    const clampedCur = Math.max(0, Math.min(dur, curTime));
    const pct = (clampedCur / dur) * 100;

    tlPlayheadEl.style.left = `${pct}%`;
    tlProgressEl.style.width = `${pct}%`;

    if (tlCurTimeEl) tlCurTimeEl.textContent = formatTimeMs(clampedCur);
    if (tlDurTimeEl) tlDurTimeEl.textContent = formatTimeMs(dur);
    const playing = !!(videoEl && !videoEl.paused);
    if (tlPlayIconEl) {
      tlPlayIconEl.className = playing ? 'fas fa-pause' : 'fas fa-play';
    }
    if (tlPlayBtnEl) {
      tlPlayBtnEl.style.color = playing ? '#34d399' : '#38bdf8';
      tlPlayBtnEl.style.borderColor = playing ? 'rgba(16, 185, 129, 0.55)' : '#334155';
      tlPlayBtnEl.style.background = playing ? 'rgba(16, 185, 129, 0.16)' : '#1e293b';
    }
    if (tlAudioPlayheadEl) {
      tlAudioPlayheadEl.style.left = `${pct}%`;
    }
    if (tlAudioLaneEl && tlAudioLaneEl.style.display !== 'none') {
      renderAudioWaveform(clampedCur, dur);
    }

    if (isFollowPlayhead() && !isTlDragging && tlScrollEl && tlScrollEl.scrollWidth > tlScrollEl.clientWidth) {
      const playheadX = (clampedCur / dur) * tlScrollEl.scrollWidth;
      const viewLeft = tlScrollEl.scrollLeft;
      const viewRight = viewLeft + tlScrollEl.clientWidth;
      const margin = Math.min(48, tlScrollEl.clientWidth * 0.15);
      if (playheadX < viewLeft + margin || playheadX > viewRight - margin) {
        const maxScroll = Math.max(0, tlScrollEl.scrollWidth - tlScrollEl.clientWidth);
        const targetScroll = playheadX - (tlScrollEl.clientWidth * 0.25);
        tlScrollEl.scrollLeft = Math.max(0, Math.min(maxScroll, targetScroll));
      }
    }
  }

  function startPlayheadRaf() {
    if (playheadRafId) return;
    const tick = () => {
      if (!videoEl || videoEl.paused || videoEl.ended) {
        playheadRafId = null;
        return;
      }
      updatePlayheadUI(videoEl.currentTime, getVideoDuration());
      syncTtsPlayback();
      updateTtsCaptionHighlights(videoEl.currentTime);
      playheadRafId = requestAnimationFrame(tick);
    };
    playheadRafId = requestAnimationFrame(tick);
  }

  function stopPlayheadRaf() {
    if (playheadRafId) {
      cancelAnimationFrame(playheadRafId);
      playheadRafId = null;
    }
  }

  // Seeking state & playback position updates (single-flight + throttled to avoid saturating software decoders on Linux)
  let pendingSeekTarget = null;
  let seekThrottleTimer = null;
  let seekIdleTimer = null;
  let seekStallTimer = null;
  let lastSeekDispatchedAt = 0;

  function flushPendingSeek(immediate = false) {
    if (!videoEl || pendingSeekTarget === null) return;
    if (!immediate && videoEl.seeking) return;

    const now = performance.now();
    const elapsed = now - lastSeekDispatchedAt;
    const minInterval = 240;
    if (!immediate && elapsed < minInterval) {
      if (!seekThrottleTimer) {
        seekThrottleTimer = setTimeout(() => {
          seekThrottleTimer = null;
          flushPendingSeek(false);
        }, minInterval - elapsed);
      }
      return;
    }

    if (seekThrottleTimer) {
      clearTimeout(seekThrottleTimer);
      seekThrottleTimer = null;
    }

    const target = pendingSeekTarget;
    pendingSeekTarget = null;

    if (Math.abs(videoEl.currentTime - target) > 0.02) {
      lastSeekDispatchedAt = now;
      videoEl.currentTime = target;
      if (seekStallTimer) clearTimeout(seekStallTimer);
      seekStallTimer = setTimeout(() => {
        seekStallTimer = null;
        if (pendingSeekTarget !== null) flushPendingSeek(true);
      }, 450);
    }
  }

  function safeSeek(targetTime) {
    if (!videoEl) return;
    const dur = getVideoDuration();
    const clampedTime = Math.max(0, Math.min(dur, targetTime));

    // Virtual media adapters (e.g. Live Whiteboard, Terminal Cast) support instant zero-lag seeking
    if (nativeVideoEl && videoEl !== nativeVideoEl) {
      pendingSeekTarget = null;
      videoEl.currentTime = clampedTime;
      updatePlayheadUI(clampedTime, dur);
      render();
      updateTtsCaptionHighlights(clampedTime);
      return;
    }

    pendingSeekTarget = clampedTime;
    updatePlayheadUI(clampedTime, dur);
    render();
    updateTtsCaptionHighlights(clampedTime);

    if (seekIdleTimer) clearTimeout(seekIdleTimer);
    seekIdleTimer = setTimeout(() => {
      seekIdleTimer = null;
      if (pendingSeekTarget !== null && !videoEl.seeking) {
        flushPendingSeek(true);
      }
    }, 140);

    flushPendingSeek(false);
  }

  function togglePlayPause() {
    if (!videoEl) return;
    if (videoEl.paused) {
      // Preload & decode any uncached TTS clips on this step so audio starts in exact sync from frame 0
      if (isTtsEnabled() && !videoEl.muted) {
        const curT = videoEl.currentTime || 0;
        const dur = getVideoDuration();
        const startT = (videoEl.ended || (dur > 0 && curT >= dur - 0.1)) ? 0 : curT;
        const missingTts = annotations.filter((a) => {
          if (a.type !== 'tts') return false;
          const t = String(a.text || '').trim();
          if (!t || a.endTime < startT - 0.1) return false;
          const key = getTtsCacheKey(t, a.voice || getDefaultTtsVoice(), a.rate || getDefaultTtsRate());
          return !ttsDecodedBufferMap.has(key);
        });
        if (missingTts.length > 0) {
          ensureTtsAudioContext();
          const token = ++ttsPlayPreloadToken;
          const recId = currentRecordingId;
          showToast(`Preparing TTS audio (${missingTts.length})...`, 'fas fa-spinner fa-spin', '#c084fc', 8000);
          Promise.allSettled(missingTts.map(a =>
            fetchTtsClip(a.text, a.voice || getDefaultTtsVoice(), a.rate || getDefaultTtsRate())
          )).then(() => {
            if (token !== ttsPlayPreloadToken || currentRecordingId !== recId || !videoEl) return;
            const existingToast = document.querySelector('.video-ann-toast');
            if (existingToast) existingToast.remove();
            lastTimelineKey = '';
            renderTimeline(videoEl.currentTime || 0);
            if (selectedId) {
              const sel = annotations.find(a => a.id === selectedId);
              if (sel && sel.type === 'tts') updateTtsStatusUI(sel);
            }
            const p = videoEl.play();
            if (p !== undefined) p.catch(() => {});
            updatePlayheadUI(videoEl.currentTime, getVideoDuration());
          });
          return;
        }
      }
      ensureTtsAudioContext();
      const p = videoEl.play();
      if (p !== undefined) p.catch(() => {});
    } else {
      ttsPlayPreloadToken++;
      videoEl.pause();
    }
    updatePlayheadUI(videoEl.currentTime, getVideoDuration());
  }

  // Dragging state for timeline segments (trimming start/end, moving entire time span)
  let isTlDragging = false;
  let tlDragState = null;

  function startTimelineDrag(e, annId, dragType) {
    const ann = annotations.find(a => a.id === annId);
    if (!ann || !tlTrackEl) return;

    selectAnnotation(annId);

    const trackRect = tlTrackEl.getBoundingClientRect();
    const duration = getVideoDuration();

    isTlDragging = true;
    tlDragState = {
      annId,
      type: dragType,
      startX: e.clientX,
      startY: e.clientY,
      origStart: ann.startTime,
      origEnd: ann.endTime,
      origLane: typeof ann.lane === 'number' ? ann.lane : 0,
      duration: duration,
      trackWidth: tlInnerEl ? (tlInnerEl.clientWidth || 1) : Math.max(1, trackRect.width - 22)
    };

    window.addEventListener('mousemove', onTimelineDragMove, true);
    window.addEventListener('mouseup', onTimelineDragEnd, true);
  }

  function onTimelineDragMove(e) {
    if (!isTlDragging || !tlDragState) return;
    e.preventDefault();
    e.stopPropagation();

    const { annId, type, startX, startY, origStart, origEnd, origLane, duration, trackWidth } = tlDragState;
    const ann = annotations.find(a => a.id === annId);
    if (!ann) return;

    const deltaPx = e.clientX - startX;
    const deltaSec = (deltaPx / trackWidth) * duration;

    if (type === 'trim-start') {
      let newStart = origStart + deltaSec;
      newStart = Math.max(0, Math.min(ann.endTime - 0.2, newStart));
      newStart = Math.round(newStart * 10) / 10;
      ann.startTime = newStart;
      if (videoEl) safeSeek(newStart);
    } else if (type === 'trim-end') {
      let newEnd = origEnd + deltaSec;
      newEnd = Math.round(newEnd * 10) / 10;
      newEnd = Math.max(ann.startTime + 0.2, Math.min(duration, newEnd));
      ann.endTime = newEnd;
      if (videoEl) safeSeek(newEnd);
    } else if (type === 'move-span') {
      const span = origEnd - origStart;
      let newStart = origStart + deltaSec;
      newStart = Math.max(0, Math.min(duration - span, newStart));
      newStart = Math.round(newStart * 10) / 10;
      ann.startTime = newStart;
      ann.endTime = Math.min(duration, Math.round((newStart + span) * 10) / 10);
      if (videoEl) safeSeek(newStart);

      // Allow intentional vertical dragging between lanes without sudden jumping
      const deltaY = e.clientY - startY;
      const laneStep = 29; // laneHeight (24) + laneGap (5)
      const laneShift = Math.round(deltaY / laneStep);
      const maxAvailableLanes = getTotalLanes();
      const targetLane = Math.max(0, Math.min(maxAvailableLanes, origLane + laneShift));
      ann.lane = targetLane;
    }

    if (videoEl) updatePlayheadUI(videoEl.currentTime, duration);
    render(true);
  }

  function onTimelineDragEnd(e) {
    if (!isTlDragging) return;
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const draggedAnn = tlDragState ? annotations.find(a => a.id === tlDragState.annId) : null;
    isTlDragging = false;
    tlDragState = null;
    window.removeEventListener('mousemove', onTimelineDragMove, true);
    window.removeEventListener('mouseup', onTimelineDragEnd, true);
    if (draggedAnn) {
      resolveLaneCollision(draggedAnn);
      render(true);
    }
    scheduleAutosave();
  }

  // Timeline track visibility & collapse helpers
  function isTimelineVisible() {
    return localStorage.getItem('ctlabs_video_timeline_visible') !== 'false';
  }

  function isTimelineCollapsed() {
    return localStorage.getItem('ctlabs_video_timeline_collapsed') === 'true';
  }

  function updateTimelineToggleBtnUI(visible) {
    if (tlToggleBtnEl) {
      tlToggleBtnEl.style.borderColor = visible ? '#38bdf8' : '#475569';
      tlToggleBtnEl.style.background = visible ? 'rgba(56, 189, 248, 0.16)' : '#1e293b';
      tlToggleBtnEl.style.color = visible ? '#38bdf8' : '#94a3b8';
      tlToggleBtnEl.title = visible ? 'Hide timeline track' : 'Show timeline track';
    }
    if (tlSettingTimelineCheckboxEl) {
      tlSettingTimelineCheckboxEl.checked = !!visible;
    }
  }

  function updateTimelineCollapsedUI(collapsed) {
    if (tlScrollEl) {
      tlScrollEl.style.display = collapsed ? 'none' : 'block';
    }
    if (tlCollapseIconEl) {
      tlCollapseIconEl.className = collapsed ? 'fas fa-chevron-up' : 'fas fa-chevron-down';
    }
    if (tlCollapseBtnEl) {
      tlCollapseBtnEl.title = collapsed ? 'Expand timeline lanes' : 'Collapse timeline lanes';
      tlCollapseBtnEl.style.color = collapsed ? '#fbbf24' : '#94a3b8';
      tlCollapseBtnEl.style.borderColor = collapsed ? 'rgba(245, 158, 11, 0.5)' : '#334155';
      tlCollapseBtnEl.style.background = collapsed ? 'rgba(245, 158, 11, 0.14)' : '#1e293b';
    }
  }

  function isAudioLaneVisible() {
    return localStorage.getItem('ctlabs_video_audio_lane_visible') !== 'false';
  }

  function isFollowPlayhead() {
    return localStorage.getItem('ctlabs_video_follow_playhead') !== 'false';
  }

  function updateFollowPlayheadBtnUI() {
    if (!tlFollowBtnEl) return;
    const on = isFollowPlayhead();
    tlFollowBtnEl.style.borderColor = on ? '#38bdf8' : '#334155';
    tlFollowBtnEl.style.background = on ? 'rgba(56, 189, 248, 0.16)' : 'transparent';
    tlFollowBtnEl.style.color = on ? '#38bdf8' : '#94a3b8';
    tlFollowBtnEl.title = on ? 'Follow playhead when zoomed (ON)' : 'Follow playhead when zoomed (OFF)';
  }

  function toggleAudioLane(explicitState) {
    const cur = isAudioLaneVisible();
    const next = (explicitState !== undefined) ? explicitState : !cur;
    localStorage.setItem('ctlabs_video_audio_lane_visible', next ? 'true' : 'false');
    if (tlSettingAudioLaneCheckboxEl) tlSettingAudioLaneCheckboxEl.checked = next;
    renderAudioWaveform(videoEl ? videoEl.currentTime : 0, getVideoDuration());
    updateOverlayBounds();
    render();
  }

  function setAudioPeaks(id, peaks) {
    if (!id) return;
    audioWaveformCache.set(id, peaks || null);
    if (currentRecordingId === id) {
      lastWaveformKey = '';
      renderAudioWaveform(videoEl ? videoEl.currentTime : 0, getVideoDuration());
      updateOverlayBounds();
    }
  }

  function loadAudioWaveform(id, srcUrl) {
    if (!id) return;
    if (audioWaveformCache.has(id)) {
      renderAudioWaveform(videoEl ? videoEl.currentTime : 0, getVideoDuration());
      return;
    }
    if (!srcUrl || (nativeVideoEl && videoEl !== nativeVideoEl)) return;
    if (audioWaveformLoadingId === id) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    audioWaveformLoadingId = id;
    fetch(srcUrl, { credentials: 'same-origin' })
      .then(r => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.arrayBuffer();
      })
      .then(buf => {
        const ctx = new AudioContextClass();
        return ctx.decodeAudioData(buf).then(audioBuf => {
          try { ctx.close(); } catch (_) {}
          return audioBuf;
        }).catch(err => {
          try { ctx.close(); } catch (_) {}
          throw err;
        });
      })
      .then(audioBuf => {
        if (!audioBuf || audioBuf.numberOfChannels === 0 || audioBuf.length === 0) {
          audioWaveformCache.set(id, null);
          return;
        }
        const raw = audioBuf.getChannelData(0);
        const buckets = 400;
        const blockSize = Math.max(1, Math.floor(raw.length / buckets));
        const peaks = new Float32Array(buckets);
        let maxPeak = 0;
        for (let i = 0; i < buckets; i++) {
          const start = i * blockSize;
          const end = Math.min(raw.length, start + blockSize);
          let peak = 0;
          for (let j = start; j < end; j++) {
            const abs = Math.abs(raw[j]);
            if (abs > peak) peak = abs;
          }
          peaks[i] = peak;
          if (peak > maxPeak) maxPeak = peak;
        }
        if (maxPeak < 0.001) {
          audioWaveformCache.set(id, null);
        } else {
          // Normalize peaks cleanly
          for (let i = 0; i < buckets; i++) {
            peaks[i] = Math.min(1, peaks[i] / maxPeak);
          }
          audioWaveformCache.set(id, peaks);
        }
      })
      .catch(() => {
        audioWaveformCache.set(id, null);
      })
      .finally(() => {
        if (audioWaveformLoadingId === id) audioWaveformLoadingId = null;
        if (currentRecordingId === id) {
          renderAudioWaveform(videoEl ? videoEl.currentTime : 0, getVideoDuration());
          updateOverlayBounds();
        }
      });
  }

  let lastWaveformKey = '';
  function renderAudioWaveform(curTime, duration) {
    if (!tlAudioLaneEl || !tlAudioCanvasEl) return;
    const peaks = currentRecordingId ? audioWaveformCache.get(currentRecordingId) : null;
    const show = isAudioLaneVisible() && peaks && peaks.length > 0;
    tlAudioLaneEl.style.display = show ? 'block' : 'none';
    if (!show) {
      lastWaveformKey = '';
      return;
    }

    const dpr = window.devicePixelRatio || 1;
    const cssW = tlAudioCanvasEl.clientWidth || 1;
    const cssH = tlAudioCanvasEl.clientHeight || 28;
    const targetW = Math.max(1, Math.round(cssW * dpr));
    const targetH = Math.max(1, Math.round(cssH * dpr));

    const dur = duration > 0 ? duration : 1;
    const playPct = Math.max(0, Math.min(1, (curTime || 0) / dur));
    const bucketIdx = Math.round(playPct * 200);
    const wfKey = `${currentRecordingId}|${targetW}|${targetH}|${bucketIdx}`;
    if (wfKey === lastWaveformKey) return;
    lastWaveformKey = wfKey;

    if (tlAudioCanvasEl.width !== targetW || tlAudioCanvasEl.height !== targetH) {
      tlAudioCanvasEl.width = targetW;
      tlAudioCanvasEl.height = targetH;
    }

    const ctx = tlAudioCanvasEl.getContext('2d');
    ctx.clearRect(0, 0, targetW, targetH);

    const midY = targetH / 2;
    const step = targetW / peaks.length;
    const barW = Math.max(1 * dpr, step * 0.72);

    for (let i = 0; i < peaks.length; i++) {
      const barPct = i / peaks.length;
      ctx.fillStyle = barPct <= playPct ? '#38bdf8' : '#475569';
      const amp = Math.max(2 * dpr, peaks[i] * (targetH * 0.86));
      const x = i * step;
      ctx.fillRect(x, midY - amp / 2, barW, amp);
    }
  }

  function toggleTimelineCollapsed(explicitState) {
    const cur = isTimelineCollapsed();
    const next = (explicitState !== undefined) ? explicitState : !cur;
    localStorage.setItem('ctlabs_video_timeline_collapsed', next ? 'true' : 'false');
    updateTimelineCollapsedUI(next);
    updateOverlayBounds();
    render();
  }

  function toggleTimeline(explicitState) {
    const cur = isTimelineVisible();
    const next = (explicitState !== undefined) ? explicitState : !cur;
    localStorage.setItem('ctlabs_video_timeline_visible', next ? 'true' : 'false');
    if (trayEl) {
      trayEl.style.display = next ? 'flex' : 'none';
    }
    updateTimelineToggleBtnUI(next);
    if (next) {
      const curTime = videoEl ? videoEl.currentTime : 0;
      renderTimeline(curTime);
    }
    updateOverlayBounds();
    render();
  }

  // Render video annotations timeline track (memoized to avoid DOM rebuilds on playhead moves)
  let lastTimelineKey = '';
  function renderTimeline(curTime) {
    if (!trayEl) return;
    const isVisible = isTimelineVisible();
    trayEl.style.display = isVisible ? 'flex' : 'none';
    updateTimelineToggleBtnUI(isVisible);
    if (!isVisible) {
      lastTimelineKey = '';
      return;
    }

    updateTimelineCollapsedUI(isTimelineCollapsed());

    const duration = getVideoDuration();
    renderTimelineRuler(duration);
    updatePlayheadUI(curTime, duration);

    // Ensure all annotations have stable assigned lanes
    ensureLanes();
    const totalLanes = getTotalLanes();

    const tlKey = `${isEditMode ? '1' : '0'}|${selectedId || ''}|${totalLanes}|${duration.toFixed(2)}|` +
      annotations.map(a => {
        const isActive = (curTime >= a.startTime && curTime <= a.endTime) ? '1' : '0';
        let ttsKeyPart = '';
        if (a.type === 'tts') {
          const m = getTtsFitMetrics(a);
          ttsKeyPart = `:${m.knownDur.toFixed(2)}:${m.effectiveDur.toFixed(1)}:${m.isEstimate ? 'e' : 'x'}`;
        }
        return `${a.id}:${a.type}:${a.startTime}:${a.endTime}:${a.lane || 0}:${a.color || ''}:${a.text || ''}:${a.badge || ''}:${a.targetStepId || ''}:${isActive}${ttsKeyPart}`;
      }).join(';');

    if (tlKey === lastTimelineKey) {
      return;
    }
    lastTimelineKey = tlKey;

    // Update annotation count
    if (tlCountNumEl) {
      tlCountNumEl.textContent = annotations.length;
    }
    updateTtsTimelineButtonsUI();

    // Update lanes badge in timeline header
    if (tlLanesBadgeEl) {
      if (totalLanes > 1) {
        tlLanesBadgeEl.style.display = 'inline-flex';
        if (tlLanesNumEl) tlLanesNumEl.textContent = totalLanes;
      } else {
        tlLanesBadgeEl.style.display = 'none';
      }
    }

    // Dynamic track rail height calculation
    const laneHeight = 24;
    const laneGap = 5;
    const trackPadY = 5;
    const totalTrackHeight = trackPadY * 2 + totalLanes * laneHeight + (totalLanes - 1) * laneGap;
    if (tlTrackEl) {
      tlTrackEl.style.height = `${totalTrackHeight}px`;
    }

    // Render subtle background lane guide rails if multiple lanes exist
    if (tlLaneGuidesEl) {
      tlLaneGuidesEl.innerHTML = '';
      if (totalLanes > 1) {
        for (let l = 0; l < totalLanes; l++) {
          const guide = document.createElement('div');
          const guideTop = trackPadY + l * (laneHeight + laneGap);
          guide.style.cssText = `
            position: absolute;
            top: ${guideTop}px;
            left: 10px;
            right: 10px;
            height: ${laneHeight}px;
            border-radius: 4px;
            background: ${l % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(255,255,255,0.035)'};
            border: 1px dashed rgba(255,255,255,0.06);
            pointer-events: none;
          `;
          tlLaneGuidesEl.appendChild(guide);
        }
      }
    }

    // Update selected info in timeline header
    if (tlSelInfoEl) {
      const selAnn = annotations.find(a => a.id === selectedId);
      if (selAnn) {
        tlSelInfoEl.style.display = 'flex';
        let icon = 'fas fa-comment-dots';
        if (selAnn.type === 'arrow') icon = 'fas fa-location-arrow';
        if (selAnn.type === 'rect') icon = 'far fa-square';
        if (selAnn.type === 'highlight') icon = 'fas fa-highlighter';
        if (selAnn.type === 'badge') icon = 'fas fa-certificate';
        if (selAnn.type === 'text') icon = 'fas fa-font';
        if (selAnn.type === 'tts') icon = 'fas fa-microphone-alt';

        if (tlSelLabelEl) {
          const title = selAnn.text || selAnn.type;
          tlSelLabelEl.innerHTML = `<i class="${icon}" style="color: ${selAnn.color || '#38bdf8'}; margin-right: 4px;"></i>${escapeHtml(title)}`;
        }
        if (tlSelTimeEl) {
          let timeStr = `${formatTime(selAnn.startTime)} - ${formatTime(selAnn.endTime)}`;
          if (selAnn.type === 'tts' && String(selAnn.text || '').trim()) {
            const m = getTtsFitMetrics(selAnn);
            const durTag = m.isEstimate ? `~${m.effectiveDur.toFixed(1)}s` : `${m.effectiveDur.toFixed(1)}s`;
            if (m.overflowMedia > 0.15) {
              timeStr += ` \u00B7 \u26A0 ${durTag} (+${m.overflowMedia.toFixed(1)}s over)`;
              tlSelTimeEl.style.color = '#fca5a5';
            } else if (m.overflowSlot > 0.2) {
              timeStr += ` \u00B7 \u26A0 ${durTag}`;
              tlSelTimeEl.style.color = '#fcd34d';
            } else {
              timeStr += ` \u00B7 ${durTag}`;
              tlSelTimeEl.style.color = '#94a3b8';
            }
          } else {
            tlSelTimeEl.style.color = '#94a3b8';
          }
          tlSelTimeEl.textContent = timeStr;
        }
        if (tlSelLaneNumEl) {
          tlSelLaneNumEl.textContent = (typeof selAnn.lane === 'number' ? selAnn.lane : 0) + 1;
        }
      } else {
        tlSelInfoEl.style.display = 'none';
      }
    }

    if (!tlSegmentsEl) return;
    tlSegmentsEl.innerHTML = '';

    const sorted = [...annotations].sort((a, b) => a.startTime - b.startTime);
    sorted.forEach((ann) => {
      const seg = document.createElement('div');
      seg.className = 'video-tl-segment';
      seg.setAttribute('data-id', ann.id);

      const isActive = curTime >= ann.startTime && curTime <= ann.endTime;
      const isSelected = ann.id === selectedId;
      const color = ann.color || '#38bdf8';

      const lane = typeof ann.lane === 'number' ? ann.lane : 0;
      const segTop = trackPadY + lane * (laneHeight + laneGap);

      const leftPct = Math.max(0, Math.min(100, (ann.startTime / duration) * 100));
      const rightPct = Math.max(0, Math.min(100, (ann.endTime / duration) * 100));
      const rawWidthPct = Math.max(1.2, rightPct - leftPct);
      const isAtClipEnd = rightPct >= 99.2;

      let icon = 'fas fa-comment-dots';
      if (ann.type === 'arrow') icon = 'fas fa-location-arrow';
      if (ann.type === 'rect') icon = 'far fa-square';
      if (ann.type === 'highlight') icon = 'fas fa-highlighter';
      if (ann.type === 'badge') icon = 'fas fa-certificate';
      if (ann.type === 'text') icon = 'fas fa-font';
      if (ann.type === 'tts') icon = 'fas fa-microphone-alt';

      const labelText = ann.text ? (ann.text.length > 18 ? ann.text.substring(0, 16) + '..' : ann.text) : (ann.type === 'badge' ? `#${ann.badge || 1}` : (ann.type === 'tts' ? 'TTS Voiceover' : ann.type));

      let ttsMetrics = null;
      let ttsOverflowMedia = false;
      let ttsOverflowSlot = false;
      if (ann.type === 'tts' && String(ann.text || '').trim()) {
        ttsMetrics = getTtsFitMetrics(ann);
        ttsOverflowMedia = ttsMetrics.overflowMedia > 0.15;
        ttsOverflowSlot = !ttsOverflowMedia && ttsMetrics.overflowSlot > 0.2;

        // If audio fits in media but extends past the current segment's endTime, render a dashed ghost extension bar
        if (ttsOverflowSlot && duration > 0) {
          const audioEndPct = Math.min(100, ((ann.startTime + ttsMetrics.effectiveDur) / duration) * 100);
          const ghostLeftPct = Math.max(leftPct, rightPct);
          const ghostWidthPct = Math.max(0.8, audioEndPct - ghostLeftPct);
          if (ghostWidthPct > 0.3) {
            const ghost = document.createElement('div');
            ghost.className = 'video-tl-tts-ghost';
            ghost.title = `TTS audio (${ttsMetrics.isEstimate ? '~' : ''}${ttsMetrics.effectiveDur.toFixed(1)}s) extends to ${formatTime(ann.startTime + ttsMetrics.effectiveDur, true)} — click Fit to expand segment`;
            ghost.style.cssText = `
              position: absolute;
              left: ${ghostLeftPct}%;
              width: ${ghostWidthPct}%;
              top: ${segTop + 2}px;
              height: ${laneHeight - 4}px;
              background: repeating-linear-gradient(-45deg, rgba(245, 158, 11, 0.18), rgba(245, 158, 11, 0.18) 4px, rgba(168, 85, 247, 0.08) 4px, rgba(168, 85, 247, 0.08) 8px);
              border: 1px dashed rgba(251, 191, 36, 0.65);
              border-left: none;
              border-radius: 0 4px 4px 0;
              box-sizing: border-box;
              pointer-events: none;
              z-index: 4;
            `;
            tlSegmentsEl.appendChild(ghost);
          }
        }
      }

      const segBorder = isSelected
        ? (ttsOverflowMedia ? '2px solid #f87171' : '2px solid #ffffff')
        : (ttsOverflowMedia ? '1.5px solid #f87171' : (ttsOverflowSlot ? '1.5px solid #f59e0b' : `1.5px solid ${color}`));

      seg.style.cssText = `
        position: absolute;
        ${isAtClipEnd ? `right: 0px; width: ${rawWidthPct}%; min-width: 24px; max-width: 100%;` : `left: ${leftPct}%; width: ${rawWidthPct}%; min-width: 24px; max-width: calc(100% - ${leftPct}%);`}
        top: ${segTop}px;
        height: ${laneHeight}px;
        background: ${ttsOverflowMedia ? 'linear-gradient(90deg, rgba(192,132,252,0.28) 0%, rgba(239,68,68,0.34) 100%)' : hexToRgba(color, isActive ? 0.45 : 0.22)};
        border: ${segBorder};
        ${ttsOverflowMedia ? 'border-right: 4px solid #ef4444;' : ''}
        border-radius: 4px;
        box-shadow: ${isSelected ? `0 0 10px ${ttsOverflowMedia ? '#ef4444' : color}, inset 0 0 4px ${ttsOverflowMedia ? '#ef4444' : color}` : (isActive ? `0 0 6px ${color}` : 'none')};
        display: flex;
        align-items: center;
        padding: 0 4px;
        gap: 4px;
        box-sizing: border-box;
        overflow: hidden;
        cursor: pointer;
        z-index: ${isSelected ? 15 : (isActive ? 12 : 5)};
        transition: border 0.15s, box-shadow 0.15s;
        white-space: nowrap;
      `;

      let segTitle = `${ann.type.toUpperCase()}: ${ann.text || ''} (${formatTime(ann.startTime)} - ${formatTime(ann.endTime)})`;
      if (ttsMetrics) {
        const dStr = `${ttsMetrics.isEstimate ? '~' : ''}${ttsMetrics.effectiveDur.toFixed(1)}s`;
        if (ttsOverflowMedia) {
          segTitle += ` | \u26A0 Audio ${dStr} exceeds remaining clip (${ttsMetrics.remainingMedia.toFixed(1)}s) by +${ttsMetrics.overflowMedia.toFixed(1)}s — will be cut off at end!`;
        } else if (ttsOverflowSlot) {
          segTitle += ` | \u26A0 Audio ${dStr} is longer than segment (${ttsMetrics.slotDur.toFixed(1)}s) — click Fit`;
        } else {
          segTitle += ` | Audio ${dStr}`;
        }
      }
      seg.title = segTitle;

      // Inner label
      const content = document.createElement('div');
      content.style.cssText = `
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 11px;
        color: #f8fafc;
        flex: 1;
        overflow: hidden;
        pointer-events: none;
      `;

      let stepBadgeHtml = '';
      if (ann.targetStepId) {
        const stepInfo = getStepInfo(ann.targetStepId);
        stepBadgeHtml = `<span style="background: rgba(56,189,248,0.3); border: 1px solid #38bdf8; border-radius: 3px; padding: 0 3px; font-size: 9px; color: #38bdf8; flex-shrink: 0;">➜ ${stepInfo.shortLabel}</span>`;
      }

      let ttsWarnBadgeHtml = '';
      if (ttsOverflowMedia) {
        const pref = ttsMetrics.isEstimate ? '~+' : '+';
        ttsWarnBadgeHtml = `<span style="margin-left: auto; background: rgba(127, 29, 29, 0.9); border: 1px solid #f87171; border-radius: 3px; padding: 0 4px; font-size: 9.5px; font-weight: 700; font-family: ui-monospace, monospace; color: #fecaca; flex-shrink: 0; display: inline-flex; align-items: center; gap: 3px;"><i class="fas fa-exclamation-triangle" style="font-size: 8.5px; color: #f87171;"></i>${pref}${ttsMetrics.overflowMedia.toFixed(1)}s</span>`;
      } else if (ttsOverflowSlot) {
        const pref = ttsMetrics.isEstimate ? '~' : '';
        ttsWarnBadgeHtml = `<span style="margin-left: auto; background: rgba(120, 53, 15, 0.88); border: 1px solid #fbbf24; border-radius: 3px; padding: 0 4px; font-size: 9.5px; font-weight: 700; font-family: ui-monospace, monospace; color: #fde68a; flex-shrink: 0; display: inline-flex; align-items: center; gap: 3px;"><i class="fas fa-exclamation-circle" style="font-size: 8.5px; color: #fbbf24;"></i>${pref}${ttsMetrics.effectiveDur.toFixed(1)}s</span>`;
      }

      content.innerHTML = `
        <i class="${icon}" style="color: ${ttsOverflowMedia ? '#f87171' : color}; font-size: 10px; flex-shrink: 0;"></i>
        <span style="overflow: hidden; text-overflow: ellipsis; font-weight: 500;">${escapeHtml(labelText)}</span>
        ${stepBadgeHtml}
        ${ttsWarnBadgeHtml}
      `;
      seg.appendChild(content);

      // Left & right trim handles in edit mode
      if (isEditMode) {
        const leftHandle = document.createElement('div');
        leftHandle.className = 'video-tl-handle-left';
        leftHandle.title = 'Drag to adjust start time';
        leftHandle.style.cssText = `
          position: absolute;
          left: 0;
          top: 0;
          bottom: 0;
          width: 6px;
          cursor: ew-resize;
          background: rgba(255,255,255,0.25);
          border-right: 1px solid rgba(255,255,255,0.4);
          z-index: 2;
        `;
        leftHandle.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          startTimelineDrag(e, ann.id, 'trim-start');
        });
        seg.appendChild(leftHandle);

        const rightHandle = document.createElement('div');
        rightHandle.className = 'video-tl-handle-right';
        rightHandle.title = 'Drag to adjust end time';
        rightHandle.style.cssText = `
          position: absolute;
          right: 0;
          top: 0;
          bottom: 0;
          width: 6px;
          cursor: ew-resize;
          background: rgba(255,255,255,0.25);
          border-left: 1px solid rgba(255,255,255,0.4);
          z-index: 2;
        `;
        rightHandle.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          startTimelineDrag(e, ann.id, 'trim-end');
        });
        seg.appendChild(rightHandle);
      }

      // Drag segment body to shift start & end times together in edit mode
      seg.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        if (e.target.classList.contains('video-tl-handle-left') || e.target.classList.contains('video-tl-handle-right')) return;
        if (isEditMode) {
          e.stopPropagation();
          startTimelineDrag(e, ann.id, 'move-span');
        }
      });

      // Right-click context menu in edit mode
      seg.addEventListener('contextmenu', (e) => {
        if (!isEditMode) return;
        e.preventDefault();
        e.stopPropagation();
        selectAnnotation(ann.id);
        showTimelineContextMenu(e, ann);
      });

      // Click to seek and select
      seg.addEventListener('click', (e) => {
        e.stopPropagation();
        if (videoEl) {
          videoEl.currentTime = ann.startTime;
          videoEl.pause();
        }
        selectAnnotation(ann.id);
      });

      tlSegmentsEl.appendChild(seg);
    });
  }

  // Alias for backward compatibility
  function renderTimelineChips(curTime) {
    renderTimeline(curTime);
  }

  // Update properties inputs in toolbar
  function updatePropertiesPanel() {
    const ann = annotations.find(a => a.id === selectedId);

    // Delete button in toolbar
    const deleteBtn = document.getElementById('video-ann-delete-btn');
    if (deleteBtn) {
      deleteBtn.style.display = (ann && isEditMode) ? 'inline-flex' : 'none';
    }

    // Badge counter group
    const badgeGroupEl = document.getElementById('video-ann-badge-group');
    const badgeNumInput = document.getElementById('video-ann-badge-num');
    if (badgeGroupEl) {
      const isBadge = (activeTool === 'badge') || (ann && ann.type === 'badge');
      badgeGroupEl.style.display = isBadge ? 'inline-flex' : 'none';
      if (ann && ann.type === 'badge' && badgeNumInput && activeTool !== 'badge') {
        badgeNumInput.value = ann.badge || '1';
      }
    }

    // Stroke width buttons
    const strokeBtns = document.querySelectorAll('.video-ann-stroke-btn');
    const currentStroke = ann ? (ann.strokeWidth || 4) : activeStrokeWidth;
    strokeBtns.forEach(btn => {
      const w = parseInt(btn.getAttribute('data-width'), 10);
      btn.classList.toggle('active', w === currentStroke);
    });

    // Font size input
    const fontInput = document.getElementById('video-ann-font-size-input');
    if (fontInput) {
      fontInput.value = ann ? (ann.fontSize || (ann.type === 'text' ? 16 : 13)) : activeFontSize;
    }

    // Color swatches in main palette
    const colorSwatches = document.querySelectorAll('.video-ann-color-btn');
    const currentColor = ann ? ann.color : activeColor;
    colorSwatches.forEach(btn => {
      const col = btn.getAttribute('data-color');
      if (col === currentColor) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // TTS Narration Editor Bar (Row 2 of toolbar)
    if (ttsBarEl) {
      const isTtsSel = !!(ann && ann.type === 'tts' && isEditMode);
      ttsBarEl.style.display = isTtsSel ? 'flex' : 'none';
      if (isTtsSel) {
        if (ttsTextEl && document.activeElement !== ttsTextEl) {
          ttsTextEl.value = ann.text || '';
        }
        if (ttsVoiceEl) {
          const v = ann.voice || getDefaultTtsVoice();
          if (Array.from(ttsVoiceEl.options).some(o => o.value === v)) {
            ttsVoiceEl.value = v;
          }
        }
        if (ttsRateEl) {
          const r = ann.rate || getDefaultTtsRate();
          if (Array.from(ttsRateEl.options).some(o => o.value === r)) {
            ttsRateEl.value = r;
          }
        }
        if (ttsCaptionEl) ttsCaptionEl.checked = (ann.showCaption !== false);
        if (ttsDuckEl) {
          ttsDuckEl.checked = (ann.duckVideo !== false);
          const duckLabel = ttsDuckEl.closest('label');
          if (duckLabel) {
            const isNativeVideo = !nativeVideoEl || videoEl === nativeVideoEl;
            duckLabel.style.display = isNativeVideo ? 'inline-flex' : 'none';
          }
        }
        updateTtsStatusUI(ann);
      } else {
        updateTtsStatusUI(null);
      }
    }

    if (!propsEl) return;
    if (!ann || !isEditMode) {
      propsEl.style.display = 'none';
      return;
    }

    propsEl.style.display = 'flex';

    const titleWrapEl = document.getElementById('video-ann-title-wrap');
    const titleInputEl = document.getElementById('video-ann-title');
    if (titleWrapEl && titleInputEl) {
      if (ann.type === 'callout') {
        titleWrapEl.style.display = 'flex';
        titleInputEl.value = ann.title || 'Step Note';
      } else {
        titleWrapEl.style.display = 'none';
      }
    }

    if (startInputEl) startInputEl.value = formatTime(ann.startTime, true);
    if (endInputEl) endInputEl.value = formatTime(ann.endTime, true);
    if (textInputEl) textInputEl.value = ann.text || '';

    if (stepLinkEl) {
      const currentVal = ann.targetStepId || '';
      stepLinkEl.innerHTML = '<option value="">(None - Note only)</option>';
      const stepBtns = document.querySelectorAll('.rec-item-wrapper .rec-item');
      stepBtns.forEach((btn) => {
        const sid = btn.getAttribute('data-id');
        if (!sid || sid === currentRecordingId) return;
        const snum = btn.getAttribute('data-step') || '';
        const stitle = btn.getAttribute('data-title') || sid;
        const opt = document.createElement('option');
        opt.value = sid;
        opt.textContent = (snum ? `#${snum}: ` : '') + (stitle.length > 20 ? stitle.substring(0, 18) + '...' : stitle);
        if (sid === currentVal) opt.selected = true;
        stepLinkEl.appendChild(opt);
      });
      stepLinkEl.value = currentVal;
    }
  }

  // Dragging handlers
  function startDrag(e, annId, handle) {
    if (!isEditMode) return;
    e.preventDefault();
    e.stopPropagation();

    const ann = annotations.find(a => a.id === annId);
    if (!ann) return;

    const rect = overlayEl ? overlayEl.getBoundingClientRect() : { left: 0, top: 0, width: 800, height: 450 };
    const origX = ann.x || 30;
    const origY = ann.y || 30;

    isDragging = true;
    dragTarget = {
      annId: annId,
      handle: handle,
      startX: e.clientX,
      startY: e.clientY,
      centerX: rect.left + (origX / 100) * (rect.width || 800),
      centerY: rect.top + (origY / 100) * (rect.height || 450),
      origX: origX,
      origY: origY,
      origW: ann.w || 20,
      origH: ann.h || 15,
      origX2: ann.x2 !== undefined ? ann.x2 : (ann.x || 30) + 15,
      origY2: ann.y2 !== undefined ? ann.y2 : (ann.y || 30) - 10
    };

    window.addEventListener('mousemove', onDragMove, true);
    window.addEventListener('mouseup', onDragEnd, true);
    window.addEventListener('blur', onDragEnd, true);
  }

  function onDragMove(e) {
    if (!isDragging || !dragTarget || !overlayEl) return;
    const ann = annotations.find(a => a.id === dragTarget.annId);
    if (!ann) return;

    const ow = overlayEl.clientWidth || 800;
    const oh = overlayEl.clientHeight || 450;

    const dxPx = e.clientX - dragTarget.startX;
    const dyPx = e.clientY - dragTarget.startY;

    const dxPct = (dxPx / ow) * 100;
    const dyPct = (dyPx / oh) * 100;

    if (dragTarget.handle === 'move') {
      ann.x = Math.max(0, Math.min(95, parseFloat((dragTarget.origX + dxPct).toFixed(1))));
      ann.y = Math.max(0, Math.min(95, parseFloat((dragTarget.origY + dyPct).toFixed(1))));
      // Arrow translates both start & end together; Callout keeps anchor point pinned to video target
      if (ann.type === 'arrow' && ann.x2 !== undefined && ann.y2 !== undefined) {
        ann.x2 = Math.max(0, Math.min(100, parseFloat((dragTarget.origX2 + dxPct).toFixed(1))));
        ann.y2 = Math.max(0, Math.min(100, parseFloat((dragTarget.origY2 + dyPct).toFixed(1))));
      }
    } else if (dragTarget.handle === 'resize') {
      ann.w = Math.max(5, Math.min(95 - ann.x, parseFloat((dragTarget.origW + dxPct).toFixed(1))));
      ann.h = Math.max(4, Math.min(95 - ann.y, parseFloat((dragTarget.origH + dyPct).toFixed(1))));
    } else if (dragTarget.handle === 'tip' || dragTarget.handle === 'end') {
      ann.x2 = Math.max(0, Math.min(100, parseFloat((dragTarget.origX2 + dxPct).toFixed(1))));
      ann.y2 = Math.max(0, Math.min(100, parseFloat((dragTarget.origY2 + dyPct).toFixed(1))));
    } else if (dragTarget.handle === 'start') {
      ann.x = Math.max(0, Math.min(100, parseFloat((dragTarget.origX + dxPct).toFixed(1))));
      ann.y = Math.max(0, Math.min(100, parseFloat((dragTarget.origY + dyPct).toFixed(1))));
    } else if (dragTarget.handle === 'scale-badge') {
      const dist = Math.hypot(e.clientX - dragTarget.centerX, e.clientY - dragTarget.centerY);
      const newSize = Math.max(8, Math.min(72, Math.round(dist / (1.15 * Math.SQRT2))));
      ann.fontSize = newSize;
      activeFontSize = newSize;
    }

    render();
  }

  function onDragEnd(e) {
    if (!isDragging) return;
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    isDragging = false;
    dragTarget = null;
    window.removeEventListener('mousemove', onDragMove, true);
    window.removeEventListener('mouseup', onDragEnd, true);
    window.removeEventListener('blur', onDragEnd, true);
    render(true);
    scheduleAutosave();
  }

  function getNextBadgeNumber() {
    let next = 1;
    annotations.filter(a => a.type === 'badge').forEach(b => {
      const num = parseInt(b.badge, 10);
      if (!isNaN(num) && num >= next) next = num + 1;
    });
    return next;
  }

  // Selection
  function selectAnnotation(id) {
    selectedId = id;
    render();
  }

  // Tool Selection
  function selectTool(tool) {
    if (tool === 'tts') {
      addAnnotation('tts');
      activeTool = 'select';
    } else {
      activeTool = tool || 'select';
    }
    const toolBtns = document.querySelectorAll('.video-ann-tool-btn');
    toolBtns.forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-tool') === activeTool);
    });

    // Badge group visibility in toolbar: show when badge tool is active or a badge is selected
    const badgeGroupEl = document.getElementById('video-ann-badge-group');
    if (badgeGroupEl) {
      const ann = annotations.find(a => a.id === selectedId);
      const isBadge = (activeTool === 'badge') || (ann && ann.type === 'badge');
      badgeGroupEl.style.display = isBadge ? 'inline-flex' : 'none';
      if (activeTool === 'badge') {
        const badgeNumInput = document.getElementById('video-ann-badge-num');
        if (badgeNumInput) badgeNumInput.value = getNextBadgeNumber();
      }
    }

    if (overlayEl) {
      if (isEditMode && activeTool !== 'select') {
        overlayEl.style.pointerEvents = 'auto';
        overlayEl.style.cursor = 'crosshair';
      } else {
        overlayEl.style.pointerEvents = 'none';
        overlayEl.style.cursor = 'default';
      }
    }
  }

  // Add Annotation
  function addAnnotation(type = activeTool, posX = 35, posY = 35, customProps = {}) {
    if (!currentRecordingId) return;
    const cur = videoEl ? videoEl.currentTime : 0;
    const vDur = (videoEl && !isNaN(videoEl.duration) && videoEl.duration > 0) ? videoEl.duration : 0;
    const startTime = Math.max(0, Math.floor(cur * 10) / 10);
    let defaultEnd = Math.floor((cur + 4) * 10) / 10;
    if (vDur > 0 && defaultEnd > vDur) {
      defaultEnd = Math.max(startTime + 0.5, Math.floor(vDur * 10) / 10);
    }
    const endTime = Math.max(startTime + 0.5, defaultEnd);

    const actualType = (!type || type === 'select') ? 'callout' : type;

    // Highest badge count helper
    let nextBadge = 1;
    if (actualType === 'badge') {
      const badgeInput = document.getElementById('video-ann-badge-num');
      const manualVal = badgeInput ? parseInt(badgeInput.value, 10) : NaN;
      if (!isNaN(manualVal) && manualVal >= 1) {
        nextBadge = manualVal;
      } else {
        nextBadge = getNextBadgeNumber();
      }
    }

    // Assign lowest non-colliding lane for the new annotation
    const newLane = findNonCollidingLane(startTime, endTime);

    const newAnn = {
      id: `ann_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      type: actualType,
      color: actualType === 'tts' ? '#c084fc' : activeColor,
      fontSize: activeFontSize,
      strokeWidth: activeStrokeWidth,
      startTime: startTime,
      endTime: endTime,
      lane: newLane,
      text: actualType === 'callout' ? 'Add note here' : (actualType === 'text' ? 'Important step' : ''),
      x: posX,
      y: posY,
      w: customProps.w !== undefined ? customProps.w : 22,
      h: customProps.h !== undefined ? customProps.h : 15,
      x2: customProps.x2 !== undefined ? customProps.x2 : (actualType === 'arrow' ? Math.min(95, posX + 20) : (actualType === 'callout' ? Math.min(95, posX + 15) : undefined)),
      y2: customProps.y2 !== undefined ? customProps.y2 : (actualType === 'arrow' ? Math.max(5, posY - 15) : (actualType === 'callout' ? Math.min(95, posY + 15) : undefined)),
      badge: actualType === 'badge' ? String(nextBadge) : undefined,
      voice: actualType === 'tts' ? getDefaultTtsVoice() : undefined,
      rate: actualType === 'tts' ? getDefaultTtsRate() : undefined,
      showCaption: actualType === 'tts' ? true : undefined,
      duckVideo: actualType === 'tts' ? true : undefined,
      ...customProps
    };

    annotations.push(newAnn);
    selectedId = newAnn.id;

    if (videoEl && !videoEl.paused) {
      videoEl.pause();
    }

    // Auto-advance badge counter for next placement
    if (actualType === 'badge') {
      const badgeInput = document.getElementById('video-ann-badge-num');
      if (badgeInput) badgeInput.value = nextBadge + 1;
    }

    render();
    scheduleAutosave();

    // Auto-focus inline editable element for callout note, text, or TTS bar
    if (actualType === 'tts') {
      setTimeout(() => {
        if (ttsTextEl) {
          ttsTextEl.focus();
          ttsTextEl.select();
        }
      }, 40);
    } else if (actualType === 'callout' || actualType === 'text') {
      setTimeout(() => {
        const el = domEl ? domEl.querySelector(`[data-id="${newAnn.id}"] .video-ann-note-body, [data-id="${newAnn.id}"] .video-ann-text-body`) : null;
        if (el) {
          el.focus();
          if (window.getSelection && document.createRange) {
            const range = document.createRange();
            range.selectNodeContents(el);
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
          }
        }
      }, 70);
    }

    showToast(`Added ${actualType} annotation at ${formatTime(startTime)}`, 'fas fa-plus-circle', '#38bdf8');
  }

  // Interactive drawing of new annotations (click & drag rubber-band area selection)
  function startDrawingNew(e) {
    if (!isEditMode) return;
    if (!activeTool || activeTool === 'select') return;

    // Only start drawing on the video stage / overlay background
    if (!isStageBackgroundTarget(e.target)) {
      return;
    }

    e.preventDefault();
    if (videoEl && !videoEl.paused) {
      videoEl.pause();
    }

    const pt = getOverlayPctCoords(e.clientX, e.clientY);

    // Single-click tool: Badge
    if (activeTool === 'badge') {
      addAnnotation('badge', pt.x, pt.y);
      return;
    }

    isDrawingNew = true;
    drawState = {
      tool: activeTool,
      startX: e.clientX,
      startY: e.clientY,
      startPctX: pt.x,
      startPctY: pt.y,
      currPctX: pt.x,
      currPctY: pt.y
    };

    window.addEventListener('mousemove', onDrawingMove, true);
    window.addEventListener('mouseup', onDrawingEnd, true);
  }

  function onDrawingMove(e) {
    if (!isDrawingNew || !drawState || !overlayEl) return;
    e.preventDefault();

    const pt = getOverlayPctCoords(e.clientX, e.clientY);
    drawState.currPctX = pt.x;
    drawState.currPctY = pt.y;

    const distPx = Math.hypot(e.clientX - drawState.startX, e.clientY - drawState.startY);
    if (distPx < 4) return;

    if (!drawPreviewEl) {
      drawPreviewEl = document.createElement('div');
      drawPreviewEl.id = 'video-ann-draw-preview';
      drawPreviewEl.style.position = 'absolute';
      drawPreviewEl.style.pointerEvents = 'none';
      drawPreviewEl.style.zIndex = '70';
      overlayEl.appendChild(drawPreviewEl);
    }

    const tool = drawState.tool;
    const startX = drawState.startPctX;
    const startY = drawState.startPctY;
    const currX = drawState.currPctX;
    const currY = drawState.currPctY;

    if (tool === 'rect') {
      const minX = Math.min(startX, currX);
      const minY = Math.min(startY, currY);
      const w = Math.abs(currX - startX);
      const h = Math.abs(currY - startY);

      drawPreviewEl.innerHTML = '';
      drawPreviewEl.style.left = `${minX}%`;
      drawPreviewEl.style.top = `${minY}%`;
      drawPreviewEl.style.width = `${w}%`;
      drawPreviewEl.style.height = `${h}%`;
      drawPreviewEl.style.border = `${activeStrokeWidth}px dashed ${activeColor}`;
      drawPreviewEl.style.background = 'transparent';
      drawPreviewEl.style.borderRadius = '4px';
      drawPreviewEl.style.boxShadow = 'none';
      drawPreviewEl.style.display = 'block';
    } else if (tool === 'highlight') {
      const minX = Math.min(startX, currX);
      const minY = Math.min(startY, currY);
      const w = Math.abs(currX - startX);
      const h = Math.abs(currY - startY);

      drawPreviewEl.innerHTML = '';
      drawPreviewEl.style.left = `${minX}%`;
      drawPreviewEl.style.top = `${minY}%`;
      drawPreviewEl.style.width = `${w}%`;
      drawPreviewEl.style.height = `${h}%`;
      drawPreviewEl.style.border = 'none';
      drawPreviewEl.style.background = hexToRgba(activeColor, 0.35);
      drawPreviewEl.style.borderRadius = '4px';
      drawPreviewEl.style.boxShadow = 'none';
      drawPreviewEl.style.display = 'block';
    } else if (tool === 'arrow') {
      drawPreviewEl.style.left = '0';
      drawPreviewEl.style.top = '0';
      drawPreviewEl.style.width = '100%';
      drawPreviewEl.style.height = '100%';
      drawPreviewEl.style.border = 'none';
      drawPreviewEl.style.background = 'transparent';
      drawPreviewEl.style.boxShadow = 'none';
      drawPreviewEl.style.display = 'block';

      const ow = overlayEl.clientWidth || 800;
      const oh = overlayEl.clientHeight || 450;
      const px1 = (startX / 100) * ow;
      const py1 = (startY / 100) * oh;
      const px2 = (currX / 100) * ow;
      const py2 = (currY / 100) * oh;
      const dx = px2 - px1;
      const dy = py2 - py1;
      const angle = Math.atan2(dy, dx);
      const headLen = Math.max(12, activeStrokeWidth * 3 + 4);
      const p1x = px2 - headLen * Math.cos(angle - Math.PI / 6);
      const p1y = py2 - headLen * Math.sin(angle - Math.PI / 6);
      const p2x = px2 - headLen * Math.cos(angle + Math.PI / 6);
      const p2y = py2 - headLen * Math.sin(angle + Math.PI / 6);

      drawPreviewEl.innerHTML = `
        <svg style="width:100%;height:100%;overflow:visible;position:absolute;top:0;left:0;">
          <line x1="${px1}" y1="${py1}" x2="${px2}" y2="${py2}" stroke="${activeColor}" stroke-width="${activeStrokeWidth}" stroke-dasharray="6,4" stroke-linecap="round"/>
          <polygon points="${px2},${py2} ${p1x},${p1y} ${p2x},${p2y}" fill="${activeColor}" stroke="#ffffff" stroke-width="1.5"/>
        </svg>
      `;
    } else if (tool === 'callout') {
      drawPreviewEl.style.left = '0';
      drawPreviewEl.style.top = '0';
      drawPreviewEl.style.width = '100%';
      drawPreviewEl.style.height = '100%';
      drawPreviewEl.style.border = 'none';
      drawPreviewEl.style.background = 'transparent';
      drawPreviewEl.style.boxShadow = 'none';
      drawPreviewEl.style.display = 'block';

      const ow = overlayEl.clientWidth || 800;
      const oh = overlayEl.clientHeight || 450;
      const px1 = (startX / 100) * ow;
      const py1 = (startY / 100) * oh;
      const px2 = (currX / 100) * ow;
      const py2 = (currY / 100) * oh;

      drawPreviewEl.innerHTML = `
        <svg style="width:100%;height:100%;overflow:visible;position:absolute;top:0;left:0;">
          <line x1="${px1}" y1="${py1}" x2="${px2}" y2="${py2}" stroke="${activeColor}" stroke-width="2" stroke-dasharray="4,3"/>
          <circle cx="${px2}" cy="${py2}" r="6" fill="${activeColor}" stroke="#ffffff" stroke-width="2"/>
        </svg>
        <div style="position:absolute;left:${startX}%;top:${startY}%;border:2px dashed ${activeColor};background:${hexToRgba(activeColor, 0.2)};border-radius:6px;padding:6px 10px;color:#fff;font-size:12px;font-weight:600;box-shadow:0 4px 12px rgba(0,0,0,0.5);">
          <i class="fas fa-sticky-note" style="color:${activeColor};margin-right:5px;"></i> Note
        </div>
      `;
    } else if (tool === 'text') {
      const minX = Math.min(startX, currX);
      const minY = Math.min(startY, currY);
      const w = Math.max(12, Math.abs(currX - startX));
      const h = Math.max(6, Math.abs(currY - startY));

      drawPreviewEl.innerHTML = '';
      drawPreviewEl.style.left = `${minX}%`;
      drawPreviewEl.style.top = `${minY}%`;
      drawPreviewEl.style.width = `${w}%`;
      drawPreviewEl.style.height = `${h}%`;
      drawPreviewEl.style.border = `2px dashed ${activeColor}`;
      drawPreviewEl.style.background = hexToRgba(activeColor, 0.15);
      drawPreviewEl.style.borderRadius = '4px';
      drawPreviewEl.style.display = 'block';
    }
  }

  function onDrawingEnd(e) {
    if (!isDrawingNew) return;
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    ignoreNextClick = true;
    setTimeout(() => { ignoreNextClick = false; }, 120);

    window.removeEventListener('mousemove', onDrawingMove, true);
    window.removeEventListener('mouseup', onDrawingEnd, true);

    if (drawPreviewEl) {
      drawPreviewEl.remove();
      drawPreviewEl = null;
    }

    if (!drawState) {
      isDrawingNew = false;
      return;
    }

    const state = drawState;
    isDrawingNew = false;
    drawState = null;

    const distPx = Math.hypot(e.clientX - state.startX, e.clientY - state.startY);
    const tool = state.tool;

    if (distPx > 8) {
      // User dragged to define area / geometry
      if (tool === 'rect') {
        const minX = Math.max(0, Math.min(95, parseFloat(Math.min(state.startPctX, state.currPctX).toFixed(1))));
        const minY = Math.max(0, Math.min(95, parseFloat(Math.min(state.startPctY, state.currPctY).toFixed(1))));
        const w = Math.max(3, Math.min(100 - minX, parseFloat(Math.abs(state.currPctX - state.startPctX).toFixed(1))));
        const h = Math.max(2.5, Math.min(100 - minY, parseFloat(Math.abs(state.currPctY - state.startPctY).toFixed(1))));
        addAnnotation('rect', minX, minY, { w, h });
      } else if (tool === 'highlight') {
        const minX = Math.max(0, Math.min(95, parseFloat(Math.min(state.startPctX, state.currPctX).toFixed(1))));
        const minY = Math.max(0, Math.min(95, parseFloat(Math.min(state.startPctY, state.currPctY).toFixed(1))));
        const w = Math.max(3, Math.min(100 - minX, parseFloat(Math.abs(state.currPctX - state.startPctX).toFixed(1))));
        const h = Math.max(2.5, Math.min(100 - minY, parseFloat(Math.abs(state.currPctY - state.startPctY).toFixed(1))));
        addAnnotation('highlight', minX, minY, { w, h });
      } else if (tool === 'arrow') {
        const x1 = Math.max(0, Math.min(100, parseFloat(state.startPctX.toFixed(1))));
        const y1 = Math.max(0, Math.min(100, parseFloat(state.startPctY.toFixed(1))));
        const x2 = Math.max(0, Math.min(100, parseFloat(state.currPctX.toFixed(1))));
        const y2 = Math.max(0, Math.min(100, parseFloat(state.currPctY.toFixed(1))));
        addAnnotation('arrow', x1, y1, { x2, y2 });
      } else if (tool === 'callout') {
        const x1 = Math.max(0, Math.min(95, parseFloat(state.startPctX.toFixed(1))));
        const y1 = Math.max(0, Math.min(95, parseFloat(state.startPctY.toFixed(1))));
        const x2 = Math.max(0, Math.min(100, parseFloat(state.currPctX.toFixed(1))));
        const y2 = Math.max(0, Math.min(100, parseFloat(state.currPctY.toFixed(1))));
        addAnnotation('callout', x1, y1, { x2, y2 });
      } else if (tool === 'text') {
        const minX = Math.max(0, Math.min(95, parseFloat(Math.min(state.startPctX, state.currPctX).toFixed(1))));
        const minY = Math.max(0, Math.min(95, parseFloat(Math.min(state.startPctY, state.currPctY).toFixed(1))));
        const w = Math.max(12, Math.min(100 - minX, parseFloat(Math.abs(state.currPctX - state.startPctX).toFixed(1))));
        addAnnotation('text', minX, minY, { w });
      }
    } else {
      // User clicked without dragging: place default object at clicked point
      addAnnotation(tool, state.startPctX, state.startPctY);
    }
  }

  function hideTimelineContextMenu() {
    if (tlContextMenuEl) {
      tlContextMenuEl.style.display = 'none';
    }
    tlContextMenuAnnId = null;
  }

  function showTimelineContextMenu(e, ann) {
    if (!tlContextMenuEl) {
      tlContextMenuEl = document.createElement('div');
      tlContextMenuEl.id = 'video-tl-context-menu';
      tlContextMenuEl.style.cssText = `
        position: fixed;
        display: none;
        min-width: 170px;
        background: #1e293b;
        border: 1px solid #475569;
        border-radius: 6px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.65);
        padding: 4px;
        z-index: 10000;
        font-size: 12px;
        color: #f8fafc;
      `;

      const makeItem = (iconClass, label, color, onClick) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.style.cssText = `
          width: 100%;
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 6px 10px;
          border: none;
          border-radius: 4px;
          background: transparent;
          color: ${color};
          font-size: 12px;
          cursor: pointer;
          text-align: left;
        `;
        btn.innerHTML = `<i class="${iconClass}" style="width: 14px; text-align: center;"></i><span>${label}</span>`;
        btn.addEventListener('mouseenter', () => { btn.style.background = '#334155'; });
        btn.addEventListener('mouseleave', () => { btn.style.background = 'transparent'; });
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const targetId = tlContextMenuAnnId;
          hideTimelineContextMenu();
          if (targetId) onClick(targetId);
        });
        return btn;
      };

      const jumpBtn = makeItem('fas fa-step-backward', 'Jump to start', '#cbd5e1', (id) => {
        const target = annotations.find(a => a.id === id);
        if (!target) return;
        if (videoEl) {
          videoEl.currentTime = target.startTime;
          videoEl.pause();
        }
        selectAnnotation(id);
      });

      const delBtn = makeItem('fas fa-trash-alt', 'Remove annotation', '#ef4444', (id) => {
        deleteAnnotation(id);
      });

      tlContextMenuEl.appendChild(jumpBtn);
      tlContextMenuEl.appendChild(delBtn);
      document.body.appendChild(tlContextMenuEl);

      document.addEventListener('mousedown', (ev) => {
        if (tlContextMenuEl && tlContextMenuEl.style.display === 'block' && !tlContextMenuEl.contains(ev.target)) {
          hideTimelineContextMenu();
        }
      }, true);
      document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') hideTimelineContextMenu();
      });
      if (tlScrollEl) {
        tlScrollEl.addEventListener('scroll', hideTimelineContextMenu);
      }
    }

    tlContextMenuAnnId = ann.id;
    tlContextMenuEl.style.display = 'block';
    const menuW = tlContextMenuEl.offsetWidth || 175;
    const menuH = tlContextMenuEl.offsetHeight || 72;
    const left = Math.min(e.clientX, window.innerWidth - menuW - 8);
    const top = Math.min(e.clientY, window.innerHeight - menuH - 8);
    tlContextMenuEl.style.left = `${Math.max(4, left)}px`;
    tlContextMenuEl.style.top = `${Math.max(4, top)}px`;
  }

  // Delete Annotation
  function deleteAnnotation(id) {
    const idx = annotations.findIndex(a => a.id === id);
    if (idx === -1) return;
    const removed = annotations[idx];
    annotations.splice(idx, 1);
    if (removed && removed.type === 'tts') {
      cancelTtsAutoMeasure();
      stopTtsPreview();
      stopAllTtsPlayback(false);
    }
    if (selectedId === id) selectedId = null;
    render();
    scheduleAutosave();
    showToast('Annotation deleted', 'fas fa-trash-alt', '#ef4444');
  }

  // Toggle Edit Mode
  function toggleEditMode(forceState) {
    isEditMode = (forceState !== undefined) ? !!forceState : !isEditMode;

    if (!isEditMode) {
      hideTimelineContextMenu();
      stopTtsPreview();
    }
    if (toolbarEl) {
      toolbarEl.style.display = isEditMode ? 'flex' : 'none';
    }

    if (toggleBtnEl) {
      if (isEditMode) {
        toggleBtnEl.style.background = '#0284c7';
        toggleBtnEl.style.borderColor = '#38bdf8';
        toggleBtnEl.style.color = '#ffffff';
      } else {
        toggleBtnEl.style.background = '#1e293b';
        toggleBtnEl.style.borderColor = '#475569';
        toggleBtnEl.style.color = '#cbd5e1';
      }
    }

    if (videoEl && isEditMode) {
      videoEl.pause();
    }

    if (!isEditMode) {
      selectedId = null;
    }
    selectTool('select');

    render();
  }

  // Autosave Debounced
  function scheduleAutosave() {
    if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
    saveDebounceTimer = setTimeout(() => {
      saveAnnotations(true);
    }, 800);
  }

  // Save Annotations via API
  function saveAnnotations(silent = false) {
    if (!currentRecordingId) return;

    if (saveBtnEl && !silent) {
      saveBtnEl.innerHTML = '<i class="fas fa-spinner fa-spin" style="color: #38bdf8; font-size: 0.9em;"></i> <span style="font-weight: 500;">Saving...</span>';
    }

    fetch(`/recordings/${encodeURIComponent(currentRecordingId)}/annotations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({ annotations: annotations })
    })
      .then(r => r.json())
      .then(data => {
        if (data.ok) {
          if (!silent) {
            showToast('Annotations saved', 'fas fa-check-circle', '#10b981');
          }
        } else {
          showToast(`Error: ${data.error || 'Save failed'}`, 'fas fa-exclamation-triangle', '#ef4444');
        }
      })
      .catch(err => {
        showToast('Save failed: network error', 'fas fa-exclamation-triangle', '#ef4444');
      })
      .finally(() => {
        if (saveBtnEl) {
          saveBtnEl.innerHTML = '<i class="fas fa-save" style="color: #38bdf8; font-size: 0.9em;"></i> <span style="font-weight: 500;">Save</span>';
        }
      });
  }

    // Load annotations for a recording
  function loadForRecording(id) {
    stopAllTtsPlayback(true);
    stopTtsPreview();
    currentRecordingId = id;
    selectedId = null;
    annotations = [];

    if (!id) {
      updateTtsTimelineButtonsUI();
      render();
      return;
    }

    // Check if initial data is embedded on .rec-item button
    const recBtn = document.querySelector(`.rec-item[data-id="${CSS.escape(id)}"]`);
    if (recBtn && recBtn.hasAttribute('data-annotations')) {
      try {
        const parsed = JSON.parse(recBtn.getAttribute('data-annotations'));
        if (Array.isArray(parsed)) {
          annotations = parsed;
          updateTtsTimelineButtonsUI();
          prefetchTtsAnnotations();
          render();
        }
      } catch (e) {}
    }

    // Fetch freshest annotations from server
    fetch(`/recordings/${encodeURIComponent(id)}/annotations`, {
      headers: { 'Accept': 'application/json' }
    })
      .then(r => r.json())
      .then(data => {
        if (data.ok && Array.isArray(data.annotations) && currentRecordingId === id) {
          annotations = data.annotations;
          if (activeTool === 'badge') {
            const badgeNumInput = document.getElementById('video-ann-badge-num');
            if (badgeNumInput) badgeNumInput.value = getNextBadgeNumber();
          }
          updateTtsTimelineButtonsUI();
          prefetchTtsAnnotations();
          render();
        }
      })
      .catch(() => {});
  }

  // Clear state when switching away from video
  function clear() {
    ttsPlayPreloadToken++;
    cancelTtsAutoMeasure();
    stopPlayheadRaf();
    stopAllTtsPlayback(true);
    stopTtsPreview();
    hideTimelineContextMenu();
    currentRecordingId = null;
    annotations = [];
    selectedId = null;
    lastRulerDuration = -1;
    lastTimelineKey = '';
    lastWaveformKey = '';
    lastOverlayRectKey = '';
    setTimelineZoom(1);
    updateTtsTimelineButtonsUI();
    if (isEditMode) toggleEditMode(false);
    if (overlayEl) {
      if (svgEl) svgEl.innerHTML = '';
      if (domEl) domEl.innerHTML = '';
    }
    if (tlSegmentsEl) tlSegmentsEl.innerHTML = '';
    if (tlAudioLaneEl) tlAudioLaneEl.style.display = 'none';
    if (trayEl) trayEl.style.display = 'none';
  }

  // Setup DOM Event Listeners
  function init() {
    containerEl = document.getElementById('video-container');
    stageEl = document.getElementById('video-stage');
    nativeVideoEl = document.getElementById('video-player');
    videoEl = nativeVideoEl;
    overlayEl = document.getElementById('video-annotations-overlay');
    svgEl = document.getElementById('video-annotations-svg');
    domEl = document.getElementById('video-annotations-dom');
    toolbarEl = document.getElementById('video-annotation-toolbar');
    toggleBtnEl = document.getElementById('video-annotate-toggle-btn');
    trayEl = document.getElementById('video-annotations-tray');
    chipsEl = document.getElementById('video-annotations-chips');
    tlStartBtnEl = document.getElementById('video-tl-start-btn');
    tlPlayBtnEl = document.getElementById('video-tl-play-btn');
    tlPlayIconEl = document.getElementById('video-tl-play-icon');
    tlBackBtnEl = document.getElementById('video-tl-back-btn');
    tlFwdBtnEl = document.getElementById('video-tl-fwd-btn');
    tlCurTimeEl = document.getElementById('video-tl-cur-time');
    tlDurTimeEl = document.getElementById('video-tl-dur-time');
    tlCountNumEl = document.getElementById('video-tl-count-num');
    tlSelInfoEl = document.getElementById('video-tl-sel-info');
    tlSelLabelEl = document.getElementById('video-tl-sel-label');
    tlSelTimeEl = document.getElementById('video-tl-sel-time');
    tlRulerEl = document.getElementById('video-tl-ruler');
    tlTrackEl = document.getElementById('video-tl-track');
    tlLaneGuidesEl = document.getElementById('video-tl-lane-guides');
    tlInnerEl = document.getElementById('video-tl-inner');
    tlProgressEl = document.getElementById('video-tl-progress');
    tlSegmentsEl = document.getElementById('video-tl-segments');
    tlPlayheadEl = document.getElementById('video-tl-playhead');
    tlLanesBadgeEl = document.getElementById('video-tl-lanes-badge');
    tlLanesNumEl = document.getElementById('video-tl-lanes-num');
    tlLaneDownBtnEl = document.getElementById('video-tl-lane-down-btn');
    tlLaneUpBtnEl = document.getElementById('video-tl-lane-up-btn');
    tlSelLaneNumEl = document.getElementById('video-tl-sel-lane-num');
    tlAutoArrangeBtnEl = document.getElementById('video-tl-auto-arrange-btn');

    if (tlLaneDownBtnEl) {
      tlLaneDownBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const ann = annotations.find(a => a.id === selectedId);
        if (ann) {
          const curLane = typeof ann.lane === 'number' ? ann.lane : 0;
          ann.lane = Math.max(0, curLane - 1);
          render(true);
          scheduleAutosave();
        }
      });
    }

    if (tlLaneUpBtnEl) {
      tlLaneUpBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const ann = annotations.find(a => a.id === selectedId);
        if (ann) {
          const curLane = typeof ann.lane === 'number' ? ann.lane : 0;
          ann.lane = curLane + 1;
          render(true);
          scheduleAutosave();
        }
      });
    }

    if (tlAutoArrangeBtnEl) {
      tlAutoArrangeBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        autoArrangeLanes();
        render(true);
        scheduleAutosave();
      });
    }

    tlToggleBtnEl = document.getElementById('video-timeline-toggle-btn');
    tlCollapseBtnEl = document.getElementById('video-tl-collapse-btn');
    tlCollapseIconEl = document.getElementById('video-tl-collapse-icon');
    tlSettingsBtnEl = document.getElementById('video-settings-btn');
    tlSettingsMenuEl = document.getElementById('video-settings-menu');
    tlSettingTimelineCheckboxEl = document.getElementById('video-setting-timeline-checkbox');
    tlSettingAudioLaneCheckboxEl = document.getElementById('video-setting-audio-lane-checkbox');
    tlSettingTtsEnabledCheckboxEl = document.getElementById('video-setting-tts-enabled-checkbox');
    tlSettingTtsCaptionsCheckboxEl = document.getElementById('video-setting-tts-captions-checkbox');
    tlTtsBtnEl = document.getElementById('video-tl-tts-btn');
    tlCcBtnEl = document.getElementById('video-tl-cc-btn');
    ttsBarEl = document.getElementById('video-ann-tts-bar');
    ttsTextEl = document.getElementById('video-ann-tts-text');
    ttsVoiceEl = document.getElementById('video-ann-tts-voice');
    ttsRateEl = document.getElementById('video-ann-tts-rate');
    ttsCaptionEl = document.getElementById('video-ann-tts-caption');
    ttsDuckEl = document.getElementById('video-ann-tts-duck');
    ttsStatusEl = document.getElementById('video-ann-tts-status');
    ttsStart0BtnEl = document.getElementById('video-ann-tts-start0-btn');
    ttsTestBtnEl = document.getElementById('video-ann-tts-test-btn');
    ttsFitBtnEl = document.getElementById('video-ann-tts-fit-btn');
    tlAudioLaneEl = document.getElementById('video-tl-audio-lane');
    tlAudioCanvasEl = document.getElementById('video-tl-audio-canvas');
    tlAudioPlayheadEl = document.getElementById('video-tl-audio-playhead');
    tlScrollEl = document.getElementById('video-tl-scroll');
    tlZoomInnerEl = document.getElementById('video-tl-zoom-inner');
    tlZoomOutBtnEl = document.getElementById('video-tl-zoom-out-btn');
    tlZoomInBtnEl = document.getElementById('video-tl-zoom-in-btn');
    tlZoomLabelEl = document.getElementById('video-tl-zoom-label');
    tlZoomGroupEl = document.getElementById('video-tl-zoom-group');
    tlFollowBtnEl = document.getElementById('video-tl-follow-btn');
    tlVolBtnEl = document.getElementById('video-tl-vol-btn');

    const ZOOM_STEPS = [1, 1.5, 2, 3, 5, 8, 10];
    if (tlZoomOutBtnEl) {
      tlZoomOutBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const prev = [...ZOOM_STEPS].reverse().find(z => z < timelineZoom - 0.01) || 1;
        setTimelineZoom(prev);
      });
    }
    if (tlZoomInBtnEl) {
      tlZoomInBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const next = ZOOM_STEPS.find(z => z > timelineZoom + 0.01) || 10;
        setTimelineZoom(next);
      });
    }
    if (tlZoomLabelEl) {
      tlZoomLabelEl.addEventListener('click', (e) => {
        e.stopPropagation();
        setTimelineZoom(1);
      });
    }
    if (tlFollowBtnEl) {
      updateFollowPlayheadBtnUI();
      tlFollowBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const next = !isFollowPlayhead();
        localStorage.setItem('ctlabs_video_follow_playhead', next ? 'true' : 'false');
        updateFollowPlayheadBtnUI();
        if (next && tlScrollEl && videoEl && tlScrollEl.scrollWidth > tlScrollEl.clientWidth) {
          const dur = getVideoDuration();
          const curPct = Math.max(0, Math.min(1, (videoEl.currentTime || 0) / (dur > 0 ? dur : 1)));
          const maxScroll = Math.max(0, tlScrollEl.scrollWidth - tlScrollEl.clientWidth);
          const targetScroll = curPct * tlScrollEl.scrollWidth - (tlScrollEl.clientWidth * 0.25);
          tlScrollEl.scrollLeft = Math.max(0, Math.min(maxScroll, targetScroll));
        }
      });
    }
    const handleWheelNavigation = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        const factor = e.deltaY < 0 ? 1.25 : 0.8;
        setTimelineZoom(Math.round(timelineZoom * factor * 10) / 10);
        return;
      }
      if (e.shiftKey && videoEl) {
        e.preventDefault();
        e.stopPropagation();
        // Shift+Wheel often converts vertical deltaY into deltaX on Linux/macOS
        const delta = e.deltaY !== 0 ? e.deltaY : e.deltaX;
        if (delta === 0) return;
        const step = Math.max(0.05, Math.round((0.5 / timelineZoom) * 100) / 100);
        // Wheel up (delta < 0) moves playhead forward; wheel down (delta > 0) moves backward
        const dir = delta < 0 ? 1 : -1;
        const dur = getVideoDuration();
        const baseTime = pendingSeekTarget !== null ? pendingSeekTarget : videoEl.currentTime;
        safeSeek(Math.max(0, Math.min(dur, baseTime + dir * step)));
      }
    };

    if (tlScrollEl) {
      tlScrollEl.addEventListener('wheel', handleWheelNavigation, { passive: false });
    }
    if (stageEl) {
      stageEl.addEventListener('wheel', (e) => {
        if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) {
          handleWheelNavigation(e);
        }
      }, { passive: false });
    }
    tlVolIconEl = document.getElementById('video-tl-vol-icon');
    tlFsBtnEl = document.getElementById('video-tl-fs-btn');
    tlFsIconEl = document.getElementById('video-tl-fs-icon');
    tlSpeedDownBtnEl = document.getElementById('video-tl-speed-down-btn');
    tlSpeedUpBtnEl = document.getElementById('video-tl-speed-up-btn');
    tlSpeedLabelEl = document.getElementById('video-tl-speed-label');
    tlSpeedGroupEl = document.getElementById('video-tl-speed-group');
    tlSpeedTextEl = document.getElementById('video-tl-speed-text');
    tlSpeedIconEl = document.getElementById('video-tl-speed-icon');

    const SPEED_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
    const applyPlaybackSpeed = (spd) => {
      playbackSpeed = spd;
      if (videoEl) videoEl.playbackRate = spd;
      ttsActiveSources.forEach((entry) => {
        if (entry) rebaseTtsSourceRate(entry, spd);
      });
      if (tlSpeedTextEl) {
        tlSpeedTextEl.textContent = `${spd}x`;
      }
      const isSlow = spd < 0.999;
      const isFast = spd > 1.001;
      const accent = isSlow ? '#fbbf24' : (isFast ? '#c084fc' : '#cbd5e1');
      if (tlSpeedLabelEl) {
        tlSpeedLabelEl.style.color = accent;
      }
      if (tlSpeedIconEl) {
        tlSpeedIconEl.style.color = (isSlow || isFast) ? accent : '#94a3b8';
      }
      if (tlSpeedGroupEl) {
        tlSpeedGroupEl.style.borderColor = isSlow ? 'rgba(245, 158, 11, 0.5)' : (isFast ? 'rgba(192, 132, 252, 0.5)' : '#334155');
        tlSpeedGroupEl.style.background = isSlow ? 'rgba(245, 158, 11, 0.14)' : (isFast ? 'rgba(192, 132, 252, 0.14)' : '#1e293b');
      }
    };

    if (tlSpeedDownBtnEl) {
      tlSpeedDownBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const prev = [...SPEED_STEPS].reverse().find(s => s < playbackSpeed - 0.001) || SPEED_STEPS[0];
        applyPlaybackSpeed(prev);
      });
    }
    if (tlSpeedUpBtnEl) {
      tlSpeedUpBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const next = SPEED_STEPS.find(s => s > playbackSpeed + 0.001) || SPEED_STEPS[SPEED_STEPS.length - 1];
        applyPlaybackSpeed(next);
      });
    }
    if (tlSpeedLabelEl) {
      tlSpeedLabelEl.addEventListener('click', (e) => {
        e.stopPropagation();
        applyPlaybackSpeed(1);
      });
    }

    const updateVolumeUI = () => {
      if (!videoEl || !tlVolIconEl) return;
      const muted = !!(videoEl.muted || videoEl.volume === 0);
      if (muted) {
        tlVolIconEl.className = 'fas fa-volume-mute';
        if (tlVolBtnEl) {
          tlVolBtnEl.style.color = '#f87171';
          tlVolBtnEl.style.borderColor = 'rgba(239, 68, 68, 0.65)';
          tlVolBtnEl.style.background = 'rgba(239, 68, 68, 0.18)';
          tlVolBtnEl.title = 'Audio Muted — Click to Unmute (M)';
        }
      } else {
        tlVolIconEl.className = 'fas fa-volume-up';
        if (tlVolBtnEl) {
          tlVolBtnEl.style.color = '#34d399';
          tlVolBtnEl.style.borderColor = 'rgba(16, 185, 129, 0.35)';
          tlVolBtnEl.style.background = 'rgba(16, 185, 129, 0.1)';
          tlVolBtnEl.title = 'Audio On — Click to Mute (M)';
        }
      }
    };
    syncVolumeUIFn = updateVolumeUI;

    if (tlVolBtnEl) {
      updateVolumeUI();
      tlVolBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!videoEl) return;
        videoEl.muted = !videoEl.muted;
        updateVolumeUI();
      });
    }

    const toggleFullscreen = () => {
      const fsTarget = containerEl || stageEl || videoEl;
      if (!fsTarget) return;
      if (!document.fullscreenElement) {
        if (fsTarget.requestFullscreen) {
          fsTarget.requestFullscreen().catch(() => {});
        } else if (fsTarget.webkitRequestFullscreen) {
          fsTarget.webkitRequestFullscreen();
        }
      } else {
        if (document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
      }
    };

    if (tlFsBtnEl) {
      tlFsBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFullscreen();
      });
    }

    const updateFullscreenUI = () => {
      if (!tlFsIconEl) return;
      const inFs = !!document.fullscreenElement;
      if (inFs) {
        tlFsIconEl.className = 'fas fa-compress';
        if (tlFsBtnEl) {
          tlFsBtnEl.title = 'Exit Fullscreen (F)';
          tlFsBtnEl.style.color = '#38bdf8';
          tlFsBtnEl.style.borderColor = 'rgba(56, 189, 248, 0.55)';
          tlFsBtnEl.style.background = 'rgba(56, 189, 248, 0.16)';
        }
      } else {
        tlFsIconEl.className = 'fas fa-expand';
        if (tlFsBtnEl) {
          tlFsBtnEl.title = 'Toggle Fullscreen (F)';
          tlFsBtnEl.style.color = '#94a3b8';
          tlFsBtnEl.style.borderColor = '#334155';
          tlFsBtnEl.style.background = '#1e293b';
        }
      }
    };
    document.addEventListener('fullscreenchange', updateFullscreenUI);

    if (tlToggleBtnEl) {
      tlToggleBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleTimeline();
      });
      updateTimelineToggleBtnUI(isTimelineVisible());
    }

    if (tlSettingsBtnEl && tlSettingsMenuEl) {
      tlSettingsBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = tlSettingsMenuEl.style.display === 'block';
        tlSettingsMenuEl.style.display = isOpen ? 'none' : 'block';
        if (tlSettingTimelineCheckboxEl) {
          tlSettingTimelineCheckboxEl.checked = isTimelineVisible();
        }
      });
      document.addEventListener('click', (e) => {
        if (tlSettingsMenuEl.style.display === 'block' && !tlSettingsMenuEl.contains(e.target) && e.target !== tlSettingsBtnEl) {
          tlSettingsMenuEl.style.display = 'none';
        }
      });
    }

    if (tlSettingTimelineCheckboxEl) {
      tlSettingTimelineCheckboxEl.checked = isTimelineVisible();
      tlSettingTimelineCheckboxEl.addEventListener('change', (e) => {
        e.stopPropagation();
        toggleTimeline(!!tlSettingTimelineCheckboxEl.checked);
      });
    }

    if (tlSettingAudioLaneCheckboxEl) {
      tlSettingAudioLaneCheckboxEl.checked = isAudioLaneVisible();
      tlSettingAudioLaneCheckboxEl.addEventListener('change', (e) => {
        e.stopPropagation();
        toggleAudioLane(!!tlSettingAudioLaneCheckboxEl.checked);
      });
    }

    const setTtsEnabled = (enabled) => {
      try { localStorage.setItem('ctlabs_video_tts_enabled', enabled ? 'true' : 'false'); } catch (_) {}
      if (!enabled) {
        stopAllTtsPlayback(true);
      } else {
        prefetchTtsAnnotations();
        syncTtsPlayback();
      }
      updateTtsTimelineButtonsUI();
    };

    const setTtsCaptionsEnabled = (enabled) => {
      try { localStorage.setItem('ctlabs_video_tts_captions', enabled ? 'true' : 'false'); } catch (_) {}
      updateTtsTimelineButtonsUI();
      render(true);
    };

    if (tlSettingTtsEnabledCheckboxEl) {
      tlSettingTtsEnabledCheckboxEl.checked = isTtsEnabled();
      tlSettingTtsEnabledCheckboxEl.addEventListener('change', (e) => {
        e.stopPropagation();
        setTtsEnabled(!!tlSettingTtsEnabledCheckboxEl.checked);
      });
    }

    if (tlSettingTtsCaptionsCheckboxEl) {
      tlSettingTtsCaptionsCheckboxEl.checked = isTtsCaptionsEnabled();
      tlSettingTtsCaptionsCheckboxEl.addEventListener('change', (e) => {
        e.stopPropagation();
        setTtsCaptionsEnabled(!!tlSettingTtsCaptionsCheckboxEl.checked);
      });
    }

    if (tlTtsBtnEl) {
      tlTtsBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        setTtsEnabled(!isTtsEnabled());
      });
    }

    if (tlCcBtnEl) {
      tlCcBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        setTtsCaptionsEnabled(!isTtsCaptionsEnabled());
      });
    }

    // TTS Narration Editor Bar listeners
    const invalidateStaleTtsDuration = (ann) => {
      if (!ann || ann.type !== 'tts') return;
      const key = getTtsCacheKey(ann.text, ann.voice || getDefaultTtsVoice(), ann.rate || getDefaultTtsRate());
      const cachedDur = ttsDurationMap.get(key);
      if (cachedDur && cachedDur > 0) {
        ann.audioDuration = Math.round(cachedDur * 100) / 100;
        ann.audioDurationKey = key;
      } else if (ann.audioDurationKey !== key) {
        delete ann.audioDuration;
        delete ann.audioDurationKey;
      }
    };

    if (ttsTextEl) {
      ttsTextEl.addEventListener('input', () => {
        const ann = annotations.find(a => a.id === selectedId);
        if (ann && ann.type === 'tts') {
          ann.text = ttsTextEl.value;
          invalidateStaleTtsDuration(ann);
          lastTimelineKey = '';
          render();
          scheduleAutosave();
          scheduleTtsAutoMeasure(ann, 1100);
        }
      });
      ttsTextEl.addEventListener('blur', () => {
        const ann = annotations.find(a => a.id === selectedId);
        if (ann && ann.type === 'tts' && String(ann.text || '').trim()) {
          scheduleTtsAutoMeasure(ann, 150);
        }
      });
      ttsTextEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          const ann = annotations.find(a => a.id === selectedId);
          if (ann && ann.type === 'tts') fitTtsAnnotationDuration(ann, { playPreview: true });
        }
      });
    }

    if (ttsVoiceEl) {
      ttsVoiceEl.addEventListener('change', () => {
        try { localStorage.setItem('ctlabs_video_tts_voice', ttsVoiceEl.value); } catch (_) {}
        const ann = annotations.find(a => a.id === selectedId);
        if (ann && ann.type === 'tts') {
          ann.voice = ttsVoiceEl.value;
          invalidateStaleTtsDuration(ann);
          lastTimelineKey = '';
          render();
          scheduleAutosave();
          scheduleTtsAutoMeasure(ann, 250);
        }
      });
    }

    if (ttsRateEl) {
      ttsRateEl.addEventListener('change', () => {
        try { localStorage.setItem('ctlabs_video_tts_rate', ttsRateEl.value); } catch (_) {}
        const ann = annotations.find(a => a.id === selectedId);
        if (ann && ann.type === 'tts') {
          ann.rate = ttsRateEl.value;
          invalidateStaleTtsDuration(ann);
          lastTimelineKey = '';
          render();
          scheduleAutosave();
          scheduleTtsAutoMeasure(ann, 250);
        }
      });
    }

    if (ttsStart0BtnEl) {
      ttsStart0BtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const ann = annotations.find(a => a.id === selectedId);
        if (!ann || ann.type !== 'tts') return;
        const m = getTtsFitMetrics(ann);
        const newStart = Math.max(0, Math.floor((m.vDur - m.effectiveDur - 0.15) * 10) / 10);
        ann.startTime = newStart;
        const targetEnd = Math.round((newStart + Math.max(0.6, m.effectiveDur + 0.15)) * 10) / 10;
        ann.endTime = m.vDur > 0 ? Math.min(m.vDur, targetEnd) : targetEnd;
        resolveLaneCollision(ann);
        if (videoEl) safeSeek(newStart);
        lastTimelineKey = '';
        render(true);
        scheduleAutosave();
        showToast(`Moved TTS start to ${formatTime(newStart, true)}`, 'fas fa-step-backward', '#38bdf8');
      });
    }

    if (ttsCaptionEl) {
      ttsCaptionEl.addEventListener('change', () => {
        const ann = annotations.find(a => a.id === selectedId);
        if (ann && ann.type === 'tts') {
          ann.showCaption = !!ttsCaptionEl.checked;
          render(true);
          scheduleAutosave();
        }
      });
    }

    if (ttsDuckEl) {
      ttsDuckEl.addEventListener('change', () => {
        const ann = annotations.find(a => a.id === selectedId);
        if (ann && ann.type === 'tts') {
          ann.duckVideo = !!ttsDuckEl.checked;
          scheduleAutosave();
        }
      });
    }

    if (ttsTestBtnEl) {
      ttsTestBtnEl.addEventListener('click', async (e) => {
        e.stopPropagation();
        const ann = annotations.find(a => a.id === selectedId);
        if (!ann || ann.type !== 'tts') return;
        ttsTestBtnEl.disabled = true;
        const origHtml = ttsTestBtnEl.innerHTML;
        ttsTestBtnEl.innerHTML = '<i class="fas fa-spinner fa-spin"></i> <span>Synthesizing...</span>';
        try {
          await fitTtsAnnotationDuration(ann, { playPreview: true });
        } finally {
          ttsTestBtnEl.disabled = false;
          ttsTestBtnEl.innerHTML = origHtml;
        }
      });
    }

    if (ttsFitBtnEl) {
      ttsFitBtnEl.addEventListener('click', async (e) => {
        e.stopPropagation();
        const ann = annotations.find(a => a.id === selectedId);
        if (!ann || ann.type !== 'tts') return;
        ttsFitBtnEl.disabled = true;
        const origHtml = ttsFitBtnEl.innerHTML;
        ttsFitBtnEl.innerHTML = '<i class="fas fa-spinner fa-spin" style="color: #38bdf8;"></i>';
        try {
          await fitTtsAnnotationDuration(ann, { playPreview: false });
        } finally {
          ttsFitBtnEl.disabled = false;
          ttsFitBtnEl.innerHTML = origHtml;
        }
      });
    }

    // Populate TTS voice picker dynamically from server (Kokoro local + Edge DE)
    fetch('/recordings/tts/voices')
      .then(r => r.ok ? r.json() : null)
      .then((info) => {
        if (!info) return;
        if (info.default_voice) {
          ttsFallbackDefaultVoice = info.default_voice;
        }
        if (ttsVoiceEl && Array.isArray(info.voices) && info.voices.length > 0) {
          const prevVal = ttsVoiceEl.value;
          const groups = [
            { engine: 'kokoro', label: 'Local Neural (Kokoro-82M \u00B7 Offline)' },
            { engine: 'edge-tts', label: 'Edge Neural (German \u00B7 Online)' }
          ];
          ttsVoiceEl.innerHTML = '';
          groups.forEach((g) => {
            const items = info.voices.filter(v => v.engine === g.engine);
            if (items.length === 0) return;
            const og = document.createElement('optgroup');
            og.label = g.label;
            items.forEach((v) => {
              const opt = document.createElement('option');
              opt.value = v.id;
              opt.textContent = v.label;
              og.appendChild(opt);
            });
            ttsVoiceEl.appendChild(og);
          });
          const savedVoice = localStorage.getItem('ctlabs_video_tts_voice');
          const desired = savedVoice || prevVal || ttsFallbackDefaultVoice;
          if (desired && Array.from(ttsVoiceEl.options).some(o => o.value === desired)) {
            ttsVoiceEl.value = desired;
          } else if (ttsFallbackDefaultVoice && Array.from(ttsVoiceEl.options).some(o => o.value === ttsFallbackDefaultVoice)) {
            ttsVoiceEl.value = ttsFallbackDefaultVoice;
          }
        }
      })
      .catch(() => {});

    if (tlCollapseBtnEl) {
      updateTimelineCollapsedUI(isTimelineCollapsed());
      tlCollapseBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleTimelineCollapsed();
      });
    }
    propsEl = document.getElementById('video-ann-props');
    startInputEl = document.getElementById('video-ann-start');
    endInputEl = document.getElementById('video-ann-end');
    textInputEl = document.getElementById('video-ann-text');
    badgeWrapEl = document.getElementById('video-ann-badge-wrap');
    badgeValEl = document.getElementById('video-ann-badge-val');
    stepLinkEl = document.getElementById('video-ann-step-link');
    fontSizeEl = document.getElementById('video-ann-font-size');
    saveBtnEl = document.getElementById('video-ann-save-btn');

    if (!videoEl || !stageEl) return;

    // Toggle button in main action bar
    if (toggleBtnEl) {
      toggleBtnEl.addEventListener('click', () => toggleEditMode());
    }

    // Tool selector buttons
    const toolBtns = document.querySelectorAll('.video-ann-tool-btn');
    toolBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const tool = btn.getAttribute('data-tool');
        selectTool(tool);
      });
    });

    // Time range inputs
    if (startInputEl) {
      startInputEl.addEventListener('change', () => {
        const ann = annotations.find(a => a.id === selectedId);
        if (ann) {
          ann.startTime = parseTime(startInputEl.value);
          resolveLaneCollision(ann);
          render();
          scheduleAutosave();
        }
      });
    }

    if (endInputEl) {
      endInputEl.addEventListener('change', () => {
        const ann = annotations.find(a => a.id === selectedId);
        if (ann) {
          ann.endTime = parseTime(endInputEl.value);
          resolveLaneCollision(ann);
          render();
          scheduleAutosave();
        }
      });
    }

    const titleInputEl = document.getElementById('video-ann-title');
    if (titleInputEl) {
      titleInputEl.addEventListener('input', () => {
        const ann = annotations.find(a => a.id === selectedId);
        if (ann && ann.type === 'callout') {
          ann.title = titleInputEl.value;
          render();
          scheduleAutosave();
        }
      });
    }

    // Text input
    if (textInputEl) {
      textInputEl.addEventListener('input', () => {
        const ann = annotations.find(a => a.id === selectedId);
        if (ann) {
          ann.text = textInputEl.value;
          render();
          scheduleAutosave();
        }
      });
    }

    // Step Link dropdown
    if (stepLinkEl) {
      stepLinkEl.addEventListener('change', () => {
        const ann = annotations.find(a => a.id === selectedId);
        if (ann) {
          ann.targetStepId = stepLinkEl.value || null;
          render(true);
          scheduleAutosave();
        }
      });
    }

    // Font size controls (- <input> +)
    const fontDecBtn = document.getElementById('video-ann-font-dec');
    const fontIncBtn = document.getElementById('video-ann-font-inc');
    const fontInput = document.getElementById('video-ann-font-size-input');

    if (fontDecBtn && fontInput) {
      fontDecBtn.addEventListener('click', () => {
        let val = parseInt(fontInput.value, 10) || 13;
        val = Math.max(8, val - 1);
        fontInput.value = val;
        activeFontSize = val;
        const ann = annotations.find(a => a.id === selectedId);
        if (ann) {
          ann.fontSize = val;
          render(true);
          scheduleAutosave();
        }
      });
    }

    if (fontIncBtn && fontInput) {
      fontIncBtn.addEventListener('click', () => {
        let val = parseInt(fontInput.value, 10) || 13;
        val = Math.min(48, val + 1);
        fontInput.value = val;
        activeFontSize = val;
        const ann = annotations.find(a => a.id === selectedId);
        if (ann) {
          ann.fontSize = val;
          render(true);
          scheduleAutosave();
        }
      });
    }

    if (fontInput) {
      const applyFontVal = () => {
        let val = parseInt(fontInput.value, 10);
        if (isNaN(val)) return;
        val = Math.max(8, Math.min(48, val));
        activeFontSize = val;
        const ann = annotations.find(a => a.id === selectedId);
        if (ann) {
          ann.fontSize = val;
          render(true);
          scheduleAutosave();
        }
      };
      fontInput.addEventListener('change', applyFontVal);
      fontInput.addEventListener('input', applyFontVal);
    }

    // Badge step counter controls (- <input> +)
    const badgeDecBtn = document.getElementById('video-ann-badge-dec');
    const badgeIncBtn = document.getElementById('video-ann-badge-inc');
    const badgeNumInput = document.getElementById('video-ann-badge-num');

    if (badgeDecBtn && badgeNumInput) {
      badgeDecBtn.addEventListener('click', () => {
        let val = parseInt(badgeNumInput.value, 10) || 1;
        val = Math.max(1, val - 1);
        badgeNumInput.value = val;
        const ann = annotations.find(a => a.id === selectedId);
        if (ann && ann.type === 'badge' && activeTool !== 'badge') {
          ann.badge = String(val);
          render();
          scheduleAutosave();
        }
      });
    }

    if (badgeIncBtn && badgeNumInput) {
      badgeIncBtn.addEventListener('click', () => {
        let val = parseInt(badgeNumInput.value, 10) || 1;
        val = val + 1;
        badgeNumInput.value = val;
        const ann = annotations.find(a => a.id === selectedId);
        if (ann && ann.type === 'badge' && activeTool !== 'badge') {
          ann.badge = String(val);
          render();
          scheduleAutosave();
        }
      });
    }

    if (badgeNumInput) {
      badgeNumInput.addEventListener('input', () => {
        const ann = annotations.find(a => a.id === selectedId);
        if (ann && ann.type === 'badge' && activeTool !== 'badge') {
          ann.badge = badgeNumInput.value || '1';
          render();
          scheduleAutosave();
        }
      });
    }

    // Color buttons
    const colorBtns = document.querySelectorAll('.video-ann-color-btn');
    colorBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const col = btn.getAttribute('data-color');
        activeColor = col;
        colorBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-color') === col));
        const ann = annotations.find(a => a.id === selectedId);
        if (ann) {
          ann.color = col;
          render();
          scheduleAutosave();
        }
      });
    });

    // Stroke width buttons
    const strokeBtns = document.querySelectorAll('.video-ann-stroke-btn');
    strokeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const w = parseInt(btn.getAttribute('data-width'), 10) || 4;
        activeStrokeWidth = w;
        strokeBtns.forEach(b => b.classList.toggle('active', parseInt(b.getAttribute('data-width'), 10) === w));
        const ann = annotations.find(a => a.id === selectedId);
        if (ann) {
          ann.strokeWidth = w;
          render();
          scheduleAutosave();
        }
      });
    });

    // Delete button
    const deleteBtn = document.getElementById('video-ann-delete-btn');
    if (deleteBtn) {
      deleteBtn.addEventListener('click', () => {
        if (selectedId) deleteAnnotation(selectedId);
      });
    }

    // Save button
    if (saveBtnEl) {
      saveBtnEl.addEventListener('click', () => saveAnnotations(false));
    }

    // Close button
    const closeBtn = document.getElementById('video-ann-close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => toggleEditMode(false));
    }

    // Keyboard shortcuts & Play-selector position controls (Capturing phase on window to avoid browser/shadow DOM capture)
    window.addEventListener('keydown', (e) => {
      // Ignore if typing in text inputs, textareas, selects, or contenteditable bodies
      const isTyping = (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT' || e.target.isContentEditable)) ||
                       (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA' || document.activeElement.tagName === 'SELECT' || document.activeElement.isContentEditable));
      if (isTyping) return;

      // Ignore if video player is not currently active/visible
      if (!videoEl || !containerEl || containerEl.style.display === 'none') return;

      // Ignore if any actual modal dialog is open
      const openW3Modal = document.querySelector('.w3-modal[style*="display: block"]');
      const imgModal = document.getElementById('image-modal');
      const isImgModalOpen = imgModal && imgModal.style.display !== 'none' && imgModal.style.display !== '';
      if (openW3Modal || isImgModalOpen) return;

      const dur = getVideoDuration();

      // Play-selector Position Controls (Arrow Keys, Home, End, Space)
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        const curPos = pendingSeekTarget !== null ? pendingSeekTarget : videoEl.currentTime;
        let targetTime = 0;
        if (e.ctrlKey || e.metaKey) {
          // Jump to start of previous annotation
          const prevAnns = annotations.filter(a => a.startTime < curPos - 0.2).sort((a, b) => b.startTime - a.startTime);
          targetTime = prevAnns.length > 0 ? prevAnns[0].startTime : 0;
        } else {
          const step = e.shiftKey ? 5 : (e.altKey ? 0.1 : 1);
          targetTime = Math.max(0, curPos - step);
        }
        safeSeek(targetTime);
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        const curPos = pendingSeekTarget !== null ? pendingSeekTarget : videoEl.currentTime;
        let targetTime = dur;
        if (e.ctrlKey || e.metaKey) {
          // Jump to start of next annotation
          const nextAnns = annotations.filter(a => a.startTime > curPos + 0.2).sort((a, b) => a.startTime - b.startTime);
          targetTime = nextAnns.length > 0 ? nextAnns[0].startTime : dur;
        } else {
          const step = e.shiftKey ? 5 : (e.altKey ? 0.1 : 1);
          targetTime = Math.min(dur, curPos + step);
        }
        safeSeek(targetTime);
        return;
      }

      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        togglePlayPause();
        return;
      }

      if (e.key === 'Home') {
        e.preventDefault();
        e.stopPropagation();
        safeSeek(0);
        return;
      }

      if (e.key === 'End') {
        e.preventDefault();
        e.stopPropagation();
        safeSeek(dur);
        return;
      }

      // Quick keyboard controls for Mute (M) and Fullscreen (F)
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !isEditMode) {
        const k = e.key.toLowerCase();
        if (k === 'm') {
          e.preventDefault();
          e.stopPropagation();
          videoEl.muted = !videoEl.muted;
          updateVolumeUI();
          return;
        }
        if (k === 'f') {
          e.preventDefault();
          e.stopPropagation();
          toggleFullscreen();
          return;
        }
      }

      // Edit-mode specific annotation editing keys (V, C, A, B, N, T, Delete, Escape)
      if (isEditMode) {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          if (selectedId) {
            e.preventDefault();
            e.stopPropagation();
            deleteAnnotation(selectedId);
          }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          selectedId = null;
          selectTool('select');
          render();
        } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          const k = e.key.toLowerCase();
          if (k === 'v') {
            e.preventDefault();
            e.stopPropagation();
            selectTool('select');
          } else if (k === 'c') {
            e.preventDefault();
            e.stopPropagation();
            selectTool('callout');
          } else if (k === 'a') {
            e.preventDefault();
            e.stopPropagation();
            selectTool('arrow');
          } else if (k === 'b') {
            e.preventDefault();
            e.stopPropagation();
            selectTool('rect');
          } else if (k === 'n') {
            e.preventDefault();
            e.stopPropagation();
            selectTool('badge');
          } else if (k === 't') {
            e.preventDefault();
            e.stopPropagation();
            selectTool('text');
          } else if (k === 'o') {
            e.preventDefault();
            e.stopPropagation();
            selectTool('tts');
          }
        }
      }
    }, true);

    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (pendingSeekTarget !== null && videoEl && !videoEl.seeking) {
          flushPendingSeek(true);
        }
      }
    }, true);

    // Timeline transport buttons
    if (tlStartBtnEl) {
      tlStartBtnEl.addEventListener('click', () => {
        if (!videoEl) return;
        safeSeek(0);
        flushPendingSeek(true);
      });
    }

    if (tlPlayBtnEl) {
      tlPlayBtnEl.addEventListener('click', () => {
        togglePlayPause();
      });
    }

    if (tlBackBtnEl) {
      tlBackBtnEl.addEventListener('click', () => {
        if (!videoEl) return;
        safeSeek(videoEl.currentTime - 5);
      });
    }

    if (tlFwdBtnEl) {
      tlFwdBtnEl.addEventListener('click', () => {
        if (!videoEl) return;
        safeSeek(videoEl.currentTime + 5);
      });
    }

    // Timeline track click & scrubbing
    if (tlTrackEl) {
      const handleScrub = (e) => {
        if (!videoEl || !tlTrackEl) return;
        const refEl = tlInnerEl || tlTrackEl;
        const rect = refEl.getBoundingClientRect();
        if (rect.width <= 0) return;
        const offsetX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
        const pct = offsetX / rect.width;
        const duration = getVideoDuration();
        const newTime = pct * duration;
        safeSeek(newTime);
      };

      tlTrackEl.addEventListener('mousedown', (e) => {
        if (e.target.closest('.video-tl-segment')) return;
        handleScrub(e);

        const onMove = (ev) => {
          ev.preventDefault();
          handleScrub(ev);
        };
        const onUp = () => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          flushPendingSeek(true);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });

      if (tlAudioLaneEl) {
        tlAudioLaneEl.addEventListener('mousedown', (e) => {
          handleScrub(e);

          const onMove = (ev) => {
            ev.preventDefault();
            handleScrub(ev);
          };
          const onUp = () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
          };
          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        });
      }
    }

    // Video / Virtual Media Player events
    bindMediaEventsFn = (el) => {
      if (!el || el._vaListenersBound) return;
      el._vaListenersBound = true;
      el.addEventListener('timeupdate', () => {
        if (el !== videoEl) return;
        updatePlayheadUI(videoEl.currentTime, getVideoDuration());
        syncTtsPlayback();
        render();
        updateTtsCaptionHighlights(videoEl.currentTime);
      });
      el.addEventListener('seeked', () => {
        if (el !== videoEl) return;
        if (seekStallTimer) {
          clearTimeout(seekStallTimer);
          seekStallTimer = null;
        }
        if (pendingSeekTarget !== null) {
          flushPendingSeek(false);
          return;
        }
        stopAllTtsPlayback(true);
        updatePlayheadUI(videoEl.currentTime, getVideoDuration());
        if (!videoEl.paused) syncTtsPlayback();
        render();
        updateTtsCaptionHighlights(videoEl.currentTime);
      });
      el.addEventListener('volumechange', () => {
        if (el !== videoEl) return;
        updateVolumeUI();
        if (videoEl.muted) {
          stopAllTtsPlayback(true);
        } else if (!videoEl.paused) {
          syncTtsPlayback();
        }
      });
      el.addEventListener('loadedmetadata', () => {
        if (el !== videoEl) return;
        if (playbackSpeed !== 1) videoEl.playbackRate = playbackSpeed;
        updateVolumeUI();
        if (currentRecordingId && (videoEl.currentSrc || videoEl.src)) {
          loadAudioWaveform(currentRecordingId, videoEl.currentSrc || videoEl.src);
        }
        lastRulerDuration = -1;
        lastTimelineKey = '';
        updatePlayheadUI(videoEl.currentTime, getVideoDuration());
        updateOverlayBounds();
        render(true);
      });
      el.addEventListener('play', () => {
        if (el !== videoEl) return;
        ensureTtsAudioContext();
        updatePlayheadUI(videoEl.currentTime, getVideoDuration());
        startPlayheadRaf();
        syncTtsPlayback();
        render();
      });
      el.addEventListener('pause', () => {
        if (el !== videoEl) return;
        stopPlayheadRaf();
        stopAllTtsPlayback(true);
        updatePlayheadUI(videoEl.currentTime, getVideoDuration());
        render();
      });
      el.addEventListener('ended', () => {
        if (el !== videoEl) return;
        stopPlayheadRaf();
        stopAllTtsPlayback(true);
        updatePlayheadUI(videoEl.currentTime, getVideoDuration());
        render();
      });
    };
    bindMediaEventsFn(videoEl);

    // Resize handling
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => {
        updateOverlayBounds();
        render();
      });
      ro.observe(stageEl);
      ro.observe(videoEl);
    }
    window.addEventListener('resize', () => {
      updateOverlayBounds();
      render();
    });
    document.addEventListener('fullscreenchange', () => {
      setTimeout(() => {
        updateOverlayBounds();
        render();
      }, 100);
    });

    // Interactive shape drawing / area selection on mousedown
    stageEl.addEventListener('mousedown', startDrawingNew);

    // Clicking stage toggles play/pause in view mode, or deselects in edit mode
    stageEl.addEventListener('click', (e) => {
      // Don't act if user was dragging or clicked a modal/toolbar
      if (isDrawingNew || isDragging || isTlDragging) return;
      if (isEditMode) return;
      togglePlayPause();
    });

    stageEl.addEventListener('dblclick', (e) => {
      if (isEditMode) return;
      toggleFullscreen();
    });

    // Clicking stage deselects when in select mode and clicking blank space
    stageEl.addEventListener('mousedown', (e) => {
      if (!isEditMode) return;
      if (activeTool === 'select' && isStageBackgroundTarget(e.target)) {
        selectedId = null;
        render();
      }
    });
  }

  // Run init on DOMContentLoaded or immediately if ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Canvas renderer for exporting video with burned-in annotations
  function drawAnnotationsOnCanvas(ctx, w, h, curTime) {
    const active = annotations.filter(a => curTime >= a.startTime && curTime <= a.endTime);
    if (active.length === 0) return;

    const scale = Math.max(0.6, w / 960);

    active.forEach(ann => {
      const color = ann.color || '#38bdf8';
      const x = ((ann.x || 0) / 100) * w;
      const y = ((ann.y || 0) / 100) * h;
      const bw = ((ann.w || 18) / 100) * w;
      const bh = ((ann.h || 10) / 100) * h;

      ctx.save();
      if (ann.type === 'rect') {
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.5, (ann.strokeWidth || 3) * scale);
        ctx.strokeRect(x, y, bw, bh);
      } else if (ann.type === 'highlight') {
        ctx.fillStyle = hexToRgba(color, 0.35);
        ctx.fillRect(x, y, bw, bh);
      } else if (ann.type === 'arrow') {
        const x2 = ((ann.x2 !== undefined ? ann.x2 : (ann.x || 0) + 15) / 100) * w;
        const y2 = ((ann.y2 !== undefined ? ann.y2 : (ann.y || 0) + 15) / 100) * h;
        const baseSw = ann.strokeWidth || 4;
        const lw = Math.max(2, baseSw * scale);
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        const angle = Math.atan2(y2 - y, x2 - x);
        const headLen = Math.max(12, (baseSw * 3 + 4) * scale);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
      } else if (ann.type === 'badge') {
        const fSize = Math.max(10, (ann.fontSize || 13) * scale);
        const r = Math.max(11, Math.round(fSize * 1.15));
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.5, 2 * scale);
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = `700 ${Math.round(fSize)}px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(ann.badge || 1), x, y + 1);
      } else if (ann.type === 'text') {
        const fSize = Math.max(12, (ann.fontSize || 14) * scale);
        ctx.font = `600 ${Math.round(fSize)}px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 4 * scale;
        ctx.fillStyle = color;
        const lines = String(ann.text || '').split('\n');
        lines.forEach((line, idx) => {
          ctx.fillText(line, x, y + idx * (fSize * 1.3));
        });
      } else if (ann.type === 'callout') {
        const fSize = Math.max(11, (ann.fontSize || 13) * scale);
        const padX = 10 * scale;
        const padY = 7 * scale;
        ctx.font = `500 ${Math.round(fSize)}px system-ui, -apple-system, sans-serif`;
        const textStr = String(ann.text || 'Note');
        const lines = textStr.split('\n');
        let maxTextW = 0;
        lines.forEach(l => {
          const m = ctx.measureText(l).width;
          if (m > maxTextW) maxTextW = m;
        });
        const cardW = Math.max(bw, maxTextW + padX * 2);
        const cardH = Math.max(28 * scale, lines.length * (fSize * 1.35) + padY * 2);

        if (ann.x2 !== undefined && ann.y2 !== undefined) {
          const ax = (ann.x2 / 100) * w;
          const ay = (ann.y2 / 100) * h;
          ctx.strokeStyle = color;
          ctx.lineWidth = Math.max(1.5, ((ann.strokeWidth || 4) * 0.5) * scale);
          ctx.beginPath();
          ctx.moveTo(x + cardW / 2, y + cardH / 2);
          ctx.lineTo(ax, ay);
          ctx.stroke();
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(ax, ay, 4 * scale, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.5, ((ann.strokeWidth || 4) * 0.5) * scale);
        const rad = 6 * scale;
        ctx.beginPath();
        ctx.moveTo(x + rad, y);
        ctx.lineTo(x + cardW - rad, y);
        ctx.quadraticCurveTo(x + cardW, y, x + cardW, y + rad);
        ctx.lineTo(x + cardW, y + cardH - rad);
        ctx.quadraticCurveTo(x + cardW, y + cardH, x + cardW - rad, y + cardH);
        ctx.lineTo(x + rad, y + cardH);
        ctx.quadraticCurveTo(x, y + cardH, x, y + cardH - rad);
        ctx.lineTo(x, y + rad);
        ctx.quadraticCurveTo(x, y, x + rad, y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        lines.forEach((line, idx) => {
          ctx.fillText(line, x + padX, y + padY + idx * (fSize * 1.35));
        });
      } else if (ann.type === 'tts') {
        if (isTtsCaptionsEnabled() && ann.showCaption !== false) {
          const progress = getTtsSpeechProgress(ann, curTime);
          const tokens = buildTtsCaptionTokens(ann.text, progress.timings, progress.speechDur);
          if (tokens.length > 0) {
            const fSize = Math.max(14, Math.round(18 * scale));
            const baseFont = `500 ${fSize}px system-ui, -apple-system, sans-serif`;
            ctx.font = baseFont;
            const maxBarW = w * 0.88;
            const padX = Math.round(20 * scale);
            const padY = Math.round(9 * scale);
            const maxTextW = Math.max(180, Math.min(maxBarW - padX * 2 - Math.round(44 * scale), fSize * 42));
            const wrappedLines = wrapTtsCaptionLines(tokens, ctx, maxTextW);
            const { pageIdx, totalPages, visibleLines } = getTtsCaptionPageState(tokens, wrappedLines, progress, 1);

            const lineH = Math.round(fSize * 1.4);
            const maxLineW = Math.max(...visibleLines.map(ln => ln.width), 60);
            const pageExtra = totalPages > 1 ? Math.round(42 * scale) : 0;
            const boxW = Math.min(maxBarW, maxLineW + padX * 2 + pageExtra);
            const boxH = lineH + padY * 2;
            const bx = (w - boxW) / 2;
            const by = h - boxH - Math.round(h * 0.045);
            const rad = Math.round(8 * scale);

            ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
            ctx.lineWidth = Math.max(1, 1.5 * scale);
            ctx.beginPath();
            ctx.moveTo(bx + rad, by);
            ctx.lineTo(bx + boxW - rad, by);
            ctx.quadraticCurveTo(bx + boxW, by, bx + boxW, by + rad);
            ctx.lineTo(bx + boxW, by + boxH - rad);
            ctx.quadraticCurveTo(bx + boxW, by + boxH, bx + boxW - rad, by + boxH);
            ctx.lineTo(bx + rad, by + boxH);
            ctx.quadraticCurveTo(bx, by + boxH, bx, by + boxH - rad);
            ctx.lineTo(bx, by + rad);
            ctx.quadraticCurveTo(bx, by, bx + rad, by);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            if (totalPages > 1) {
              ctx.save();
              ctx.font = `600 ${Math.max(10, Math.round(11 * scale))}px ui-monospace, monospace`;
              ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
              ctx.textAlign = 'right';
              ctx.textBaseline = 'middle';
              ctx.fillText(`${pageIdx + 1}/${totalPages}`, bx + boxW - Math.round(12 * scale), by + boxH / 2);
              ctx.restore();
            }

            const textCenterX = bx + (boxW - (totalPages > 1 ? Math.round(24 * scale) : 0)) / 2;
            ctx.font = baseFont;
            ctx.fillStyle = '#f8fafc';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            if (visibleLines.length > 0) {
              const lineStr = visibleLines[0].tokens.map(t => t.text).join(' ');
              ctx.fillText(lineStr, textCenterX, by + boxH / 2);
            }
          }
        }
      }
      ctx.restore();
    });
  }

  function exportAnnotatedVideo(opts = {}) {
    return new Promise((resolve, reject) => {
      if (!videoEl || !videoEl.src) {
        return reject(new Error('No active video loaded.'));
      }
      const filename = (opts.filename || 'annotated_video').replace(/\.webm$/i, '') + '.webm';
      const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : () => {};
      const signal = opts.signal || null;

      const ttsAnns = isTtsEnabled()
        ? annotations.filter(a => a.type === 'tts' && String(a.text || '').trim().length > 0).sort((a, b) => a.startTime - b.startTime)
        : [];

      const offVideo = document.createElement('video');
      offVideo.crossOrigin = 'anonymous';
      offVideo.playsInline = true;
      offVideo.muted = ttsAnns.length === 0;
      offVideo.src = videoEl.currentSrc || videoEl.src;

      let recorder = null;
      let combinedStream = null;
      let exportAudioCtx = null;
      let exportKeepAliveOsc = null;
      const exportTtsNodes = [];
      let rafId = null;
      let stopFallbackTimer = null;
      let aborted = false;
      let finished = false;

      const cleanup = () => {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (stopFallbackTimer) {
          clearTimeout(stopFallbackTimer);
          stopFallbackTimer = null;
        }
        exportTtsNodes.forEach((n) => {
          try { n.stop(); } catch (_) {}
          try { n.disconnect(); } catch (_) {}
        });
        exportTtsNodes.length = 0;
        if (exportKeepAliveOsc) {
          try { exportKeepAliveOsc.stop(); } catch (_) {}
          exportKeepAliveOsc = null;
        }
        if (exportAudioCtx) {
          try { exportAudioCtx.close(); } catch (_) {}
          exportAudioCtx = null;
        }
        if (combinedStream) {
          try { combinedStream.getTracks().forEach(t => t.stop()); } catch (_) {}
        }
        try { offVideo.pause(); } catch (_) {}
        offVideo.src = '';
      };

      if (signal) {
        signal.addEventListener('abort', () => {
          aborted = true;
          if (recorder && recorder.state !== 'inactive') {
            try { recorder.stop(); } catch (_) {}
          }
          cleanup();
          reject(new Error('Export cancelled'));
        }, { once: true });
      }

      offVideo.addEventListener('error', () => {
        cleanup();
        reject(new Error('Failed to load video for export.'));
      }, { once: true });

      offVideo.addEventListener('loadedmetadata', async () => {
        if (aborted) return;
        const w = offVideo.videoWidth || 1280;
        const h = offVideo.videoHeight || 720;
        const dur = (isFinite(offVideo.duration) && offVideo.duration > 0) ? offVideo.duration : getVideoDuration();

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');

        const canvasStream = canvas.captureStream(30);
        const tracks = [...canvasStream.getVideoTracks()];

        let hasAudio = false;
        let videoGainNode = null;
        let mixDest = null;
        const preparedTts = [];

        if (ttsAnns.length > 0 && (window.AudioContext || window.webkitAudioContext)) {
          try {
            const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
            exportAudioCtx = new AudioCtxClass();
            if (exportAudioCtx.state === 'suspended') {
              await exportAudioCtx.resume().catch(() => {});
            }

            for (let i = 0; i < ttsAnns.length; i++) {
              if (aborted) return;
              const ann = ttsAnns[i];
              onProgress(0, 0, dur);
              const clip = await fetchTtsClip(ann.text, ann.voice || getDefaultTtsVoice(), ann.rate || getDefaultTtsRate());
              const decoded = await exportAudioCtx.decodeAudioData(clip.bytes.slice(0));
              preparedTts.push({ ann, buffer: decoded, triggered: false, activeUntil: -1 });
            }

            mixDest = exportAudioCtx.createMediaStreamDestination();
            // Keep-alive silent tone ensures Opus audio stream never stalls during silent spans
            exportKeepAliveOsc = exportAudioCtx.createOscillator();
            const keepGain = exportAudioCtx.createGain();
            keepGain.gain.value = 0.00001;
            exportKeepAliveOsc.connect(keepGain);
            keepGain.connect(mixDest);
            exportKeepAliveOsc.start();

            // Route original video audio into mixDest without playing through user speakers
            try {
              const vidSrc = exportAudioCtx.createMediaElementSource(offVideo);
              videoGainNode = exportAudioCtx.createGain();
              videoGainNode.gain.value = 1.0;
              vidSrc.connect(videoGainNode);
              videoGainNode.connect(mixDest);
            } catch (_) {}

            mixDest.stream.getAudioTracks().forEach(t => tracks.push(t));
            hasAudio = mixDest.stream.getAudioTracks().length > 0;
          } catch (ttsErr) {
            cleanup();
            reject(new Error(`TTS export failed: ${ttsErr.message || 'synthesis error'}`));
            return;
          }
        } else {
          // Preserve original audio track if supported and present
          try {
            const cap = offVideo.captureStream ? offVideo.captureStream() : (offVideo.mozCaptureStream ? offVideo.mozCaptureStream() : null);
            if (cap) {
              const aTracks = cap.getAudioTracks().filter(t => t.readyState === 'live');
              aTracks.forEach(t => tracks.push(t));
              hasAudio = aTracks.length > 0;
            }
          } catch (_) {}
        }

        if (aborted) return;

        combinedStream = new MediaStream(tracks);
        const mimeCandidates = hasAudio
          ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
          : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
        const mimeType = (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported)
          ? (mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || 'video/webm')
          : 'video/webm';

        const chunks = [];
        try {
          recorder = new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 4000000 });
        } catch (_) {
          recorder = new MediaRecorder(combinedStream);
        }

        const completeDownload = () => {
          if (finished || aborted) return;
          finished = true;
          cleanup();
          const blob = new Blob(chunks, { type: 'video/webm' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
          onProgress(100, dur, dur);
          resolve(filename);
        };

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        recorder.onerror = (ev) => {
          cleanup();
          if (!finished && !aborted) {
            finished = true;
            reject(new Error((ev && ev.error && ev.error.message) || 'MediaRecorder error'));
          }
        };

        recorder.onstop = completeDownload;

        let finalizing = false;
        const finalizeExport = () => {
          if (finalizing || finished || aborted) return;
          finalizing = true;
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
          try {
            ctx.drawImage(offVideo, 0, 0, w, h);
            drawAnnotationsOnCanvas(ctx, w, h, dur);
          } catch (_) {}

          if (recorder && recorder.state !== 'inactive') {
            try { recorder.requestData(); } catch (_) {}
            try { recorder.stop(); } catch (_) {}
            // Stopping tracks forces MediaRecorder to flush & emit onstop reliably in Firefox/Chrome
            if (combinedStream) {
              try { combinedStream.getTracks().forEach(t => t.stop()); } catch (_) {}
            }
            stopFallbackTimer = setTimeout(completeDownload, 1500);
          } else {
            completeDownload();
          }
        };

        const renderFrame = () => {
          if (aborted || finalizing || finished) return;
          const cur = offVideo.currentTime || 0;

          if (exportAudioCtx && mixDest && preparedTts.length > 0) {
            let duckingActive = false;
            preparedTts.forEach((item) => {
              if (!item.triggered && cur >= item.ann.startTime) {
                item.triggered = true;
                const srcNode = exportAudioCtx.createBufferSource();
                srcNode.buffer = item.buffer;
                srcNode.connect(mixDest);
                const maxPlay = Math.max(0.1, item.ann.endTime - cur + 0.25);
                const playDur = Math.min(item.buffer.duration, maxPlay);
                item.activeUntil = cur + playDur;
                srcNode.start();
                exportTtsNodes.push(srcNode);
              }
              if (item.triggered && item.ann.duckVideo !== false && cur < item.activeUntil) {
                duckingActive = true;
              }
            });
            if (videoGainNode) {
              const targetGain = duckingActive ? 0.2 : 1.0;
              if (Math.abs(videoGainNode.gain.value - targetGain) > 0.01) {
                videoGainNode.gain.setTargetAtTime(targetGain, exportAudioCtx.currentTime, 0.05);
              }
            }
          }

          ctx.drawImage(offVideo, 0, 0, w, h);
          drawAnnotationsOnCanvas(ctx, w, h, cur);
          const pct = Math.min(99, Math.round((cur / (dur > 0 ? dur : 1)) * 100));
          onProgress(pct, cur, dur);
          if (offVideo.ended) {
            finalizeExport();
            return;
          }
          rafId = requestAnimationFrame(renderFrame);
        };

        offVideo.addEventListener('ended', finalizeExport, { once: true });

        recorder.start(250);
        offVideo.play().then(() => {
          renderFrame();
        }).catch(err => {
          cleanup();
          reject(err);
        });
      }, { once: true });
    });
  }

  function exportAnimatedGif(opts = {}) {
    return new Promise((resolve, reject) => {
      if (!videoEl || !videoEl.src) {
        return reject(new Error('No active video loaded.'));
      }
      if (typeof window.CtlabsGifEncoder !== 'function') {
        return reject(new Error('GIF encoder is not loaded.'));
      }

      const filename = (opts.filename || 'recording').replace(/\.(gif|webm|mp4|zip)$/i, '') + '.gif';
      const fps = Math.max(1, Math.min(30, parseInt(opts.fps, 10) || 8));
      const maxWidth = parseInt(opts.maxWidth, 10) || 640;
      const includeAnnotations = opts.includeAnnotations !== false;
      const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : () => {};
      const signal = opts.signal || null;

      const offVideo = document.createElement('video');
      offVideo.crossOrigin = 'anonymous';
      offVideo.playsInline = true;
      offVideo.muted = true;
      offVideo.preload = 'auto';
      offVideo.src = videoEl.currentSrc || videoEl.src;

      let aborted = false;
      let finished = false;
      let rafId = null;
      const cleanup = () => {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        try { offVideo.pause(); } catch (_) {}
        offVideo.src = '';
      };

      if (signal) {
        signal.addEventListener('abort', () => {
          aborted = true;
          cleanup();
          reject(new Error('Export cancelled'));
        }, { once: true });
      }

      offVideo.addEventListener('error', () => {
        cleanup();
        if (!finished && !aborted) {
          finished = true;
          reject(new Error('Failed to load video for GIF export.'));
        }
      }, { once: true });

      offVideo.addEventListener('loadeddata', () => {
        if (aborted || finished) return;
        try {
          const srcW = offVideo.videoWidth || 1280;
          const srcH = offVideo.videoHeight || 720;
          const dur = (isFinite(offVideo.duration) && offVideo.duration > 0) ? offVideo.duration : getVideoDuration();
          if (!dur || dur <= 0) {
            cleanup();
            return reject(new Error('Video duration is unknown; cannot export GIF.'));
          }

          const scale = (maxWidth > 0 && srcW > maxWidth) ? (maxWidth / srcW) : 1;
          const outW = Math.max(2, Math.round(srcW * scale));
          const outH = Math.max(2, Math.round(srcH * scale));

          const canvas = document.createElement('canvas');
          canvas.width = outW;
          canvas.height = outH;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });

          const encoder = new window.CtlabsGifEncoder(outW, outH, 0);
          const stepSec = 1 / fps;
          const defaultDelayCs = Math.max(2, Math.round(100 / fps));
          let nextCaptureTime = 0;
          let lastCaptureTime = -1;

          const captureFrame = (t) => {
            ctx.drawImage(offVideo, 0, 0, outW, outH);
            if (includeAnnotations && annotations.length > 0) {
              drawAnnotationsOnCanvas(ctx, outW, outH, t);
            }
            const imgData = ctx.getImageData(0, 0, outW, outH);
            const delayCs = lastCaptureTime < 0
              ? defaultDelayCs
              : Math.max(2, Math.round((t - lastCaptureTime) * 100));
            encoder.addFrame(imgData.data, delayCs);
            lastCaptureTime = t;
            nextCaptureTime = t + stepSec;
          };

          const finalizeGif = () => {
            if (aborted || finished) return;
            finished = true;
            if (rafId) {
              cancelAnimationFrame(rafId);
              rafId = null;
            }
            try {
              if (lastCaptureTime < 0 || (dur - lastCaptureTime) >= stepSec * 0.5) {
                captureFrame(dur);
              }
              const gifBytes = encoder.finish();
              cleanup();

              const blob = new Blob([gifBytes], { type: 'image/gif' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = filename;
              document.body.appendChild(a);
              a.click();
              a.remove();
              setTimeout(() => URL.revokeObjectURL(url), 5000);
              onProgress(100, dur, dur);
              resolve(filename);
            } catch (err) {
              cleanup();
              reject(err);
            }
          };

          const renderLoop = () => {
            if (aborted || finished) return;
            if (offVideo.readyState >= 2) {
              const cur = offVideo.currentTime || 0;
              if (cur >= nextCaptureTime || lastCaptureTime < 0) {
                captureFrame(cur);
                const pct = Math.min(99, Math.round((cur / dur) * 100));
                onProgress(pct, cur, dur);
              }
            }
            if (offVideo.ended) {
              finalizeGif();
              return;
            }
            rafId = requestAnimationFrame(renderLoop);
          };

          offVideo.addEventListener('ended', finalizeGif, { once: true });
          offVideo.playbackRate = fps <= 10 ? 2.0 : 1.5;
          offVideo.play().then(() => {
            renderLoop();
          }).catch(err => {
            cleanup();
            if (!aborted && !finished) {
              finished = true;
              reject(err);
            }
          });
        } catch (err) {
          cleanup();
          if (!aborted && !finished) {
            finished = true;
            reject(err);
          }
        }
      }, { once: true });
    });
  }

  function setMediaElement(customEl) {
    ttsPlayPreloadToken++;
    cancelTtsAutoMeasure();
    stopPlayheadRaf();
    stopAllTtsPlayback(true);
    stopTtsPreview();
    videoEl = customEl || nativeVideoEl;
    if (videoEl && bindMediaEventsFn) {
      bindMediaEventsFn(videoEl);
    }
    if (videoEl) {
      try { videoEl.playbackRate = playbackSpeed; } catch (_) {}
    }
    lastOverlayRectKey = '';
    lastRulerDuration = -1;
    lastTimelineKey = '';
    lastWaveformKey = '';
    if (syncVolumeUIFn) syncVolumeUIFn();
    if (videoEl) {
      updatePlayheadUI(videoEl.currentTime || 0, getVideoDuration());
    }
    updateOverlayBounds();
    render(true);
  }

  // Public API
  window.VideoAnnotations = {
    init,
    loadForRecording,
    clear,
    setMediaElement,
    setAudioPeaks,
    refreshLayout: () => {
      lastOverlayRectKey = '';
      updateOverlayBounds();
      render(true);
    },
    toggleEditMode,
    toggleTimeline,
    isTimelineVisible,
    selectTool,
    addAnnotation,
    deleteAnnotation,
    selectAnnotation,
    getAnnotations: () => annotations.slice(),
    drawAnnotationsOnCanvas,
    fetchTtsClip,
    getDefaultTtsVoice,
    getDefaultTtsRate,
    exportAnnotatedVideo,
    exportAnimatedGif,
    save: saveAnnotations,
    formatTime,
    parseTime
  };
})();
