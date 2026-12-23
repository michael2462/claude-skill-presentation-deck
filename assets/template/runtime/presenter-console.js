/**
 * presenter-console.js — the presenter window's logic.
 *
 * Connects to the deck over the presentation's BroadcastChannel and provides:
 *   • current / total / label / section / presentation title
 *   • connection state (waiting -> live -> stale) with automatic re-ping
 *   • prev / next / reset / jump-to-slide, plus keyboard shortcuts
 *   • a presentation timer (elapsed or remaining) that survives slide changes
 *   • editable speaker notes with per-note localStorage overrides, revert,
 *     clear-all, copy-all and export
 *   • a live deck mirror (iframe of the deck in ?mirror=1 follower mode)
 *   • a draggable, persisted splitter between notes and mirror
 *
 * All identifiers (channel, storage keys, deck filename) come from
 * presentation.config.js — nothing here is project-specific.
 */
(() => {
  const CFG = window.PRESENTATION_CONFIG || {};
  const CHANNEL = CFG.channel || 'deck';
  const NS = CFG.storagePrefix || 'deck:';
  const FILES = CFG.files || {};
  const DECK_FILE = FILES.deck || 'index.html';
  const FEATURES = CFG.features || {};
  const TIMER_CFG = CFG.timer || {};
  const TARGET_MIN = Number(TIMER_CFG.durationMinutes) || 0;

  const K_NOTE = NS + 'note:';
  const K_MIRROR = NS + 'presenter-mirror';
  const K_SPLIT = NS + 'presenter-split';
  const K_TIMER_MODE = NS + 'presenter-timer-mode';

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
    keys(prefix) {
      const out = [];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(prefix)) out.push(k);
        }
      } catch (e) {}
      return out;
    },
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    body: document.body,
    cur: $('cur'), total: $('total'), label: $('label'), meta: $('meta'),
    status: $('status'), note: $('note'), revert: $('revertBtn'),
    nextLabel: $('nextLabel'), nextNote: $('nextNote'),
    timer: $('timer'), timerReset: $('timerReset'), timerMode: $('timerMode'),
    prev: $('prevBtn'), next: $('nextBtn'), reset: $('resetBtn'), jump: $('jumpInput'),
    copy: $('copyBtn'), export: $('exportBtn'), clear: $('clearBtn'),
    mirrorToggle: $('mirrorToggle'), mirrorFrame: $('mirrorFrame'),
    splitter: $('splitter'), toast: $('toast'),
  };

  if (CFG.title) {
    document.title = CFG.title + ' · Presenter';
  }

  let channel = null;
  try { channel = new BroadcastChannel(CHANNEL); } catch (e) {
    el.status.textContent = 'Unsupported';
    return;
  }

  // ── State ───────────────────────────────────────────────────────────
  const state = {
    index: 0, total: 0, label: '', section: '', title: CFG.title || '',
    note: '', noteId: '', nextLabel: '', nextNote: '',
  };
  let everConnected = false;
  let staleTimer = null;

  function markConnected() {
    everConnected = true;
    el.body.classList.remove('disconnected');
    el.status.textContent = 'Live';
    el.status.classList.add('connected');
    el.status.classList.remove('stale');
    clearTimeout(staleTimer);
    // The deck heartbeats every 2.5s; 12s of silence means the deck window
    // is gone or asleep. Notes stay on screen either way — a speaker mid-talk
    // must never lose their notes because a heartbeat was missed.
    staleTimer = setTimeout(() => {
      el.status.textContent = 'Stale';
      el.status.classList.remove('connected');
      el.status.classList.add('stale');
      ping();
    }, 12000);
  }

  const send = (action, target) => { try { channel.postMessage({ type: 'cmd', action, target }); } catch (e) {} };
  const ping = () => { try { channel.postMessage({ type: 'hello' }); } catch (e) {} };

  // ── Note overrides ──────────────────────────────────────────────────
  // Keyed by the deck-supplied noteId (a fingerprint of the note text), so
  // an edit stays attached to its note across slide reordering.
  const overrideKey = (id) => K_NOTE + id;
  const storedOverride = (id) => (id ? store.get(overrideKey(id)) : null);
  const setOverride = (id, v) => { if (id) store.set(overrideKey(id), v); };
  const clearOverride = (id) => { if (id) store.del(overrideKey(id)); };
  const isEdited = (id, original) => {
    const ov = storedOverride(id);
    return ov !== null && ov !== original;
  };

  function sizeNote() {
    el.note.classList.remove('small', 'tiny');
    const len = (el.note.textContent || '').length;
    if (len > 620) el.note.classList.add('tiny');
    else if (len > 380) el.note.classList.add('small');
  }

  function render() {
    el.cur.textContent = String(state.index + 1).padStart(2, '0');
    el.total.textContent = String(state.total).padStart(2, '0');
    el.label.textContent = state.label || '—';
    el.meta.textContent = [state.section, state.title].filter(Boolean).join(' · ');
    el.nextLabel.textContent = state.nextLabel || 'End of deck';
    el.nextNote.textContent = state.nextNote || '';
    if (!el.jump.matches(':focus')) el.jump.value = String(state.index + 1);
    el.jump.max = String(state.total || 1);

    const ov = storedOverride(state.noteId);
    const shown = ov !== null ? ov : state.note;
    // Never overwrite text the speaker is typing right now.
    if (document.activeElement !== el.note) {
      if (shown && shown.trim()) {
        el.note.textContent = shown;
        el.note.classList.remove('placeholder');
      } else {
        el.note.textContent = '— no speaker note for this slide —';
        el.note.classList.add('placeholder');
      }
      sizeNote();
    }
    el.body.dataset.edited = isEdited(state.noteId, state.note) ? 'true' : 'false';
  }

  // ── Channel ─────────────────────────────────────────────────────────
  let notesCache = null;
  channel.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || !d.type) return;
    if (d.type === 'state') {
      markConnected();
      const changed = d.index !== state.index;
      Object.assign(state, {
        index: d.index | 0,
        total: d.total | 0,
        label: d.label || '',
        section: d.section || '',
        title: d.title || CFG.title || '',
        note: d.note || '',
        noteId: d.noteId || '',
        nextLabel: d.nextLabel || '',
        nextNote: d.nextNote || '',
      });
      render();
      if (changed) {
        const scroller = el.note.parentElement;
        if (scroller) scroller.scrollTop = 0;
      }
    } else if (d.type === 'heartbeat') {
      markConnected();
    } else if (d.type === 'notes') {
      notesCache = d.notes || [];
      pendingNotes.forEach((fn) => fn(notesCache));
      pendingNotes.length = 0;
    }
  });

  const pendingNotes = [];
  function requestNotes() {
    return new Promise((resolve, reject) => {
      pendingNotes.push(resolve);
      send('requestNotes');
      setTimeout(() => {
        const i = pendingNotes.indexOf(resolve);
        if (i >= 0) { pendingNotes.splice(i, 1); reject(new Error('timeout')); }
      }, 2500);
    });
  }

  ping();
  const pingTimer = setInterval(() => {
    if (everConnected) { clearInterval(pingTimer); return; }
    ping();
  }, 1200);

  // ── Note editing ────────────────────────────────────────────────────
  let saveTimer = null;
  el.note.addEventListener('input', () => {
    el.note.classList.remove('placeholder');
    sizeNote();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const text = el.note.innerText;
      if (text === state.note) clearOverride(state.noteId);
      else setOverride(state.noteId, text);
      el.body.dataset.edited = isEdited(state.noteId, state.note) ? 'true' : 'false';
    }, 250);
  });
  // Plain text only — pasted formatting has no place in speaker notes.
  el.note.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData('text');
    document.execCommand('insertText', false, text);
  });

  el.revert.addEventListener('click', () => {
    clearOverride(state.noteId);
    el.note.textContent = state.note || '';
    if (!state.note) el.note.classList.add('placeholder');
    sizeNote();
    el.body.dataset.edited = 'false';
    toast('Reverted to the note in the deck.');
  });

  el.clear.addEventListener('click', () => {
    const keys = store.keys(K_NOTE);
    if (!keys.length) { toast('No note edits to clear.'); return; }
    if (!confirm('Clear all ' + keys.length + ' note edit(s)? Notes revert to the text in the deck.')) return;
    keys.forEach(store.del);
    render();
    toast('Cleared ' + keys.length + ' note edit' + (keys.length === 1 ? '' : 's') + '.');
  });

  // ── Copy / export ───────────────────────────────────────────────────
  function mergedNotes(notes) {
    return notes.map((n) => {
      const ov = storedOverride(n.id);
      return { ...n, text: ov !== null ? ov : n.text, edited: ov !== null && ov !== n.text };
    });
  }

  function notesAsMarkdown(merged) {
    const lines = ['# ' + (state.title || CFG.title || 'Speaker notes'), ''];
    merged.forEach((n) => {
      lines.push('## ' + String(n.index + 1).padStart(2, '0') + ' · ' + (n.label || 'Slide'));
      lines.push('');
      lines.push(n.text || '_(no note)_');
      lines.push('');
    });
    return lines.join('\n');
  }

  async function withNotes(fn) {
    try {
      const notes = await requestNotes();
      fn(mergedNotes(notes));
    } catch (e) {
      toast('Could not reach the deck — is it still open?');
    }
  }

  el.copy.addEventListener('click', () => withNotes(async (merged) => {
    const text = notesAsMarkdown(merged);
    try {
      await navigator.clipboard.writeText(text);
      const n = merged.filter((m) => m.edited).length;
      toast('Copied ' + merged.length + ' notes (' + n + ' edited).');
    } catch (e) {
      const w = window.open('', '_blank');
      if (w) {
        w.document.body.style.cssText = 'background:#0E0E11;color:#F5F5F7;font:14px/1.5 ui-monospace,monospace;padding:24px;white-space:pre-wrap;';
        w.document.body.textContent = text;
      } else {
        console.log(text);
        toast('Copy blocked — notes written to the console.');
      }
    }
  }));

  el.export.addEventListener('click', () => withNotes((merged) => {
    const blob = new Blob([notesAsMarkdown(merged)], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (CFG.slug || 'presentation') + '-notes.md';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Exported ' + merged.length + ' notes.');
  }));

  // ── Navigation ──────────────────────────────────────────────────────
  el.prev.addEventListener('click', () => send('prev'));
  el.next.addEventListener('click', () => send('next'));
  el.reset.addEventListener('click', () => send('reset'));
  el.jump.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const n = parseInt(el.jump.value, 10);
    if (Number.isFinite(n)) send('goTo', Math.max(0, n - 1));
    el.jump.blur();
  });

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey) return;
    const t = document.activeElement;
    if (t === el.note || (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { send('next'); e.preventDefault(); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { send('prev'); e.preventDefault(); }
    else if (e.key === 'r' || e.key === 'R') { send('reset'); e.preventDefault(); }
    else if (e.key === 'Home') { send('goTo', 0); e.preventDefault(); }
    else if (e.key === 'End') { send('goTo', -1); e.preventDefault(); }
    else if (e.key === 't' || e.key === 'T') { toggleTimer(); e.preventDefault(); }
    else if (e.key === 'm' || e.key === 'M') { applyMirror(!mirrorOn); e.preventDefault(); }
    else if (/^[0-9]$/.test(e.key)) { send('goTo', e.key === '0' ? 9 : parseInt(e.key, 10) - 1); e.preventDefault(); }
    else if (e.key === '[') { applySplit(readSplit() + 4, true); e.preventDefault(); }
    else if (e.key === ']') { applySplit(readSplit() - 4, true); e.preventDefault(); }
  });

  // ── Timer ───────────────────────────────────────────────────────────
  // Independent of navigation: it counts the talk, not the slide.
  let running = false;
  let startedAt = 0;
  let accumulated = 0;
  let countdown = store.get(K_TIMER_MODE) === 'remaining' && TARGET_MIN > 0;

  const fmt = (ms) => {
    const neg = ms < 0;
    const total = Math.floor(Math.abs(ms) / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return (neg ? '-' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  };
  const elapsed = () => accumulated + (running ? performance.now() - startedAt : 0);

  function paintTimer() {
    const ms = elapsed();
    if (countdown) {
      const left = TARGET_MIN * 60000 - ms;
      el.timer.textContent = fmt(left);
      el.timer.classList.toggle('overrun', left < 0);
    } else {
      el.timer.textContent = fmt(ms);
      el.timer.classList.remove('overrun');
    }
    el.timer.classList.toggle('running', running);
  }
  setInterval(paintTimer, 250);

  function toggleTimer() {
    if (running) { accumulated += performance.now() - startedAt; running = false; }
    else { startedAt = performance.now(); running = true; }
    paintTimer();
  }
  el.timer.addEventListener('click', toggleTimer);
  el.timerReset.addEventListener('click', () => {
    running = false; accumulated = 0; startedAt = 0;
    paintTimer();
    toast('Timer reset.');
  });
  el.timerMode.addEventListener('click', () => {
    if (!TARGET_MIN) { toast('Set timer.durationMinutes in presentation.config.js to use countdown.'); return; }
    countdown = !countdown;
    store.set(K_TIMER_MODE, countdown ? 'remaining' : 'elapsed');
    el.timerMode.textContent = countdown ? 'Remaining' : 'Elapsed';
    paintTimer();
  });
  el.timerMode.textContent = countdown ? 'Remaining' : 'Elapsed';
  paintTimer();

  // ── Mirror ──────────────────────────────────────────────────────────
  let mirrorOn = FEATURES.presenterMirror !== false;
  const mirrorSrc = () => DECK_FILE + (DECK_FILE.indexOf('?') >= 0 ? '&' : '?') + 'mirror=1';

  function applyMirror(on) {
    mirrorOn = !!on;
    el.body.classList.toggle('no-mirror', !mirrorOn);
    el.mirrorToggle.classList.toggle('active', mirrorOn);
    el.mirrorToggle.setAttribute('aria-pressed', String(mirrorOn));
    if (mirrorOn) {
      if (!el.mirrorFrame.src || el.mirrorFrame.src === 'about:blank') el.mirrorFrame.src = mirrorSrc();
    } else {
      // Detach when hidden so a second deck instance isn't rendering for
      // nothing behind the scenes.
      el.mirrorFrame.src = 'about:blank';
    }
    store.set(K_MIRROR, mirrorOn ? '1' : '0');
  }
  el.mirrorToggle.addEventListener('click', () => applyMirror(!mirrorOn));
  if (FEATURES.presenterMirror === false) {
    applyMirror(false);
    el.mirrorToggle.disabled = true;
  } else {
    applyMirror(store.get(K_MIRROR) !== '0');
  }
  el.mirrorFrame.addEventListener('error', () => el.body.classList.add('mirror-failed'));

  // ── Splitter ────────────────────────────────────────────────────────
  const SPLIT_DEFAULT = 56;
  const SPLIT_MIN = 28;
  const SPLIT_MAX = 80;
  const isRTL = document.documentElement.dir === 'rtl';

  function applySplit(pct, persist) {
    const v = Math.max(SPLIT_MIN, Math.min(SPLIT_MAX, pct));
    document.documentElement.style.setProperty('--p-notes-pct', v + '%');
    el.splitter.setAttribute('aria-valuenow', String(Math.round(v)));
    if (persist) store.set(K_SPLIT, String(v));
    return v;
  }
  function readSplit() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--p-notes-pct').trim();
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : SPLIT_DEFAULT;
  }
  const savedSplit = store.get(K_SPLIT);
  applySplit(savedSplit ? parseFloat(savedSplit) : SPLIT_DEFAULT, false);

  let dragId = null;
  el.splitter.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragId = e.pointerId;
    el.splitter.setPointerCapture(e.pointerId);
    el.splitter.classList.add('dragging');
    document.body.classList.add('dragging-split');
  });
  el.splitter.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragId) return;
    const main = document.querySelector('main');
    const rect = main.getBoundingClientRect();
    // In RTL the notes pane sits on the visual right, so measure from there.
    const px = isRTL ? (rect.right - e.clientX) : (e.clientX - rect.left);
    applySplit((px / rect.width) * 100, false);
  });
  function endDrag() {
    if (dragId === null) return;
    try { el.splitter.releasePointerCapture(dragId); } catch (e) {}
    dragId = null;
    el.splitter.classList.remove('dragging');
    document.body.classList.remove('dragging-split');
    store.set(K_SPLIT, String(readSplit()));
  }
  el.splitter.addEventListener('pointerup', endDrag);
  el.splitter.addEventListener('pointercancel', endDrag);
  el.splitter.addEventListener('dblclick', () => { applySplit(SPLIT_DEFAULT, true); toast('Split reset.'); });
  el.splitter.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { applySplit(readSplit() + (isRTL ? -4 : 4), true); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { applySplit(readSplit() + (isRTL ? 4 : -4), true); e.preventDefault(); }
    else if (e.key === 'Home' || e.key === 'Enter') { applySplit(SPLIT_DEFAULT, true); e.preventDefault(); }
  });

  // ── Toast ───────────────────────────────────────────────────────────
  let toastTimer = null;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 1900);
  }

  window.addEventListener('beforeunload', () => { try { channel.close(); } catch (e) {} });

  // Exposed for the validation harness.
  window.presenterConsole = {
    getState: () => ({ ...state, connected: everConnected, mirrorOn, split: readSplit(), timer: elapsed(), running }),
    send, applySplit, applyMirror, toggleTimer,
  };
})();
