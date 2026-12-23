/**
 * live-edit.js — optional in-browser copy editing for the deck.
 *
 * Press `E` (when not already typing) to toggle edit mode. Every text block
 * that matches the edit selector becomes contentEditable; changes are saved
 * per element to localStorage under the presentation's own namespace and
 * replayed on load, so a typo found during rehearsal can be fixed without
 * touching the source file. Esc exits. Alt+click an edited element to revert
 * just that element. "Revert all" in the badge clears every override.
 *
 * Enable with features.liveEdit: true in presentation.config.js. When the
 * flag is off this file does nothing (and can be removed from index.html).
 *
 * Overrides are stored as HTML, keyed by a structural fingerprint of the
 * element (slide id + tag path), so they survive reordering of slides.
 */
(() => {
  const CFG = window.PRESENTATION_CONFIG || {};
  const FEATURES = CFG.features || {};
  if (FEATURES.liveEdit !== true) return;

  const NS = CFG.storagePrefix || 'deck:';
  const STORAGE_PREFIX = NS + 'edit:';
  const MODE_KEY = NS + 'edit-mode';
  const MIRROR = new URLSearchParams(location.search).get('mirror') === '1';

  const DEFAULT_SELECTOR = [
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'p', 'li', 'blockquote', 'figcaption', 'dt', 'dd',
    '[data-editable]',
    '.eyebrow', '.lede', '.stat-value', '.stat-label', '.caption', '.quote', '.kicker',
  ].join(',');
  const EDIT_SELECTOR = (CFG.liveEdit && CFG.liveEdit.selector) || DEFAULT_SELECTOR;
  const SLIDE_SELECTOR = 'deck-stage > *';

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

  /** Stable id: slide id + tag/index path inside the slide. */
  function fingerprint(el) {
    const slide = el.closest(SLIDE_SELECTOR);
    if (!slide) return null;
    const slideKey = slide.getAttribute('data-id') || slide.getAttribute('data-label') || '';
    if (!slideKey) return null;
    const parts = [];
    let cur = el;
    while (cur && cur !== slide) {
      const parent = cur.parentElement;
      if (!parent) break;
      const sibs = Array.from(parent.children).filter((c) => c.tagName === cur.tagName);
      const idx = sibs.indexOf(cur);
      parts.unshift(cur.tagName.toLowerCase() + (sibs.length > 1 ? '[' + idx + ']' : ''));
      cur = parent;
    }
    return slideKey + '/' + parts.join('/');
  }

  const editables = [];
  function collectEditables() {
    editables.length = 0;
    document.querySelectorAll(SLIDE_SELECTOR).forEach((slide) => {
      slide.querySelectorAll(EDIT_SELECTOR).forEach((el) => {
        if (el.closest('svg, script, style, [data-no-edit]')) return;
        if (!(el.textContent || '').trim()) return;
        if (!el.dataset.editFp) {
          const fp = fingerprint(el);
          if (!fp) return;
          el.dataset.editFp = fp;
          el.dataset.editOrig = el.innerHTML;
        }
        editables.push(el);
      });
    });
  }

  function applyOverride(el) {
    const ov = store.get(STORAGE_PREFIX + el.dataset.editFp);
    if (ov !== null && ov !== el.dataset.editOrig) {
      el.innerHTML = ov;
      el.classList.add('is-edited');
    } else {
      el.classList.remove('is-edited');
    }
  }

  const countEdited = () => store.keys(STORAGE_PREFIX).length;

  // ── Badge ───────────────────────────────────────────────────────────
  let badge = null;
  let countEl = null;
  function buildBadge() {
    badge = document.createElement('div');
    badge.className = 'edit-status';
    badge.hidden = true;
    badge.innerHTML =
      '<span class="live-dot"></span>' +
      '<span>Edit mode</span>' +
      '<span class="sep"></span>' +
      '<span><kbd>E</kbd> exit</span>' +
      '<span class="sep"></span>' +
      '<span><kbd>Alt</kbd>+click reverts one</span>' +
      '<span class="sep"></span>' +
      '<span class="count">0 edits</span>' +
      '<button type="button" class="revert-all">Revert all</button>';
    document.body.appendChild(badge);
    countEl = badge.querySelector('.count');
    badge.querySelector('.revert-all').addEventListener('click', revertAll);
  }

  function updateCount() {
    if (!countEl) return;
    const n = countEdited();
    countEl.textContent = n === 1 ? '1 edit' : n + ' edits';
  }

  function revertOne(el) {
    store.del(STORAGE_PREFIX + el.dataset.editFp);
    el.innerHTML = el.dataset.editOrig || '';
    el.classList.remove('is-edited');
    updateCount();
  }

  function revertAll() {
    if (!confirm('Revert every live edit on every slide?')) return;
    store.keys(STORAGE_PREFIX).forEach((k) => store.del(k));
    editables.forEach((el) => {
      el.innerHTML = el.dataset.editOrig || '';
      el.classList.remove('is-edited');
    });
    updateCount();
  }

  // ── Mode ────────────────────────────────────────────────────────────
  let editMode = false;
  function setEditMode(on) {
    editMode = !!on;
    document.body.classList.toggle('edit-mode', editMode);
    if (badge) badge.hidden = !editMode;
    editables.forEach((el) => {
      if (editMode) {
        el.setAttribute('contenteditable', 'true');
        el.setAttribute('spellcheck', 'false');
      } else {
        el.removeAttribute('contenteditable');
        el.removeAttribute('spellcheck');
      }
    });
    store.set(MODE_KEY, editMode ? '1' : '0');
  }

  let saveTimer = null;
  function handleInput(e) {
    if (!editMode) return;
    const el = e.target.closest && e.target.closest('[data-edit-fp]');
    if (!el) return;
    const html = el.innerHTML;
    const edited = html !== el.dataset.editOrig;
    el.classList.toggle('is-edited', edited);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (edited) store.set(STORAGE_PREFIX + el.dataset.editFp, html);
      else store.del(STORAGE_PREFIX + el.dataset.editFp);
      updateCount();
    }, 220);
  }

  // Paste as plain text so slide styling can't be dragged in from elsewhere.
  function handlePaste(e) {
    if (!editMode) return;
    const t = e.target;
    if (!t || !t.closest || !t.closest('[data-edit-fp]')) return;
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData('text/plain');
    document.execCommand('insertText', false, text);
  }

  function handleAltClick(e) {
    if (!editMode || !e.altKey) return;
    const el = e.target.closest && e.target.closest('[data-edit-fp]');
    if (!el) return;
    e.preventDefault();
    revertOne(el);
  }

  // Capture phase so toggling edit mode never reaches the deck's nav keys.
  function handleKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (e.key === 'Escape' && editMode) {
      setEditMode(false);
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if ((e.key === 'e' || e.key === 'E') && !typing) {
      setEditMode(!editMode);
      e.preventDefault();
      e.stopPropagation();
    }
  }

  // Cross-window sync: the presenter's mirror picks up edits as they happen.
  function handleStorage(e) {
    if (!e.key || !e.key.startsWith(STORAGE_PREFIX)) return;
    const fp = e.key.slice(STORAGE_PREFIX.length);
    const el = document.querySelector('[data-edit-fp="' + fp.replace(/"/g, '\\"') + '"]');
    if (el) {
      const val = e.newValue;
      el.innerHTML = val !== null ? val : (el.dataset.editOrig || '');
      el.classList.toggle('is-edited', val !== null && val !== el.dataset.editOrig);
    }
    updateCount();
  }

  function boot() {
    collectEditables();
    editables.forEach(applyOverride);
    if (!MIRROR) {
      buildBadge();
      updateCount();
      window.addEventListener('keydown', handleKey, true);
      document.addEventListener('input', handleInput);
      document.addEventListener('paste', handlePaste, true);
      document.addEventListener('click', handleAltClick, true);
      if (store.get(MODE_KEY) === '1') setEditMode(true);
    }
    window.addEventListener('storage', handleStorage);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
