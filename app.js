'use strict';

(() => {
  const APP_SLUG = 'finish-together';
  const SCHEMA_VERSION = 1;
  const MAX_DISHES = 10;
  const MIN_MINUTES = 0.5;
  const MAX_MINUTES = 240;
  const LANG_KEY = 'finish-together.language';
  const STATE_KEY = 'finish-together.state';
  const PREFS_KEY = 'finish-together.prefs';
  const PALETTE = ['#b8532a', '#2f5d48', '#9f7529', '#44647a', '#7d4c5b'];

  const PRESETS = {
    breakfast: [
      { key: 'pBreakfast1', minutes: 8 },
      { key: 'pBreakfast2', minutes: 4 },
      { key: 'pBreakfast3', minutes: 3 },
      { key: 'pBreakfast4', minutes: 2 }
    ],
    dinner: [
      { key: 'pDinner1', minutes: 25 },
      { key: 'pDinner2', minutes: 15 },
      { key: 'pDinner3', minutes: 12 },
      { key: 'pDinner4', minutes: 5 }
    ],
    pasta: [
      { key: 'pPasta1', minutes: 10 },
      { key: 'pPasta2', minutes: 7 },
      { key: 'pPasta3', minutes: 6 }
    ]
  };

  const el = id => document.getElementById(id);

  // Global error escape hatch so users never face a silent dead screen.
  function showCrashBanner() {
    const banner = el('crashBanner');
    if (banner) banner.hidden = false;
  }
  window.addEventListener('error', showCrashBanner);
  window.addEventListener('unhandledrejection', showCrashBanner);

  // Safe storage helpers (only getItem/setItem/removeItem for archive isolation).
  function readJSON(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }

  // Language state
  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

  const currentLang = () => choice || detectLanguage(navigator.languages, navigator.language);
  const dict = () => messages[currentLang()] || messages.en;
  function fmt(key, vars = {}) {
    let text = dict()[key] || messages.en[key] || key;
    for (const [k, v] of Object.entries(vars)) text = text.replaceAll('{' + k + '}', String(v));
    return text;
  }

  // Formatting helpers
  function clampMinutes(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return 1;
    return Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, Math.round(num * 2) / 2));
  }
  function pad2(n) { return String(Math.max(0, Math.floor(n))).padStart(2, '0'); }
  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
  }
  function formatShortOffset(ms) {
    const totalSec = Math.max(0, Math.round(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return s === 0 ? `${m}:00` : `${m}:${pad2(s)}`;
  }
  function formatClock(ms) {
    const d = new Date(ms);
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }
  function defaultTargetInputValue(totalMs) {
    const d = new Date(Date.now() + Math.max(totalMs, 60000));
    d.setSeconds(0, 0);
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  // Preferences
  const savedPrefs = readJSON(PREFS_KEY);
  const prefs = {
    sound: savedPrefs?.sound !== false,
    tone: ['bell', 'double', 'soft'].includes(savedPrefs?.tone) ? savedPrefs.tone : 'bell',
    vibrate: savedPrefs?.vibrate !== false
  };
  function savePrefs() {
    writeJSON(PREFS_KEY, { schemaVersion: SCHEMA_VERSION, ...prefs });
  }

  // App state (single source of truth; Date.now() anchored when running)
  let nextId = 1;
  function makeDish(name, minutes, colorIndex, presetKey = null) {
    return {
      id: 'd' + (nextId++),
      name: String(name || '').slice(0, 40),
      minutes: clampMinutes(minutes),
      colorIndex: Number.isInteger(colorIndex) ? colorIndex % PALETTE.length : 0,
      presetKey
    };
  }
  function presetDishes(presetId) {
    const spec = PRESETS[presetId] || PRESETS.breakfast;
    return spec.map((item, idx) => makeDish(fmt(item.key), item.minutes, idx, item.key));
  }

  function sanitizeDishes(list) {
    if (!Array.isArray(list)) return null;
    const out = [];
    for (let i = 0; i < Math.min(list.length, MAX_DISHES); i++) {
      const item = list[i];
      if (!item || typeof item !== 'object') continue;
      const mins = Number(item.minutes);
      if (!Number.isFinite(mins) || mins < MIN_MINUTES || mins > MAX_MINUTES) continue;
      const name = typeof item.name === 'string' && item.name.trim()
        ? item.name.trim().slice(0, 40)
        : fmt('defaultDish', { n: out.length + 1 });
      out.push({
        id: typeof item.id === 'string' && item.id ? item.id.slice(0, 24) : 'd' + (nextId++),
        name,
        minutes: clampMinutes(mins),
        colorIndex: Number.isInteger(item.colorIndex) ? Math.abs(item.colorIndex) % PALETTE.length : out.length % PALETTE.length,
        presetKey: typeof item.presetKey === 'string' ? item.presetKey : null
      });
    }
    return out.length ? out : null;
  }

  function loadInitialState() {
    const saved = readJSON(STATE_KEY);
    if (saved?.schemaVersion === SCHEMA_VERSION) {
      const dishes = sanitizeDishes(saved.dishes);
      if (dishes) {
        for (const d of dishes) {
          const m = /^d(\d+)$/.exec(d.id);
          if (m) nextId = Math.max(nextId, Number(m[1]) + 1);
        }
        const status = ['idle', 'running', 'paused', 'done'].includes(saved.status) ? saved.status : 'idle';
        const mode = saved.mode === 'at' ? 'at' : 'now';
        const ackMap = {};
        if (saved.ackMap && typeof saved.ackMap === 'object') {
          for (const d of dishes) {
            if (typeof saved.ackMap[d.id] === 'number') ackMap[d.id] = saved.ackMap[d.id];
          }
        }
        const alertedMap = {};
        if (saved.alertedMap && typeof saved.alertedMap === 'object') {
          for (const d of dishes) {
            if (saved.alertedMap[d.id] === true) alertedMap[d.id] = true;
          }
        }
        return {
          status,
          mode,
          activePreset: typeof saved.activePreset === 'string' ? saved.activePreset : null,
          targetTimeValue: typeof saved.targetTimeValue === 'string' && /^\d{2}:\d{2}$/.test(saved.targetTimeValue) ? saved.targetTimeValue : '',
          targetEndMs: typeof saved.targetEndMs === 'number' && Number.isFinite(saved.targetEndMs) ? saved.targetEndMs : null,
          totalMs: typeof saved.totalMs === 'number' && saved.totalMs > 0 ? saved.totalMs : null,
          pausedRemainingMs: typeof saved.pausedRemainingMs === 'number' && saved.pausedRemainingMs > 0 ? saved.pausedRemainingMs : null,
          runStartMs: typeof saved.runStartMs === 'number' && Number.isFinite(saved.runStartMs) ? saved.runStartMs : null,
          dishes,
          ackMap,
          alertedMap,
          doneAlerted: saved.doneAlerted === true
        };
      }
    }
    return {
      status: 'idle',
      mode: 'now',
      activePreset: 'breakfast',
      targetTimeValue: '',
      targetEndMs: null,
      totalMs: null,
      pausedRemainingMs: null,
      runStartMs: null,
      dishes: presetDishes('breakfast'),
      ackMap: {},
      alertedMap: {},
      doneAlerted: false
    };
  }

  const state = loadInitialState();
  window.__finishTogetherState = state; // Expose read-only reference for site.js update guard

  function persistState() {
    writeJSON(STATE_KEY, {
      schemaVersion: SCHEMA_VERSION,
      ...state
    });
  }

  // Schedule calculation (always backward from targetEndMs)
  function computeMaxMs(dishes = state.dishes) {
    let max = 60000;
    for (const d of dishes) max = Math.max(max, d.minutes * 60000);
    return max;
  }

  function resolveTargetMs(now = Date.now()) {
    const totalMs = computeMaxMs();
    if (state.mode !== 'at' || !/^\d{2}:\d{2}$/.test(state.targetTimeValue)) {
      return { endMs: now + totalMs, startMs: now, totalMs, tomorrow: false, immediate: true };
    }
    const [hh, mm] = state.targetTimeValue.split(':').map(Number);
    const candidate = new Date(now);
    candidate.setHours(hh, mm, 0, 0);
    let tomorrow = false;
    // If target cannot fit full cooking duration (with 5s grace), schedule for tomorrow
    if (candidate.getTime() - totalMs < now - 5000) {
      candidate.setDate(candidate.getDate() + 1);
      tomorrow = true;
    }
    const endMs = candidate.getTime();
    const startMs = Math.max(now, endMs - totalMs);
    return { endMs, startMs, totalMs, tomorrow, immediate: startMs - now < 60000 };
  }

  function computeSchedule(now = Date.now()) {
    let endMs;
    if (state.status === 'running' && state.targetEndMs) {
      endMs = state.targetEndMs;
    } else if (state.status === 'paused' && state.pausedRemainingMs != null) {
      endMs = now + state.pausedRemainingMs;
    } else if (state.status === 'done' && state.targetEndMs) {
      endMs = state.targetEndMs;
    } else {
      endMs = resolveTargetMs(now).endMs;
    }
    const maxMs = computeMaxMs();
    const firstStartMs = endMs - maxMs;
    const rows = state.dishes.map((dish, originalIndex) => {
      const durMs = dish.minutes * 60000;
      const startAtMs = endMs - durMs;
      const offsetMs = startAtMs - firstStartMs;
      let phase = 'waiting';
      let progress = 0;
      if (state.status === 'running' || state.status === 'paused') {
        if (now >= endMs) {
          phase = 'done';
          progress = 1;
        } else if (now >= startAtMs) {
          if (state.ackMap[dish.id]) {
            phase = 'cooking';
          } else {
            phase = 'cue';
          }
          progress = Math.min(1, Math.max(0, (now - startAtMs) / durMs));
        }
      } else if (state.status === 'done') {
        phase = 'done';
        progress = 1;
      }
      return {
        dish,
        originalIndex,
        durMs,
        startAtMs,
        endMs,
        offsetMs,
        phase,
        progress,
        color: PALETTE[dish.colorIndex % PALETTE.length]
      };
    });
    rows.sort((a, b) => a.startAtMs - b.startAtMs || a.originalIndex - b.originalIndex);
    return { rows, endMs, firstStartMs, maxMs };
  }

  // Wake Lock manager (NO silent audio hacks!)
  let wakeSentinel = null;
  let wakeState = 'ready'; // ready | active | unsupported

  async function requestWakeLock() {
    if (!('wakeLock' in navigator) || typeof navigator.wakeLock?.request !== 'function') {
      wakeState = 'unsupported';
      renderWakeBadge();
      return;
    }
    if (wakeSentinel || document.visibilityState !== 'visible') return;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      wakeSentinel = sentinel;
      wakeState = 'active';
      sentinel.addEventListener('release', () => {
        if (wakeSentinel === sentinel) wakeSentinel = null;
        if (state.status !== 'running') wakeState = 'ready';
        renderWakeBadge();
      });
      renderWakeBadge();
    } catch {
      wakeState = 'ready';
      renderWakeBadge();
    }
  }

  async function releaseWakeLock() {
    const current = wakeSentinel;
    wakeSentinel = null;
    if (current) {
      try { await current.release(); } catch {}
    }
    if (wakeState === 'active') wakeState = 'ready';
    renderWakeBadge();
  }

  function renderWakeBadge() {
    const badge = el('wakeBadge');
    const text = el('wakeText');
    if (!badge || !text) return;
    badge.hidden = state.status !== 'running';
    badge.classList.toggle('is-active', wakeState === 'active');
    badge.classList.toggle('is-warn', wakeState === 'unsupported');
    if (wakeState === 'active') text.textContent = fmt('wakeActive');
    else if (wakeState === 'unsupported') text.textContent = fmt('wakeUnsupported');
    else text.textContent = fmt('wakeReady');
  }

  // Web Audio chime synthesis (zero external files, clean suspend/close lifecycle)
  let audioCtx = null;
  let idleAudioTimer = null;

  function ensureAudio() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try {
      if (!audioCtx || audioCtx.state === 'closed') audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch {
      return null;
    }
  }

  function releaseAudioSoon() {
    if (idleAudioTimer) clearTimeout(idleAudioTimer);
    idleAudioTimer = setTimeout(() => {
      if (audioCtx && audioCtx.state === 'running') {
        audioCtx.suspend().catch(() => {});
      }
    }, 4000);
  }

  function playNote(ctx, freq, startOffset, duration, peak, type = 'sine') {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  function playChime(kind = 'cue', force = false) {
    if (!force && !prefs.sound) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const style = prefs.tone;
      if (kind === 'done') {
        playNote(ctx, 587.33, 0, 0.45, 0.16, 'sine');
        playNote(ctx, 739.99, 0.22, 0.45, 0.16, 'sine');
        playNote(ctx, 880.0, 0.44, 0.72, 0.19, 'sine');
      } else if (style === 'double') {
        playNote(ctx, 880, 0, 0.22, 0.15, 'triangle');
        playNote(ctx, 1174.66, 0.18, 0.34, 0.14, 'triangle');
      } else if (style === 'soft') {
        playNote(ctx, 440, 0, 0.18, 0.18, 'triangle');
        playNote(ctx, 329.63, 0.16, 0.22, 0.12, 'triangle');
      } else {
        playNote(ctx, 659.25, 0, 0.65, 0.16, 'sine');
        playNote(ctx, 1318.5, 0, 0.32, 0.05, 'sine');
      }
      releaseAudioSoon();
    } catch {}
    if (!force && prefs.vibrate && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(kind === 'done' ? [180, 80, 180, 80, 260] : [140, 60, 140]);
      } catch {}
    }
  }

  function closeAudio() {
    if (idleAudioTimer) { clearTimeout(idleAudioTimer); idleAudioTimer = null; }
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
  }

  // Toast with optional Undo (Top Layer via Popover API; zero layout shift)
  let toastTimer = null;
  let undoAction = null;

  function hideToast() {
    const toast = el('toast');
    if (!toast) return;
    if (typeof toast.hidePopover === 'function') {
      try { toast.hidePopover(); } catch {}
    }
    toast.hidden = true;
    undoAction = null;
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
  }

  function showToast(message, undoFn = null, durationMs = 2600) {
    const toast = el('toast');
    const text = el('toastText');
    const undoBtn = el('toastUndo');
    if (!toast || !text || !undoBtn) return;
    if (toastTimer) clearTimeout(toastTimer);
    text.textContent = message;
    undoAction = undoFn;
    undoBtn.hidden = !undoFn;
    toast.hidden = false;
    if (typeof toast.showPopover === 'function') {
      try { toast.showPopover(); } catch {}
    }
    toastTimer = setTimeout(hideToast, undoFn ? 4500 : durationMs);
  }

  // SVG circular dial static ticks
  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    return node;
  }

  function buildDialTicks() {
    const g = el('dialTicks');
    if (!g) return;
    g.replaceChildren();
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0;
      const angle = (i * Math.PI * 2) / 60 - Math.PI / 2;
      const rOuter = 132;
      const rInner = major ? 120 : 126;
      g.appendChild(svgEl('line', {
        x1: (160 + Math.cos(angle) * rInner).toFixed(2),
        y1: (160 + Math.sin(angle) * rInner).toFixed(2),
        x2: (160 + Math.cos(angle) * rOuter).toFixed(2),
        y2: (160 + Math.sin(angle) * rOuter).toFixed(2),
        stroke: i === 0 ? '#b8532a' : major ? '#27302a' : '#b7b0a1',
        'stroke-width': i === 0 ? 2.6 : major ? 1.8 : 1,
        'stroke-linecap': 'round'
      }));
    }
  }

  // Convert normalized fraction [0..1] remaining before 12 o'clock into SVG arc path
  function arcPath(cx, cy, r, fracRemaining) {
    const f = Math.min(0.9999, Math.max(0.001, fracRemaining));
    const endAngle = -Math.PI / 2;
    const startAngle = endAngle - f * Math.PI * 2;
    const x1 = cx + Math.cos(startAngle) * r;
    const y1 = cy + Math.sin(startAngle) * r;
    const x2 = cx + Math.cos(endAngle) * r;
    const y2 = cy + Math.sin(endAngle) * r;
    const largeArc = f > 0.5 ? 1 : 0;
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  }

  function renderDial(schedule, now) {
    const tracks = el('dialTracks');
    const pointer = el('dialPointer');
    const panel = document.querySelector('.dial-panel');
    if (!tracks || !pointer || !panel) return;
    tracks.replaceChildren();
    pointer.replaceChildren();

    const { rows, endMs, firstStartMs, maxMs } = schedule;
    const count = rows.length;
    const outerR = 112;
    const maxGap = count > 1 ? Math.min(9.5, (outerR - 79) / (count - 1)) : 0;
    const strokeW = Math.min(7, Math.max(3.5, count > 1 ? maxGap * 0.62 : 7));
    const totalSpan = Math.max(maxMs, state.totalMs || maxMs);

    const cueRows = rows.filter(r => r.phase === 'cue');
    panel.classList.toggle('is-cue', cueRows.length > 0 && state.status === 'running');
    panel.classList.toggle('is-done', state.status === 'done');

    for (let i = 0; i < count; i++) {
      const row = rows[i];
      const r = count > 1 ? outerR - i * maxGap : 104;
      // Subtle full guide track
      tracks.appendChild(svgEl('circle', {
        cx: 160, cy: 160, r: r.toFixed(2),
        fill: 'none', stroke: '#eae5d8', 'stroke-width': strokeW.toFixed(2)
      }));
      // Planned or remaining duration arc converging at 12 o'clock
      const plannedFrac = Math.max(0.015, row.durMs / totalSpan);
      tracks.appendChild(svgEl('path', {
        d: arcPath(160, 160, r, plannedFrac),
        fill: 'none',
        stroke: row.color,
        'stroke-width': strokeW.toFixed(2),
        'stroke-linecap': 'round',
        opacity: row.phase === 'waiting' && state.status === 'running' ? '0.32' : row.phase === 'done' ? '0.2' : '0.22'
      }));
      let activeFrac = plannedFrac;
      if (state.status === 'running' || state.status === 'paused') {
        const remainingForDish = Math.min(row.durMs, Math.max(0, endMs - now));
        activeFrac = remainingForDish / totalSpan;
      } else if (state.status === 'done') {
        activeFrac = 0;
      }
      if (activeFrac > 0.004) {
        tracks.appendChild(svgEl('path', {
          d: arcPath(160, 160, r, activeFrac),
          fill: 'none',
          stroke: row.phase === 'cue' ? '#b84227' : row.color,
          'stroke-width': strokeW.toFixed(2),
          'stroke-linecap': 'round',
          opacity: row.phase === 'waiting' && state.status !== 'idle' ? '0.72' : '1'
        }));
      }
    }

    // Current time pointer sweep toward 12 o'clock finish line
    if (state.status === 'running' || state.status === 'paused') {
      const remMs = Math.max(0, endMs - now);
      if (remMs <= totalSpan && remMs >= 0) {
        const frac = remMs / totalSpan;
        const ang = -Math.PI / 2 - frac * Math.PI * 2;
        pointer.appendChild(svgEl('line', {
          x1: (160 + Math.cos(ang) * 74).toFixed(2),
          y1: (160 + Math.sin(ang) * 74).toFixed(2),
          x2: (160 + Math.cos(ang) * 119).toFixed(2),
          y2: (160 + Math.sin(ang) * 119).toFixed(2),
          stroke: '#27302a',
          'stroke-width': 2.2,
          'stroke-linecap': 'round'
        }));
        pointer.appendChild(svgEl('circle', {
          cx: (160 + Math.cos(ang) * 119).toFixed(2),
          cy: (160 + Math.sin(ang) * 119).toFixed(2),
          r: 3.5,
          fill: '#27302a'
        }));
      }
    }

    // Center readout
    const caption = el('dialCaption');
    const primary = el('dialPrimary');
    const sub = el('dialSub');
    if (state.status === 'idle') {
      caption.textContent = fmt('totalTime');
      primary.textContent = formatDuration(maxMs);
      sub.textContent = fmt('serveAtSub', { time: formatClock(endMs) });
    } else if (state.status === 'done') {
      caption.textContent = fmt('allDone');
      primary.textContent = '00:00';
      sub.textContent = fmt('allDoneSub');
    } else if (state.status === 'paused') {
      caption.textContent = fmt('pausedLabel');
      primary.textContent = formatDuration(state.pausedRemainingMs ?? Math.max(0, endMs - now));
      const next = rows.find(r => r.phase === 'waiting');
      sub.textContent = next ? fmt('nextStartSub', { name: next.dish.name, time: formatShortOffset(next.startAtMs - now) }) : fmt('allCookingSub');
    } else if (now < firstStartMs) {
      caption.textContent = fmt('waitingFirst');
      primary.textContent = formatDuration(firstStartMs - now);
      sub.textContent = fmt('serveAtSub', { time: formatClock(endMs) });
    } else {
      caption.textContent = fmt('untilServe');
      primary.textContent = formatDuration(endMs - now);
      const next = rows.find(r => r.phase === 'waiting');
      sub.textContent = next ? fmt('nextStartSub', { name: next.dish.name, time: formatShortOffset(next.startAtMs - now) }) : fmt('allCookingSub');
    }
    primary.classList.toggle('is-long', primary.textContent.length >= 7);

    // Cue banner
    const cueBanner = el('cueBanner');
    const cueTitle = el('cueTitle');
    if (cueRows.length > 0 && state.status === 'running') {
      if (cueRows.length === 1) {
        const name = cueRows[0].dish.name || fmt('defaultDish', { n: cueRows[0].originalIndex + 1 });
        cueTitle.textContent = fmt('cueTitleSingle', { name });
      } else {
        const names = cueRows
          .map(r => r.dish.name || fmt('defaultDish', { n: r.originalIndex + 1 }))
          .join(' · ');
        cueTitle.textContent = `${fmt('cueTitleMulti', { n: cueRows.length })} — ${names}`;
      }
      cueBanner.hidden = false;
    } else {
      cueBanner.hidden = true;
    }
  }

  // Render editable dish list (only when idle; hidden while running to stay calm)
  function renderDishEditor() {
    const list = el('dishList');
    const addRow = el('addDishRow');
    const presetBar = el('presetBar');
    const countHint = el('dishCountHint');
    const editing = state.status === 'idle';

    list.hidden = !editing;
    addRow.hidden = !editing;
    presetBar.hidden = !editing;
    if (!editing) return;

    const schedule = computeSchedule(Date.now());
    const offsetById = new Map(schedule.rows.map(r => [r.dish.id, r]));

    countHint.textContent = fmt('dishCountFmt', { n: state.dishes.length, max: MAX_DISHES });
    el('addDishBtn').disabled = state.dishes.length >= MAX_DISHES;

    for (const [id, btnId] of [['breakfast', 'presetBreakfast'], ['dinner', 'presetDinner'], ['pasta', 'presetPasta']]) {
      el(btnId).classList.toggle('is-selected', state.activePreset === id);
    }

    list.replaceChildren();
    state.dishes.forEach((dish, idx) => {
      const li = document.createElement('li');
      li.className = 'dish-card';
      li.style.setProperty('--dish-color', PALETTE[dish.colorIndex % PALETTE.length]);

      const swatch = document.createElement('div');
      swatch.className = 'dish-swatch';

      const fields = document.createElement('div');
      fields.className = 'dish-fields';

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'dish-name';
      nameInput.maxLength = 40;
      nameInput.value = dish.name;
      nameInput.placeholder = fmt('dishPlaceholder');
      nameInput.setAttribute('aria-label', fmt('dishPlaceholder') + ' ' + (idx + 1));
      nameInput.addEventListener('input', () => {
        dish.name = nameInput.value.slice(0, 40);
        dish.presetKey = null;
        state.activePreset = null;
        persistState();
        updateLiveReadouts();
      });

      const meta = document.createElement('div');
      meta.className = 'dish-meta';
      meta.dataset.dishId = dish.id;
      const entry = offsetById.get(dish.id);
      if (state.mode === 'at' && entry) {
        meta.textContent = fmt('startAtClock', { time: formatClock(entry.startAtMs) });
      } else if (entry && entry.offsetMs > 500) {
        meta.textContent = fmt('startAtOffset', { time: formatShortOffset(entry.offsetMs) });
      } else {
        meta.textContent = fmt('startNowOffset');
      }

      fields.append(nameInput, meta);

      const side = document.createElement('div');
      side.className = 'dish-side';

      const stepper = document.createElement('div');
      stepper.className = 'stepper';

      const minusBtn = document.createElement('button');
      minusBtn.type = 'button';
      minusBtn.className = 'step-btn';
      minusBtn.textContent = '−';
      minusBtn.setAttribute('aria-label', fmt('decreaseMin'));
      minusBtn.addEventListener('click', () => {
        const step = dish.minutes <= 1 ? 0.5 : 1;
        dish.minutes = clampMinutes(Math.max(MIN_MINUTES, dish.minutes - step));
        minInput.value = String(dish.minutes);
        state.activePreset = null;
        persistState();
        updateLiveReadouts();
      });

      const minInput = document.createElement('input');
      minInput.type = 'number';
      minInput.className = 'dish-mins';
      minInput.min = String(MIN_MINUTES);
      minInput.max = String(MAX_MINUTES);
      minInput.step = '0.5';
      minInput.value = String(dish.minutes);
      minInput.setAttribute('aria-label', fmt('minutesUnit'));
      minInput.addEventListener('input', () => {
        const raw = Number(minInput.value);
        if (!Number.isFinite(raw) || raw < MIN_MINUTES || raw > MAX_MINUTES) return;
        dish.minutes = clampMinutes(raw);
        state.activePreset = null;
        persistState();
        updateLiveReadouts();
      });
      minInput.addEventListener('change', () => {
        dish.minutes = clampMinutes(minInput.value);
        minInput.value = String(dish.minutes);
        state.activePreset = null;
        persistState();
        updateLiveReadouts();
      });

      const unit = document.createElement('span');
      unit.className = 'dish-count';
      unit.textContent = fmt('minutesUnit');

      const plusBtn = document.createElement('button');
      plusBtn.type = 'button';
      plusBtn.className = 'step-btn';
      plusBtn.textContent = '+';
      plusBtn.setAttribute('aria-label', fmt('increaseMin'));
      plusBtn.addEventListener('click', () => {
        dish.minutes = clampMinutes(dish.minutes + 1);
        minInput.value = String(dish.minutes);
        state.activePreset = null;
        persistState();
        updateLiveReadouts();
      });

      stepper.append(minusBtn, minInput, unit, plusBtn);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'remove-btn';
      removeBtn.setAttribute('aria-label', fmt('removeDish'));
      removeBtn.innerHTML = '<svg class="btn-icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      removeBtn.addEventListener('click', () => {
        if (state.dishes.length <= 1) {
          showToast(fmt('keepOneDish'));
          return;
        }
        const removed = state.dishes.splice(idx, 1)[0];
        state.activePreset = null;
        persistState();
        renderAll();
        showToast(fmt('dishRemoved', { name: removed.name || fmt('defaultDish', { n: idx + 1 }) }), () => {
          state.dishes.splice(Math.min(idx, state.dishes.length), 0, removed);
          persistState();
          renderAll();
        });
      });

      side.append(stepper, removeBtn);
      li.append(swatch, fields, side);
      list.appendChild(li);
    });
  }

  function renderTimeline(schedule, now) {
    const section = el('timelineSection');
    const list = el('timelineList');
    if (section) section.hidden = state.status === 'idle';
    if (!list || state.status === 'idle') return;
    list.replaceChildren();

    for (const row of schedule.rows) {
      const li = document.createElement('li');
      li.className = 'tl-item';
      if (row.phase === 'cue') li.classList.add('is-cue');
      else if (row.phase === 'cooking') li.classList.add('is-cooking');
      else if (row.phase === 'done') li.classList.add('is-done');
      li.style.setProperty('--dish-color', row.color);

      const bar = document.createElement('div');
      bar.className = 'tl-bar';

      const body = document.createElement('div');
      body.className = 'tl-body';

      const top = document.createElement('div');
      top.className = 'tl-top';
      const nameSpan = document.createElement('span');
      nameSpan.className = 'tl-name';
      nameSpan.textContent = row.dish.name || fmt('defaultDish', { n: row.originalIndex + 1 });

      const timeSpan = document.createElement('span');
      timeSpan.className = 'tl-time';
      timeSpan.dir = 'ltr';
      if (state.status === 'idle' && state.mode === 'now') {
        timeSpan.textContent = row.offsetMs > 500
          ? fmt('startAtOffset', { time: formatShortOffset(row.offsetMs) })
          : fmt('startNowOffset');
      } else {
        timeSpan.textContent = fmt('startAtClock', { time: formatClock(row.startAtMs) });
      }
      top.append(nameSpan, timeSpan);

      const detail = document.createElement('div');
      detail.className = 'tl-detail';
      const durText = document.createElement('span');
      durText.textContent = `${row.dish.minutes} ${fmt('minutesUnit')}`;
      const remText = document.createElement('span');
      remText.dir = 'ltr';
      if (state.status === 'running' || state.status === 'paused') {
        if (row.phase === 'waiting') remText.textContent = '−' + formatDuration(row.startAtMs - now);
        else if (row.phase === 'done') remText.textContent = '00:00';
        else remText.textContent = formatDuration(row.endMs - now);
      } else {
        remText.textContent = formatClock(row.endMs);
      }
      detail.append(durText, remText);

      const prog = document.createElement('div');
      prog.className = 'tl-progress';
      const fill = document.createElement('div');
      fill.className = 'tl-progress-fill';
      fill.style.width = `${Math.round(row.progress * 100)}%`;
      prog.appendChild(fill);

      body.append(top, detail, prog);

      let right;
      if (row.phase === 'cue' && state.status === 'running') {
        right = document.createElement('button');
        right.type = 'button';
        right.className = 'tl-ack-btn';
        right.textContent = fmt('markStarted');
        right.addEventListener('click', () => acknowledgeDish(row.dish.id));
      } else {
        right = document.createElement('span');
        right.className = 'tl-status';
        const statusKey = row.phase === 'done'
          ? 'statusDone'
          : row.phase === 'cooking'
            ? 'statusCooking'
            : row.phase === 'cue'
              ? 'statusStartNow'
              : 'statusWaiting';
        right.textContent = fmt(statusKey);
      }

      li.append(bar, body, right);
      list.appendChild(li);
    }
  }

  // Stop button two-tap guard
  let stopConfirmUntil = 0;
  let stopConfirmTimer = null;

  function renderControls() {
    const modeNow = el('modeNow');
    const modeAt = el('modeAt');
    const targetRow = el('targetRow');
    const targetHint = el('targetHint');
    const startPauseBtn = el('startPauseBtn');
    const startPauseLabel = el('startPauseLabel');
    const resetBtn = el('resetBtn');

    const idle = state.status === 'idle';
    const modeSwitch = document.querySelector('.mode-switch');
    if (modeSwitch) modeSwitch.hidden = !idle;
    modeNow.classList.toggle('is-active', state.mode === 'now');
    modeAt.classList.toggle('is-active', state.mode === 'at');
    modeNow.setAttribute('aria-pressed', String(state.mode === 'now'));
    modeAt.setAttribute('aria-pressed', String(state.mode === 'at'));
    modeNow.disabled = !idle;
    modeAt.disabled = !idle;

    targetRow.hidden = !(idle && state.mode === 'at');
    if (!targetRow.hidden) {
      if (!state.targetTimeValue) {
        state.targetTimeValue = defaultTargetInputValue(computeMaxMs());
      }
      el('targetTime').value = state.targetTimeValue;
      const resolved = resolveTargetMs();
      if (resolved.tomorrow) {
        targetHint.textContent = fmt('targetTomorrow', { time: formatClock(resolved.endMs) });
      } else if (resolved.immediate) {
        targetHint.textContent = fmt('targetImmediate');
      } else {
        targetHint.textContent = fmt('targetToday', { time: formatClock(resolved.endMs), start: formatClock(resolved.startMs) });
      }
    }

    startPauseBtn.classList.toggle('is-running', state.status === 'running');
    const iconSvg = startPauseBtn.querySelector('.btn-icon');
    if (iconSvg) {
      iconSvg.innerHTML = state.status === 'running'
        ? '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>'
        : '<path d="M7 5l12 7-12 7V5z" fill="currentColor"/>';
    }
    if (state.status === 'idle') {
      startPauseLabel.textContent = state.mode === 'at' ? fmt('scheduleBtn') : fmt('finishTogetherBtn');
      resetBtn.hidden = true;
    } else if (state.status === 'running') {
      startPauseLabel.textContent = fmt('pauseBtn');
      resetBtn.hidden = false;
    } else if (state.status === 'paused') {
      startPauseLabel.textContent = fmt('resumeBtn');
      resetBtn.hidden = false;
    } else {
      startPauseLabel.textContent = fmt('restartBtn');
      resetBtn.hidden = false;
    }

    const confirming = state.status !== 'done' && Date.now() < stopConfirmUntil;
    resetBtn.classList.toggle('is-confirming', confirming);
    resetBtn.textContent = state.status === 'done'
      ? fmt('editMenuBtn')
      : confirming
        ? fmt('confirmStopBtn')
        : fmt('stopBtn');
  }

  function updateDishOffsetsOnly() {
    if (state.status !== 'idle') return;
    const schedule = computeSchedule(Date.now());
    const byId = new Map(schedule.rows.map(r => [r.dish.id, r]));
    for (const meta of document.querySelectorAll('.dish-meta[data-dish-id]')) {
      const entry = byId.get(meta.dataset.dishId);
      if (!entry) continue;
      if (state.mode === 'at') meta.textContent = fmt('startAtClock', { time: formatClock(entry.startAtMs) });
      else if (entry.offsetMs > 500) meta.textContent = fmt('startAtOffset', { time: formatShortOffset(entry.offsetMs) });
      else meta.textContent = fmt('startNowOffset');
    }
  }

  // Trigger cue sounds exactly once per dish when due, including after background return
  function evaluateCuesAndFinish(now) {
    if (state.status !== 'running' || !state.targetEndMs) return;
    const schedule = computeSchedule(now);
    if (now >= state.targetEndMs) {
      state.status = 'done';
      if (!state.doneAlerted) {
        state.doneAlerted = true;
        playChime('done');
      }
      stopTickLoop();
      releaseWakeLock();
      persistState();
      renderAll();
      return;
    }

    let newlyDue = 0;
    for (const row of schedule.rows) {
      if (row.phase === 'cue' && !state.alertedMap[row.dish.id]) {
        state.alertedMap[row.dish.id] = true;
        newlyDue++;
      }
    }
    if (newlyDue > 0) {
      playChime('cue');
      persistState();
    }
  }

  function updateLiveReadouts() {
    const now = Date.now();
    evaluateCuesAndFinish(now);
    const schedule = computeSchedule(now);
    renderDial(schedule, now);
    renderTimeline(schedule, now);
    updateDishOffsetsOnly();
    renderControls();
    if (state.status === 'running') {
      document.title = `${formatDuration(Math.max(0, schedule.endMs - now))} · ${fmt('appName')}`;
    } else {
      document.title = fmt('appName');
    }
  }

  function renderAll() {
    renderWakeBadge();
    renderDishEditor();
    updateLiveReadouts();
  }

  // Tick loop strictly resyncs from Date.now()
  let tickTimer = null;
  function startTickLoop() {
    if (tickTimer) return;
    tickTimer = setInterval(() => {
      if (state.status !== 'running') {
        stopTickLoop();
        return;
      }
      updateLiveReadouts();
    }, 250);
  }
  function stopTickLoop() {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
  }

  // Core actions
  function startRun() {
    ensureAudio(); // Unlock audio inside user gesture
    const now = Date.now();
    const resolved = resolveTargetMs(now);
    state.status = 'running';
    state.targetEndMs = resolved.endMs;
    state.totalMs = resolved.totalMs;
    state.runStartMs = now;
    state.pausedRemainingMs = null;
    state.ackMap = {};
    state.alertedMap = {};
    state.doneAlerted = false;
    stopConfirmUntil = 0;

    // Immediately auto-ack dishes starting right now? No — keep them highlighted so the cook knows to start them!
    persistState();
    requestWakeLock();
    startTickLoop();
    renderAll();
  }

  function pauseRun() {
    const now = Date.now();
    state.pausedRemainingMs = Math.max(1000, (state.targetEndMs || now) - now);
    state.status = 'paused';
    stopTickLoop();
    releaseWakeLock();
    persistState();
    renderAll();
  }

  function resumeRun() {
    ensureAudio();
    const now = Date.now();
    state.targetEndMs = now + (state.pausedRemainingMs || computeMaxMs());
    state.pausedRemainingMs = null;
    state.status = 'running';
    persistState();
    requestWakeLock();
    startTickLoop();
    renderAll();
  }

  function stopAndReset() {
    state.status = 'idle';
    state.targetEndMs = null;
    state.pausedRemainingMs = null;
    state.runStartMs = null;
    state.totalMs = null;
    state.ackMap = {};
    state.alertedMap = {};
    state.doneAlerted = false;
    stopConfirmUntil = 0;
    if (stopConfirmTimer) { clearTimeout(stopConfirmTimer); stopConfirmTimer = null; }
    stopTickLoop();
    releaseWakeLock();
    persistState();
    renderAll();
  }

  function acknowledgeDish(dishId) {
    state.ackMap[dishId] = Date.now();
    persistState();
    updateLiveReadouts();
  }

  function acknowledgeAllCues() {
    const now = Date.now();
    const schedule = computeSchedule(now);
    for (const row of schedule.rows) {
      if (row.phase === 'cue') state.ackMap[row.dish.id] = now;
    }
    persistState();
    updateLiveReadouts();
  }

  // Share menu via URL fragment (#menu=...) plus plain-text start-order summary — zero server upload
  function buildShareUrl() {
    const payload = state.dishes.map(d => [d.name, d.minutes]);
    const encoded = encodeURIComponent(JSON.stringify(payload));
    const base = location.protocol === 'file:'
      ? 'https://peterkuo.github.io/finish-together/'
      : location.origin + location.pathname;
    return `${base}?lang=${encodeURIComponent(currentLang())}#menu=${encoded}`;
  }

  function buildShareSummary() {
    const schedule = computeSchedule(Date.now());
    const useClock = state.mode === 'at' || state.status === 'running' || state.status === 'paused';
    const steps = schedule.rows.map(row => {
      const name = row.dish.name || fmt('defaultDish', { n: row.originalIndex + 1 });
      const marker = useClock
        ? formatClock(row.startAtMs)
        : row.offsetMs > 500
          ? '+' + formatShortOffset(row.offsetMs)
          : '0:00';
      return `${marker} ${name}`;
    });
    const finishLabel = useClock
      ? fmt('serveAtSub', { time: formatClock(schedule.endMs) })
      : `${formatDuration(schedule.maxMs)} · ${fmt('allDone')}`;
    return `${steps.join(' → ')} → ${finishLabel}`;
  }

  async function shareMenu() {
    const url = buildShareUrl();
    const summary = buildShareSummary();
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: fmt('appName'), text: summary, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${summary}\n${url}`);
      showToast(fmt('shareCopied'));
    } catch {
      showToast(fmt('shareFailed', { url }), null, 5500);
    }
  }

  let pendingIncomingMenu = null;
  function parseIncomingMenuFromHash() {
    if (!location.hash.includes('menu=')) return;
    const rawHash = location.hash.slice(1);
    const params = new URLSearchParams(rawHash);
    const encoded = params.get('menu');
    if (!encoded) return;
    try {
      const parsed = JSON.parse(decodeURIComponent(encoded));
      if (!Array.isArray(parsed)) return;
      const items = [];
      for (let i = 0; i < Math.min(parsed.length, MAX_DISHES); i++) {
        const pair = parsed[i];
        if (!Array.isArray(pair) || pair.length < 2) continue;
        const mins = Number(pair[1]);
        if (!Number.isFinite(mins) || mins < MIN_MINUTES || mins > MAX_MINUTES) continue;
        const name = typeof pair[0] === 'string' && pair[0].trim()
          ? pair[0].trim().slice(0, 40)
          : fmt('defaultDish', { n: items.length + 1 });
        items.push({ name, minutes: clampMinutes(mins) });
      }
      if (items.length > 0) {
        pendingIncomingMenu = items;
        el('incomingMenuText').textContent = fmt('incomingMenu', { n: items.length });
        el('incomingMenuBar').hidden = false;
      }
    } catch {}
  }

  function clearMenuHash() {
    if (location.protocol === 'file:') return;
    try {
      const url = new URL(location.href);
      url.hash = '';
      history.replaceState(null, '', url);
    } catch {}
  }

  // Translation
  const languageSelect = el('language');
  const releaseLabel = el('releaseLabel');
  if (releaseLabel && typeof RELEASE === 'string') {
    releaseLabel.textContent = `${RELEASE} · Beta`;
  }
  languageSelect.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) {
    languageSelect.add(new Option(text.name, code));
  }

  function translate() {
    const code = currentLang();
    const t = dict();
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    languageSelect.options[0].textContent = t.auto;
    languageSelect.value = choice || 'auto';
    el('language').setAttribute('aria-label', t.language);
    el('help').setAttribute('aria-label', t.help);
    el('close').setAttribute('aria-label', t.close);
    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (t[key]) node.textContent = t[key];
    }
    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : '';
      const params = new URLSearchParams({ app: APP_SLUG, v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
    // Keep untouched preset dish names translated
    if (state.status === 'idle') {
      for (const dish of state.dishes) {
        if (dish.presetKey && t[dish.presetKey]) dish.name = t[dish.presetKey];
      }
    }
    if (pendingIncomingMenu) {
      el('incomingMenuText').textContent = fmt('incomingMenu', { n: pendingIncomingMenu.length });
    }
    renderAll();
  }

  // Wire controls
  languageSelect.addEventListener('change', () => {
    choice = matchLanguage(languageSelect.value);
    try {
      if (choice) localStorage.setItem(LANG_KEY, choice);
      else localStorage.removeItem(LANG_KEY);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  });

  window.addEventListener('languagechange', () => { if (!choice) translate(); });

  const helpDialog = el('helpDialog');
  el('help').addEventListener('click', () => helpDialog.showModal());
  el('crashReload').addEventListener('click', () => {
    try {
      localStorage.removeItem(STATE_KEY);
      localStorage.removeItem(PREFS_KEY);
    } catch {}
    state.status = 'idle';
    state.mode = 'now';
    state.activePreset = 'breakfast';
    state.targetTimeValue = '';
    state.targetEndMs = null;
    state.totalMs = null;
    state.pausedRemainingMs = null;
    state.runStartMs = null;
    state.dishes = presetDishes('breakfast');
    state.ackMap = {};
    state.alertedMap = {};
    state.doneAlerted = false;
    stopTickLoop();
    releaseWakeLock();
    el('crashBanner').hidden = true;
    renderAll();
  });

  // Keyboard shortcut: ? opens help, Escape closes help dialog
  document.addEventListener('keydown', event => {
    const tag = document.activeElement?.tagName;
    if (event.key === '?' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !helpDialog.open) {
      helpDialog.showModal();
    }
  });

  el('modeNow').addEventListener('click', () => {
    state.mode = 'now';
    persistState();
    renderAll();
  });

  el('modeAt').addEventListener('click', () => {
    state.mode = 'at';
    if (!state.targetTimeValue) state.targetTimeValue = defaultTargetInputValue(computeMaxMs());
    persistState();
    renderAll();
  });

  el('targetTime').addEventListener('change', () => {
    state.targetTimeValue = el('targetTime').value || '';
    persistState();
    renderAll();
  });

  el('targetEarliest').addEventListener('click', () => {
    state.targetTimeValue = defaultTargetInputValue(computeMaxMs());
    el('targetTime').value = state.targetTimeValue;
    persistState();
    renderAll();
  });

  el('startPauseBtn').addEventListener('click', () => {
    if (state.status === 'idle' || state.status === 'done') startRun();
    else if (state.status === 'running') pauseRun();
    else if (state.status === 'paused') resumeRun();
  });

  el('resetBtn').addEventListener('click', () => {
    const now = Date.now();
    if (state.status === 'done' || now < stopConfirmUntil) {
      stopAndReset();
      return;
    }
    stopConfirmUntil = now + 3000;
    if (stopConfirmTimer) clearTimeout(stopConfirmTimer);
    stopConfirmTimer = setTimeout(() => {
      stopConfirmUntil = 0;
      renderControls();
    }, 3000);
    renderControls();
  });

  el('cueAck').addEventListener('click', acknowledgeAllCues);
  el('testSoundBtn').addEventListener('click', () => {
    ensureAudio();
    playChime('cue', true);
  });
  el('shareMenuBtn').addEventListener('click', shareMenu);

  function applyPreset(presetId, labelKey) {
    const prevDishes = state.dishes.map(d => ({ ...d }));
    const prevPreset = state.activePreset;
    state.dishes = presetDishes(presetId);
    state.activePreset = presetId;
    persistState();
    renderAll();
    showToast(fmt('presetLoaded', { name: fmt(labelKey) }), () => {
      state.dishes = prevDishes;
      state.activePreset = prevPreset;
      persistState();
      renderAll();
    });
  }

  el('presetBreakfast').addEventListener('click', () => applyPreset('breakfast', 'presetBreakfast'));
  el('presetDinner').addEventListener('click', () => applyPreset('dinner', 'presetDinner'));
  el('presetPasta').addEventListener('click', () => applyPreset('pasta', 'presetPasta'));

  el('addDishBtn').addEventListener('click', () => {
    if (state.dishes.length >= MAX_DISHES) {
      showToast(fmt('menuLimit', { n: MAX_DISHES }));
      return;
    }
    const idx = state.dishes.length;
    state.dishes.push(makeDish(fmt('defaultDish', { n: idx + 1 }), 6, idx));
    state.activePreset = null;
    persistState();
    renderAll();
  });

  el('applyIncomingBtn').addEventListener('click', () => {
    if (!pendingIncomingMenu) return;
    if (state.status === 'running' || state.status === 'paused') stopAndReset();
    state.dishes = pendingIncomingMenu.map((item, i) => makeDish(item.name, item.minutes, i));
    state.activePreset = null;
    pendingIncomingMenu = null;
    el('incomingMenuBar').hidden = true;
    clearMenuHash();
    persistState();
    renderAll();
    showToast(fmt('sharedLoaded'));
  });

  el('dismissIncomingBtn').addEventListener('click', () => {
    pendingIncomingMenu = null;
    el('incomingMenuBar').hidden = true;
    clearMenuHash();
  });

  el('toastUndo').addEventListener('click', () => {
    if (typeof undoAction === 'function') {
      const fn = undoAction;
      hideToast();
      fn();
    }
  });

  // Preferences controls inside Help
  el('prefSound').checked = prefs.sound;
  el('prefTone').value = prefs.tone;
  el('prefVibrate').checked = prefs.vibrate;

  el('prefSound').addEventListener('change', () => {
    prefs.sound = el('prefSound').checked;
    savePrefs();
  });
  el('prefTone').addEventListener('change', () => {
    prefs.tone = el('prefTone').value;
    savePrefs();
    ensureAudio();
    playChime('cue', true);
  });
  el('prefVibrate').addEventListener('change', () => {
    prefs.vibrate = el('prefVibrate').checked;
    savePrefs();
  });

  // Background / wake / clock resync lifecycle
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (state.status === 'running') {
        requestWakeLock();
        updateLiveReadouts();
      }
    }
  });
  window.addEventListener('pageshow', () => {
    if (state.status === 'running') {
      requestWakeLock();
      updateLiveReadouts();
    }
  });
  window.addEventListener('focus', () => {
    if (state.status === 'running') updateLiveReadouts();
  });
  window.addEventListener('pagehide', () => {
    stopTickLoop();
    releaseWakeLock();
    closeAudio();
  });

  // Initialize
  buildDialTicks();
  parseIncomingMenuFromHash();
  translate();
  if (state.status === 'running') {
    startTickLoop();
    requestWakeLock();
  }
})();
