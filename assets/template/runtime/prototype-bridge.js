/**
 * prototype-bridge.js — optional live-prototype integration.
 *
 * Lets selected slides host (and drive) an interactive prototype running in
 * an iframe, while the deck stays the source of truth for where you are in
 * the story. Enable with features.prototype: true in presentation.config.js.
 * With the flag off, this file returns immediately: no iframe is created, no
 * listeners are attached, and slides render their static fallback image.
 *
 * ── Markup contract ──────────────────────────────────────────────────
 *   <section data-id="flow-1" data-screen="step-one">
 *     <div class="prototype-frame" data-prototype-frame>
 *       <img class="prototype-fallback" src="assets/step-one.png" alt="…">
 *     </div>
 *   </section>
 *
 *   data-screen may sit on the slide or on the frame element. Slides in DOM
 *   order define the prototype's step order. config.prototype.screens can
 *   map slide ids to screen ids instead, when you don't want the attribute
 *   in the markup.
 *
 * ── Message protocol (postMessage) ───────────────────────────────────
 *   deck → prototype
 *     { type: 'deck:navigate',      screen: 'step-two', direction: 'next'|'jump' }
 *     { type: 'deck:reset' }
 *     { type: 'deck:request-state' }
 *   prototype → deck
 *     { type: 'prototype:ready',    screen: 'step-one' }
 *     { type: 'prototype:state',    screen: 'step-two' }        // passive report
 *     { type: 'prototype:user-navigation', screen: 'step-two' } // trusted click
 *     { type: 'prototype:error',    screen: 'step-two', reason: 'unsupported' }
 *
 * Only `prototype:user-navigation` may move the deck. Everything else the
 * prototype says is observational — that one rule is what stops the two
 * sides from pushing each other in a loop.
 *
 * Full contract: references/interactive-prototype-contract.md
 */
(() => {
  const CFG = window.PRESENTATION_CONFIG || {};
  const FEATURES = CFG.features || {};
  const P = CFG.prototype || {};
  const MIRROR = new URLSearchParams(location.search).get('mirror') === '1';

  const deck = document.querySelector('deck-stage');
  if (!deck) return;

  const anchors = () => Array.from(document.querySelectorAll('[data-prototype-frame]'));

  // Prototype disabled, or we are the presenter's mirror copy (running a
  // second live prototype instance would double the work for no benefit):
  // leave every frame showing its static fallback and stop here.
  if (FEATURES.prototype !== true || MIRROR) {
    anchors().forEach((a) => a.classList.add('is-static'));
    return;
  }

  const PATH = P.path || 'prototype/index.html';
  const SCREEN_PARAM = P.screenParam || 'screen';
  const ALLOW_ADVANCE = P.advance !== false;
  const RELOAD_ON_BACKWARD = P.reloadOnBackward !== false;
  const READY_TIMEOUT = Number(P.readyTimeoutMs) || 6000;
  const SYNC_DEBOUNCE = Number(P.syncDebounceMs) || 180;

  const EXPECTED_ORIGIN = (!P.origin || P.origin === 'same-origin') ? window.location.origin : P.origin;

  // ── Slide ↔ screen map, derived from the DOM (survives reordering) ───
  let SCREEN_BY_INDEX = Object.create(null);
  let INDEX_BY_SCREEN = Object.create(null);
  let SCREEN_ORDER = [];

  function buildMap() {
    SCREEN_BY_INDEX = Object.create(null);
    INDEX_BY_SCREEN = Object.create(null);
    SCREEN_ORDER = [];
    Array.from(deck.children).forEach((slide, i) => {
      let screen = slide.getAttribute('data-screen');
      if (!screen) {
        const inner = slide.querySelector('[data-screen]');
        if (inner) screen = inner.getAttribute('data-screen');
      }
      if (!screen && P.screens) screen = P.screens[slide.getAttribute('data-id')];
      if (!screen) return;
      SCREEN_BY_INDEX[i] = screen;
      if (!(screen in INDEX_BY_SCREEN)) INDEX_BY_SCREEN[screen] = i;
      SCREEN_ORDER.push(screen);
    });
  }
  buildMap();
  deck.addEventListener('deckchange', buildMap);

  if (!SCREEN_ORDER.length) {
    anchors().forEach((a) => a.classList.add('is-static'));
    return;
  }

  // ── Shared iframe overlay ────────────────────────────────────────────
  // One iframe for the whole deck, positioned over the active slide's frame.
  // Reusing it (instead of one iframe per slide) is what preserves prototype
  // state as you move between slides and avoids N app boots on load.
  const overlay = document.createElement('div');
  overlay.className = 'prototype-overlay';
  overlay.hidden = true;
  const frame = document.createElement('iframe');
  frame.className = 'prototype-iframe';
  frame.title = P.title || 'Interactive prototype';
  frame.setAttribute('allow', 'clipboard-write');
  overlay.appendChild(frame);
  document.body.appendChild(overlay);

  // Deck-side truth: the screen we most recently ASKED the prototype for.
  // Written by loadFrame(), goToScreen()'s advance path, and confirmed
  // user navigation — nothing else.
  const state = { requested: null, ready: false, degraded: false };
  let readyTimer = null;

  const srcFor = (screen) => {
    const sep = PATH.indexOf('?') >= 0 ? '&' : '?';
    return PATH + sep + encodeURIComponent(SCREEN_PARAM) + '=' + encodeURIComponent(screen);
  };

  function markDegraded(reason) {
    if (state.degraded) return;
    state.degraded = true;
    overlay.classList.add('is-degraded');
    console.warn('[prototype-bridge] falling back to static previews:', reason);
    anchors().forEach((a) => a.classList.add('is-static'));
    overlay.hidden = true;
  }

  function loadFrame(screen) {
    state.requested = screen;
    state.ready = false;
    overlay.classList.add('is-loading');
    frame.src = srcFor(screen);
    clearTimeout(readyTimer);
    readyTimer = setTimeout(() => {
      // No handshake: the prototype may not implement the contract. The deck
      // keeps working; the slide falls back to its static image.
      if (!state.ready) markDegraded('no prototype:ready within ' + READY_TIMEOUT + 'ms');
    }, READY_TIMEOUT);
  }

  frame.addEventListener('load', () => overlay.classList.remove('is-loading'));

  function send(msg) {
    try { frame.contentWindow.postMessage(msg, EXPECTED_ORIGIN === window.location.origin ? '*' : EXPECTED_ORIGIN); }
    catch (e) { console.warn('[prototype-bridge] postMessage failed:', e); }
  }

  /** Drive the prototype to a screen. Idempotent; never reads what the
   *  prototype claims its state is. */
  function goToScreen(screen) {
    if (!screen || state.degraded) return;
    if (state.requested === screen) return;
    const target = SCREEN_ORDER.indexOf(screen);
    if (target < 0) return;                       // unknown screen: do nothing
    if (state.requested === null) { loadFrame(screen); return; }
    const current = SCREEN_ORDER.indexOf(state.requested);
    if (ALLOW_ADVANCE && target === current + 1) {
      state.requested = screen;                   // optimistic single step
      send({ type: 'deck:navigate', screen, direction: 'next' });
      return;
    }
    if (target < current && !RELOAD_ON_BACKWARD) {
      state.requested = screen;
      send({ type: 'deck:navigate', screen, direction: 'jump' });
      return;
    }
    loadFrame(screen);                            // jump or backward: reload
  }

  function positionOverlay() {
    const slide = deck.getCurrentSlide();
    const anchor = slide && slide.querySelector('[data-prototype-frame]');
    if (!anchor || state.degraded) { overlay.hidden = true; return; }
    const rect = anchor.getBoundingClientRect();
    if (!rect.width || !rect.height) { overlay.hidden = true; return; }
    overlay.hidden = false;
    overlay.style.left = rect.left + 'px';
    overlay.style.top = rect.top + 'px';
    overlay.style.width = rect.width + 'px';
    overlay.style.height = rect.height + 'px';
    const radius = parseFloat(getComputedStyle(anchor).borderRadius) || 0;
    overlay.style.borderRadius = radius + 'px';
    anchor.classList.add('is-live');
  }

  let syncTimer = 0;
  function syncFromSlide(index) {
    positionOverlay();
    const screen = SCREEN_BY_INDEX[index];
    if (!screen) return;                          // not a prototype slide
    clearTimeout(syncTimer);
    // Debounced so holding the arrow key doesn't reload the prototype once
    // per intermediate slide — only the slide you land on wins.
    syncTimer = setTimeout(() => goToScreen(screen), SYNC_DEBOUNCE);
  }

  deck.addEventListener('slidechange', (e) => syncFromSlide(e.detail.index));
  syncFromSlide(deck.index);

  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(positionOverlay);
  });
  requestAnimationFrame(positionOverlay);
  setTimeout(positionOverlay, 250);
  setTimeout(positionOverlay, 1000);

  // ── prototype → deck ─────────────────────────────────────────────────
  window.addEventListener('message', (e) => {
    if (e.source !== frame.contentWindow) return;
    if (EXPECTED_ORIGIN !== '*' && e.origin !== EXPECTED_ORIGIN && e.origin !== 'null') return;
    const d = e.data;
    if (!d || !d.type) return;

    if (d.type === 'prototype:ready') {
      state.ready = true;
      clearTimeout(readyTimer);
      overlay.classList.remove('is-loading');
      return;
    }
    if (d.type === 'prototype:state') return;     // observational only

    if (d.type === 'prototype:error') {
      console.warn('[prototype-bridge] prototype reported an error:', d.reason || '(no reason)');
      if (d.screen && d.screen !== state.requested) return;
      // A navigation the prototype cannot perform (e.g. it can't step
      // backward) is recoverable by reloading it at the requested screen.
      if (state.requested) loadFrame(state.requested);
      return;
    }

    if (d.type === 'prototype:user-navigation' && d.screen) {
      const target = INDEX_BY_SCREEN[d.screen];
      if (target == null) return;                 // no slide for that screen
      // The prototype already navigated itself, so record that as the
      // requested screen before moving the deck. Without this the debounced
      // slide sync would push the prototype to where it already is.
      state.requested = d.screen;
      if (target !== deck.index) deck.goTo(target);
    }
  });

  // ── Public controls ──────────────────────────────────────────────────
  function reset() {
    const screen = SCREEN_BY_INDEX[deck.index] || SCREEN_ORDER[0];
    state.degraded = false;
    overlay.classList.remove('is-degraded');
    state.requested = null;
    loadFrame(screen);
    positionOverlay();
  }
  window.addEventListener('deck:reset-prototype', reset);

  window.prototypeBridge = {
    goToScreen,
    reset,
    getState: () => ({ requested: state.requested, ready: state.ready, degraded: state.degraded, order: SCREEN_ORDER.slice() }),
  };
})();
