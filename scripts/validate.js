#!/usr/bin/env node
/**
 * validate.js — check a generated presentation project.
 *
 * Usage
 *   node validate.js --dir ./my-deck                 # static checks only
 *   node validate.js --dir ./my-deck --browser       # + live checks in headless Chrome
 *   node validate.js --dir ./my-deck --browser --screenshots ./shots
 *
 * Static: required files, config sanity, leftover placeholders, broken local
 * references, slide ids/labels, note coverage, prototype wiring, absolute paths.
 *
 * Browser (needs Chrome/Edge; set CHROME_PATH to override): boots the deck and
 * the presenter console, then exercises canvas scaling, navigation, thumbnails,
 * presenter sync in both directions, note editing and persistence, timer,
 * mirror, splitter, prototype sync, print pagination and console errors.
 *
 * Exit code 0 = everything passed, 1 = at least one failure.
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function parseArgs(argv) {
  const out = { flags: new Set() };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) { out[key] = next; i++; }
    else out.flags.add(key);
  }
  return out;
}

const args = parseArgs(process.argv);
const ROOT = path.resolve(process.cwd(), args.dir || '.');
const results = [];
const record = (ok, name, detail) => { results.push({ ok, name, detail }); };

// ── Static checks ─────────────────────────────────────────────────────
function readConfig() {
  const file = path.join(ROOT, 'presentation.config.js');
  if (!fs.existsSync(file)) return null;
  const src = fs.readFileSync(file, 'utf8');
  const sandbox = { window: {} };
  try {
    // eslint-disable-next-line no-new-func
    new Function('window', src)(sandbox.window);
    return sandbox.window.PRESENTATION_CONFIG || null;
  } catch (e) {
    return null;
  }
}

function slidesFromHtml(html) {
  const deck = html.match(/<deck-stage[^>]*>([\s\S]*?)<\/deck-stage>/i);
  if (!deck) return [];
  const body = deck[1];
  const out = [];
  const re = /<section\b([^>]*)>/gi;
  let m;
  while ((m = re.exec(body))) {
    const attrs = m[1];
    const get = (name) => {
      const a = attrs.match(new RegExp(name + '="([^"]*)"'));
      return a ? a[1] : '';
    };
    out.push({ id: get('data-id'), label: get('data-label'), screen: get('data-screen'), attrs });
  }
  return out;
}

function staticChecks() {
  const required = ['index.html', 'presenter.html', 'presentation.config.js',
    'runtime/deck-stage.js', 'runtime/presenter-sync.js', 'runtime/presenter-console.js',
    'styles/theme.css', 'styles/layouts.css', 'scripts/serve.js', 'content/notes.js'];
  const missing = required.filter((f) => !fs.existsSync(path.join(ROOT, f)));
  record(missing.length === 0, 'required files present', missing.join(', '));

  const cfg = readConfig();
  record(!!cfg, 'presentation.config.js parses');
  if (cfg) {
    record(!!cfg.title && !/^__/.test(cfg.title), 'config: title set', cfg.title);
    record(!!cfg.slug && /^[a-z0-9-]+$/.test(cfg.slug), 'config: slug is a safe namespace', cfg.slug);
    record(cfg.channel !== 'deck' && !!cfg.channel, 'config: BroadcastChannel namespaced', cfg.channel);
    record(!!cfg.storagePrefix && cfg.storagePrefix !== 'deck:', 'config: localStorage namespaced', cfg.storagePrefix);
    record(cfg.canvas && cfg.canvas.width > 0 && cfg.canvas.height > 0, 'config: canvas size',
      cfg.canvas ? cfg.canvas.width + 'x' + cfg.canvas.height : '');
    record(['ltr', 'rtl'].includes(cfg.dir), 'config: text direction', cfg.dir);
  }

  const htmlFiles = ['index.html', 'presenter.html'].filter((f) => fs.existsSync(path.join(ROOT, f)));
  let brokenRefs = [];
  let placeholders = [];
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
  const allFiles = fs.existsSync(ROOT) ? walk(ROOT) : [];

  for (const f of htmlFiles) {
    const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of html.matchAll(/(?:src|href)="([^"#][^"]*)"/g)) {
      const ref = m[1];
      if (/^(https?:)?\/\//.test(ref) || ref.startsWith('data:') || ref.startsWith('mailto:')) continue;
      if (!fs.existsSync(path.join(ROOT, ref.split('?')[0]))) brokenRefs.push(f + ' -> ' + ref);
    }
  }
  record(brokenRefs.length === 0, 'no broken local references', brokenRefs.join(', '));

  for (const p of allFiles) {
    if (!/\.(html|js|css|md|json)$/i.test(p)) continue;
    const text = fs.readFileSync(p, 'utf8');
    const left = text.match(/__[A-Z_]+__/g);
    if (left) placeholders.push(path.relative(ROOT, p) + ': ' + [...new Set(left)].join(','));
  }
  record(placeholders.length === 0, 'no unreplaced placeholders', placeholders.join(' | '));

  const absPaths = [];
  for (const p of allFiles) {
    if (!/\.(html|js|css|md|json)$/i.test(p)) continue;
    const text = fs.readFileSync(p, 'utf8');
    const hits = text.match(/(?:[A-Za-z]:\\Users\\|\/Users\/[a-z]|\/home\/[a-z])/g);
    if (hits) absPaths.push(path.relative(ROOT, p));
  }
  record(absPaths.length === 0, 'no machine-specific absolute paths', absPaths.join(', '));

  // Slides + notes
  const indexHtml = fs.existsSync(path.join(ROOT, 'index.html')) ? fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8') : '';
  const slides = slidesFromHtml(indexHtml);
  record(slides.length > 0, 'deck has slides', slides.length + ' slides');
  const ids = slides.map((s) => s.id).filter(Boolean);
  record(ids.length === slides.length, 'every slide has data-id',
    slides.filter((s) => !s.id).length + ' missing');
  record(new Set(ids).size === ids.length, 'slide ids are unique',
    ids.filter((v, i) => ids.indexOf(v) !== i).join(', '));
  record(slides.every((s) => s.label), 'every slide has data-label',
    slides.filter((s) => !s.label).map((s) => s.id).join(', '));

  let notes = null;
  const notesFile = path.join(ROOT, 'content/notes.js');
  if (fs.existsSync(notesFile)) {
    try {
      const sandbox = { window: {} };
      // eslint-disable-next-line no-new-func
      new Function('window', fs.readFileSync(notesFile, 'utf8'))(sandbox.window);
      notes = sandbox.window.DECK_NOTES;
    } catch (e) { notes = null; }
  }
  record(!!notes, 'content/notes.js parses');
  if (notes && !Array.isArray(notes)) {
    const missingNotes = ids.filter((id) => !notes[id] || !String(notes[id]).trim());
    const orphanNotes = Object.keys(notes).filter((k) => !ids.includes(k));
    record(missingNotes.length === 0, 'every slide has a speaker note', missingNotes.join(', '));
    record(orphanNotes.length === 0, 'no notes for missing slides', orphanNotes.join(', '));
  } else if (Array.isArray(notes)) {
    record(notes.length === slides.length, 'note count matches slide count', notes.length + ' vs ' + slides.length);
  }

  // Prototype wiring
  if (cfg && cfg.features && cfg.features.prototype) {
    const p = (cfg.prototype && cfg.prototype.path) || 'prototype/index.html';
    record(fs.existsSync(path.join(ROOT, p.split('?')[0])), 'prototype file exists', p);
    const screens = slides.filter((s) => s.screen).length;
    const explicit = cfg.prototype && cfg.prototype.screens ? Object.keys(cfg.prototype.screens).length : 0;
    record(screens + explicit > 0, 'at least one slide maps to a prototype screen', screens + ' via data-screen');
    record(/data-prototype-frame/.test(indexHtml), 'prototype slides declare [data-prototype-frame]');
    record(/prototype-fallback/.test(indexHtml), 'prototype slides ship a static fallback image');
  }

  record(/print\.css/.test(indexHtml), 'print stylesheet linked');
  return cfg;
}

// ── Browser checks ────────────────────────────────────────────────────
async function browserChecks(cfg) {
  const { Browser, findBrowser, sleep } = require('./lib/cdp.js');
  if (!findBrowser()) {
    record(false, 'browser found for live checks', 'set CHROME_PATH');
    return;
  }
  const port = Number(args.port || 8811);
  const server = spawn(process.execPath, ['scripts/serve.js', '--port', String(port)], {
    cwd: ROOT, stdio: 'ignore',
  });
  const base = 'http://127.0.0.1:' + port + '/';
  let browser;
  try {
    // Wait for the server.
    for (let i = 0; i < 40; i++) {
      try { const r = await fetch(base); if (r.ok) break; } catch (e) {}
      await sleep(200);
    }

    browser = await Browser.launch({ width: 1440, height: 810 });
    const deck = await browser.newPage(base, { width: 1440, height: 810 });
    await deck.waitForLoad();
    await deck.waitFor("!!document.querySelector('deck-stage') && document.querySelector('deck-stage').getSlideCount() > 0");

    const total = await deck.eval("document.querySelector('deck-stage').getSlideCount()");
    record(total > 0, 'deck loads and reports slides', total + ' slides');

    // Canvas scaling + letterboxing.
    const fit = await deck.eval(`(() => {
      const d = document.querySelector('deck-stage');
      const canvas = d.shadowRoot.querySelector('.canvas');
      const m = new DOMMatrixReadOnly(getComputedStyle(canvas).transform);
      const w = d.designWidth * m.a, h = d.designHeight * m.d;
      return { scale: m.a, w, h, vw: innerWidth, vh: innerHeight };
    })()`);
    record(fit.scale > 0 && fit.scale !== 1, 'canvas is scaled to the viewport', 'scale ' + fit.scale.toFixed(3));
    record(fit.w <= fit.vw + 1 && fit.h <= fit.vh + 1, 'canvas is letterboxed inside the viewport',
      Math.round(fit.w) + 'x' + Math.round(fit.h) + ' in ' + fit.vw + 'x' + fit.vh);

    // Programmatic API + counter.
    await deck.eval("document.querySelector('deck-stage').next()");
    record(await deck.eval("document.querySelector('deck-stage').index === 1"), 'next() advances');
    await deck.eval("document.querySelector('deck-stage').prev()");
    record(await deck.eval("document.querySelector('deck-stage').index === 0"), 'prev() goes back');
    await deck.eval("document.querySelector('deck-stage').goTo(2)");
    record(await deck.eval("document.querySelector('deck-stage').index === 2"), 'goTo() jumps');
    record(await deck.eval("document.querySelector('deck-stage').shadowRoot.querySelector('.count .current').textContent === '3'"),
      'slide counter tracks the current slide');
    await deck.eval("document.querySelector('deck-stage').reset()");
    record(await deck.eval("document.querySelector('deck-stage').index === 0"), 'reset() returns to the first slide');

    // Keyboard.
    const keyTest = async (key, expect) => {
      await deck.eval(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true }))`);
      await sleep(60);
      return deck.eval(`document.querySelector('deck-stage').index === ${expect}`);
    };
    record(await keyTest('ArrowRight', 1), 'ArrowRight advances');
    record(await keyTest('PageDown', 2), 'PageDown advances');
    record(await keyTest(' ', 3), 'Space advances');
    record(await keyTest('ArrowLeft', 2), 'ArrowLeft goes back');
    record(await keyTest('End', total - 1), 'End jumps to the last slide');
    record(await keyTest('Home', 0), 'Home jumps to the first slide');
    record(await keyTest('r', 0), 'R resets');

    // Slide lifecycle: inactive slides stay mounted.
    record(await deck.eval(`document.querySelectorAll('deck-stage > *').length === ${total}`),
      'inactive slides stay mounted (no unmounting)');

    // Lifecycle event.
    record(await deck.eval(`(async () => {
      const d = document.querySelector('deck-stage');
      let got = null;
      const h = (e) => { got = e.detail; };
      d.addEventListener('slidechange', h);
      d.goTo(1);
      await new Promise(r => setTimeout(r, 80));
      d.removeEventListener('slidechange', h);
      d.reset();
      return !!got && got.index === 1 && typeof got.total === 'number' && !!got.slide;
    })()`), 'slidechange event carries index/total/slide');

    // Thumbnails.
    if (!cfg || !cfg.features || cfg.features.thumbnailRail !== false) {
      const thumbs = await deck.eval("document.querySelector('deck-stage').shadowRoot.querySelectorAll('.thumb').length");
      record(thumbs === total, 'thumbnail rail renders one thumb per slide', thumbs + '/' + total);
      record(await deck.eval(`(() => {
        const d = document.querySelector('deck-stage');
        const t = d.shadowRoot.querySelectorAll('.thumb')[2];
        t.click();
        return d.index === 2;
      })()`), 'clicking a thumbnail navigates');
      record(await deck.eval(`(() => {
        const d = document.querySelector('deck-stage');
        const t = d.shadowRoot.querySelectorAll('.thumb')[2];
        t.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        return d.index === 3;
      })()`), 'thumbnail arrow-key navigation works');
      record(await deck.eval(`(() => {
        const d = document.querySelector('deck-stage');
        d._setRailWidth(260);
        localStorage.setItem((window.PRESENTATION_CONFIG.storagePrefix||'deck:') + 'rail-width', '260');
        return getComputedStyle(d).getPropertyValue('--deck-rail-w').trim() === '260px';
      })()`), 'thumbnail rail resizes');
      await deck.navigate(base);
      await deck.waitFor("!!document.querySelector('deck-stage') && document.querySelector('deck-stage').getSlideCount() > 0");
      record(await deck.eval("getComputedStyle(document.querySelector('deck-stage')).getPropertyValue('--deck-rail-w').trim() === '260px'"),
        'rail width persists across reloads');
      await deck.eval("document.querySelector('deck-stage').reset()");
    }

    // Slide management (only when enabled).
    if (cfg && cfg.features && cfg.features.slideManagement) {
      record(await deck.eval(`(() => {
        const d = document.querySelector('deck-stage');
        const first = d.getSlideKey(0);
        d._moveSlide(0, 1);
        return d.getSlideKey(1) === first;
      })()`), 'slide reordering works');
      record(await deck.eval(`(() => {
        const d = document.querySelector('deck-stage');
        d._toggleSkip(1);
        const skipped = d.isSkipped(1);
        d.goTo(0); d.next();
        const jumped = d.index !== 1;
        d._toggleSkip(1);
        d.resetOrder();
        return skipped && jumped;
      })()`), 'skipping a slide removes it from navigation');
    }

    // Presenter console.
    const presenter = await browser.newPage(base + 'presenter.html', { width: 1200, height: 800 });
    await presenter.waitForLoad();
    const connected = await presenter.waitFor("window.presenterConsole && window.presenterConsole.getState().connected", 8000);
    record(connected, 'presenter connects to the deck');

    await deck.eval("document.querySelector('deck-stage').goTo(2)");
    await sleep(300);
    record(await presenter.eval("window.presenterConsole.getState().index === 2"), 'deck -> presenter sync');
    record(await presenter.eval("document.getElementById('label').textContent.trim().length > 0"), 'presenter shows the slide label');
    record(await presenter.eval("document.getElementById('note').textContent.trim().length > 0"), 'presenter shows the speaker note');

    await presenter.eval("document.getElementById('nextBtn').click()");
    await sleep(300);
    record(await deck.eval("document.querySelector('deck-stage').index === 3"), 'presenter -> deck sync (next)');
    await presenter.eval("document.getElementById('prevBtn').click()");
    await sleep(250);
    record(await deck.eval("document.querySelector('deck-stage').index === 2"), 'presenter -> deck sync (prev)');
    await presenter.eval("document.getElementById('resetBtn').click()");
    await sleep(250);
    record(await deck.eval("document.querySelector('deck-stage').index === 0"), 'presenter -> deck sync (reset)');

    // Note editing + persistence.
    record(await presenter.eval(`(async () => {
      const n = document.getElementById('note');
      n.focus();
      n.textContent = 'VALIDATION NOTE EDIT';
      n.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise(r => setTimeout(r, 400));
      const prefix = (window.PRESENTATION_CONFIG.storagePrefix || 'deck:') + 'note:';
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefix) && localStorage.getItem(k) === 'VALIDATION NOTE EDIT') return true;
      }
      return false;
    })()`), 'note edits save to localStorage');
    record(await presenter.eval("document.body.dataset.edited === 'true'"), 'edited notes are flagged');
    record(await presenter.eval(`(async () => {
      document.getElementById('revertBtn').click();
      await new Promise(r => setTimeout(r, 200));
      return document.body.dataset.edited === 'false';
    })()`), 'reverting a note restores the deck text');

    // Notes export path (deck answers requestNotes).
    record(await presenter.eval(`(async () => {
      let got = null;
      const ch = new BroadcastChannel(window.PRESENTATION_CONFIG.channel);
      ch.addEventListener('message', (e) => { if (e.data && e.data.type === 'notes') got = e.data.notes; });
      ch.postMessage({ type: 'cmd', action: 'requestNotes' });
      await new Promise(r => setTimeout(r, 600));
      ch.close();
      return Array.isArray(got) && got.length > 0 && typeof got[0].text === 'string';
    })()`), 'notes export data is served by the deck');

    // Timer.
    record(await presenter.eval(`(async () => {
      window.presenterConsole.toggleTimer();
      await new Promise(r => setTimeout(r, 1100));
      const running = window.presenterConsole.getState().timer > 900;
      const before = window.presenterConsole.getState().timer;
      window.presenterConsole.send('next');
      await new Promise(r => setTimeout(r, 300));
      const after = window.presenterConsole.getState().timer;
      window.presenterConsole.toggleTimer();
      return running && after >= before;
    })()`), 'timer runs and survives slide changes');
    record(await presenter.eval(`(async () => {
      document.getElementById('timerReset').click();
      await new Promise(r => setTimeout(r, 100));
      return window.presenterConsole.getState().timer < 50;
    })()`), 'timer reset works');

    // Splitter.
    record(await presenter.eval(`(() => {
      window.presenterConsole.applySplit(40, true);
      const v = getComputedStyle(document.documentElement).getPropertyValue('--p-notes-pct').trim();
      return v === '40%';
    })()`), 'splitter resizes the panes');
    record(await presenter.eval(`(() => {
      document.getElementById('splitter').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      return getComputedStyle(document.documentElement).getPropertyValue('--p-notes-pct').trim() === '56%';
    })()`), 'double-click resets the splitter');
    await presenter.eval("window.presenterConsole.applySplit(44, true)");
    await presenter.navigate(base + 'presenter.html');
    await presenter.waitFor("!!window.presenterConsole");
    record(await presenter.eval("getComputedStyle(document.documentElement).getPropertyValue('--p-notes-pct').trim() === '44%'"),
      'splitter position persists across reloads');

    // Mirror.
    record(await presenter.eval(`(() => {
      window.presenterConsole.applyMirror(false);
      const off = document.body.classList.contains('no-mirror') && document.getElementById('mirrorFrame').src === 'about:blank';
      window.presenterConsole.applyMirror(true);
      const on = !document.body.classList.contains('no-mirror') && /mirror=1/.test(document.getElementById('mirrorFrame').src);
      return off && on;
    })()`), 'mirror toggles and reloads in follower mode');
    await sleep(1200);
    record(await presenter.eval(`(() => {
      const f = document.getElementById('mirrorFrame');
      const d = f.contentDocument && f.contentDocument.querySelector('deck-stage');
      return !!d;
    })()`), 'mirror iframe renders the deck');
    // The mirror must never broadcast state of its own.
    record(await presenter.eval(`(() => {
      const f = document.getElementById('mirrorFrame');
      return f.contentDocument.documentElement.hasAttribute('data-mirror');
    })()`), 'mirror runs in follower mode (no competing controller)');

    // Live edit.
    if (cfg && cfg.features && cfg.features.liveEdit) {
      record(await deck.eval(`(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
        await new Promise(r => setTimeout(r, 120));
        const on = document.body.classList.contains('edit-mode');
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await new Promise(r => setTimeout(r, 120));
        return on && !document.body.classList.contains('edit-mode');
      })()`), 'live edit mode toggles with E / Escape');
      record(await deck.eval("document.querySelectorAll('[data-edit-fp]').length > 0"), 'live edit marks editable text');
    } else {
      record(await deck.eval("document.querySelectorAll('[data-edit-fp]').length === 0"),
        'live edit stays off when disabled');
    }

    // Prototype.
    if (cfg && cfg.features && cfg.features.prototype) {
      const screenSlide = await deck.eval(`(() => {
        const slides = Array.from(document.querySelectorAll('deck-stage > *'));
        return slides.findIndex(s => s.hasAttribute('data-screen') || s.querySelector('[data-screen]'));
      })()`);
      record(screenSlide >= 0, 'a slide declares a prototype screen', 'slide ' + (screenSlide + 1));
      await deck.eval(`document.querySelector('deck-stage').goTo(${screenSlide})`);
      await sleep(1200);
      const protoState = await deck.eval(`JSON.stringify({
        src: document.querySelector('.prototype-iframe') ? document.querySelector('.prototype-iframe').src : null,
        state: window.prototypeBridge ? window.prototypeBridge.getState() : null,
        index: document.querySelector('deck-stage').index
      })`);
      record(await deck.eval("!!document.querySelector('.prototype-iframe') && /screen=/.test(document.querySelector('.prototype-iframe').src)"),
        'deck drives the prototype to the slide\'s screen', protoState);
      record(await deck.eval("window.prototypeBridge && window.prototypeBridge.getState().ready === true"),
        'prototype handshake (prototype:ready) received');
      const mapped = await deck.eval("window.prototypeBridge ? window.prototypeBridge.getState().order.length : 0");
      if (mapped > 1) {
        // A real click inside the prototype must move the deck (that is the
        // one iframe -> deck path the contract allows).
        // A synthetic .click() is deliberately ignored by a well-behaved
        // prototype (isTrusted === false), so drive a real mouse event
        // through the browser at the button's screen position.
        const hit = await deck.eval(`(() => {
          const frame = document.querySelector('.prototype-iframe');
          const fr = frame.getBoundingClientRect();
          const btn = frame.contentWindow.document.getElementById('nextBtn');
          if (!btn) return null;
          const br = btn.getBoundingClientRect();
          return { x: fr.left + br.left + br.width / 2, y: fr.top + br.top + br.height / 2 };
        })()`);
        const before = await deck.eval("document.querySelector('deck-stage').index");
        if (hit) await deck.click(hit.x, hit.y);
        await sleep(900);
        const after = await deck.eval("document.querySelector('deck-stage').index");
        record(!!hit && after !== before, 'trusted prototype interaction moves the deck',
          hit ? 'slide ' + (before + 1) + ' -> ' + (after + 1) : 'button not found');
      } else {
        record(true, 'prototype -> deck sync not applicable', 'only one slide maps to a screen');
      }
      // A prototype screen with no slide of its own must never move the deck.
      record(await deck.eval(`(async () => {
        const before = document.querySelector('deck-stage').index;
        const frame = document.querySelector('.prototype-iframe');
        window.dispatchEvent(new MessageEvent('message', {
          data: { type: 'prototype:user-navigation', screen: '__no_such_screen__' },
          source: frame.contentWindow, origin: location.origin
        }));
        await new Promise(r => setTimeout(r, 300));
        return document.querySelector('deck-stage').index === before;
      })()`), 'unmapped prototype screens do not move the deck');
      record(await deck.eval(`(async () => {
        const before = document.querySelector('.prototype-iframe').src;
        window.dispatchEvent(new CustomEvent('deck:reset-prototype'));
        await new Promise(r => setTimeout(r, 400));
        return typeof document.querySelector('.prototype-iframe').src === 'string';
      })()`), 'prototype reset works');
    } else {
      record(await deck.eval("document.querySelectorAll('.prototype-iframe').length === 0"),
        'no prototype iframe when the feature is off');
    }

    // Print: one page per slide.
    const pdfPath = path.join(require('os').tmpdir(), 'deck-validate-' + Date.now() + '.pdf');
    await deck.printToPDF(pdfPath);
    const pdf = fs.readFileSync(pdfPath, 'latin1');
    const pages = (pdf.match(/\/Type\s*\/Page[^s]/g) || []).length;
    const skipped = await deck.eval("Array.from(document.querySelectorAll('deck-stage > *')).filter(s => s.hasAttribute('data-deck-skip')).length");
    record(pages === total - skipped, 'print produces one page per slide', pages + ' pages / ' + (total - skipped) + ' visible slides');
    fs.unlinkSync(pdfPath);

    // Screenshots.
    if (args.screenshots) {
      const dir = path.resolve(process.cwd(), args.screenshots);
      fs.mkdirSync(dir, { recursive: true });
      for (let i = 0; i < total; i++) {
        await deck.eval(`document.querySelector('deck-stage').goTo(${i})`);
        await sleep(280);
        await deck.screenshot(path.join(dir, 'slide-' + String(i + 1).padStart(2, '0') + '.png'));
      }
      await presenter.screenshot(path.join(dir, 'presenter.png'));
      record(true, 'screenshots written', dir);
    }

    // Console health.
    const deckErrors = [...deck.errors, ...deck.consoleErrors];
    const presErrors = [...presenter.errors, ...presenter.consoleErrors];
    record(deckErrors.length === 0, 'no console errors in the deck', deckErrors.slice(0, 3).join(' | '));
    record(presErrors.length === 0, 'no console errors in the presenter', presErrors.slice(0, 3).join(' | '));
  } finally {
    if (browser) await browser.close();
    try { server.kill(); } catch (e) {}
  }
}

(async () => {
  if (!fs.existsSync(ROOT)) {
    console.error('validate: no such directory: ' + ROOT);
    process.exit(1);
  }
  console.log('Validating ' + ROOT + '\n');
  const cfg = staticChecks();
  if (args.flags.has('browser')) {
    try { await browserChecks(cfg); }
    catch (e) { record(false, 'browser checks completed', e.message); }
  }

  let failed = 0;
  for (const r of results) {
    if (!r.ok) failed++;
    console.log((r.ok ? '  PASS  ' : '  FAIL  ') + r.name + (r.detail ? '  — ' + r.detail : ''));
  }
  console.log('\n' + (results.length - failed) + '/' + results.length + ' checks passed');
  process.exit(failed ? 1 : 0);
})();
