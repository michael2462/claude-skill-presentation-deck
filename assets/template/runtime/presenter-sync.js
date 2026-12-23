/**
 * presenter-sync.js — deck side of the presenter link.
 *
 * Runs inside the main deck (index.html). Joins the presentation's
 * BroadcastChannel and:
 *   • broadcasts {type:'state'} on every slidechange + a heartbeat every 2.5s
 *   • answers {type:'cmd'} messages from the presenter console
 *   • serves the full speaker-note set on request (for export)
 *
 * In mirror mode (?mirror=1 — the copy of the deck inside the presenter's
 * mirror pane) it does the opposite: it never broadcasts and never takes
 * commands, it only follows the main deck's index. That is what keeps a
 * second live deck instance from becoming a competing controller.
 *
 * Message shapes are documented in references/presenter-system.md.
 */
(() => {
  const CFG = window.PRESENTATION_CONFIG || {};
  const CHANNEL = CFG.channel || 'deck';
  const HEARTBEAT_MS = 2500;

  const deck = document.querySelector('deck-stage');
  if (!deck || typeof BroadcastChannel === 'undefined') return;

  const MIRROR = new URLSearchParams(location.search).get('mirror') === '1';
  if (MIRROR) document.documentElement.setAttribute('data-mirror', '');

  let channel;
  try { channel = new BroadcastChannel(CHANNEL); } catch (e) { return; }

  // ── Notes ────────────────────────────────────────────────────────────
  // Preferred source: window.DECK_NOTES from content/notes.js — either an
  // array indexed by slide position, or an object keyed by slide id (more
  // robust: reordering slides keeps each note attached to its slide).
  // Fallback: <script type="application/json" id="speaker-notes">.
  function readNotes() {
    if (window.DECK_NOTES) return window.DECK_NOTES;
    const tag = document.getElementById('speaker-notes');
    if (!tag) return [];
    try { return JSON.parse(tag.textContent || '[]'); } catch (e) {
      console.warn('[presenter-sync] #speaker-notes is not valid JSON:', e);
      return [];
    }
  }

  function noteFor(index) {
    const notes = readNotes();
    if (Array.isArray(notes)) return notes[index] || '';
    if (notes && typeof notes === 'object') {
      const key = deck.getSlideKey(index);
      return (key && notes[key]) || '';
    }
    return '';
  }

  /** Stable id for a note, derived from its text — an edit made in the
   *  presenter stays attached to the note it was written for even if slides
   *  are reordered. Falls back to the slide id for empty notes. */
  function noteId(index) {
    const text = (noteFor(index) || '').slice(0, 160).replace(/\s+/g, ' ').trim();
    if (!text) return 'slide:' + (deck.getSlideKey(index) || index);
    let h = 5381;
    for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
    return 'fp:' + h.toString(36);
  }

  function stateFor(index) {
    return {
      type: 'state',
      title: CFG.title || document.title || '',
      index,
      total: deck.getSlideCount(),
      slideId: deck.getSlideKey(index) || '',
      label: deck.getSlideLabel(index),
      section: deck.getSection(index),
      note: noteFor(index),
      noteId: noteId(index),
      nextLabel: index + 1 < deck.getSlideCount() ? deck.getSlideLabel(index + 1) : '',
      nextNote: index + 1 < deck.getSlideCount() ? noteFor(index + 1) : '',
      skipped: deck.slides.map((s, i) => (s.hasAttribute('data-deck-skip') ? i : -1)).filter((i) => i >= 0),
      at: Date.now(),
    };
  }

  function post(msg) {
    try { channel.postMessage(msg); } catch (e) {}
  }

  if (!MIRROR) {
    const broadcast = () => post(stateFor(deck.index));
    deck.addEventListener('slidechange', broadcast);
    deck.addEventListener('deckchange', broadcast);
    broadcast();

    // Heartbeat: without it the presenter cannot tell "speaker is dwelling
    // on a slide" from "deck window was closed".
    setInterval(() => post({ type: 'heartbeat', at: Date.now() }), HEARTBEAT_MS);

    channel.addEventListener('message', (e) => {
      const d = e.data;
      if (!d || !d.type) return;
      if (d.type === 'hello' || (d.type === 'cmd' && d.action === 'requestState')) { broadcast(); return; }
      if (d.type === 'cmd' && d.action === 'requestNotes') {
        const out = [];
        for (let i = 0; i < deck.getSlideCount(); i++) {
          out.push({ index: i, id: noteId(i), slideId: deck.getSlideKey(i), label: deck.getSlideLabel(i), text: noteFor(i) });
        }
        post({ type: 'notes', notes: out, title: CFG.title || document.title || '' });
        return;
      }
      if (d.type !== 'cmd') return;
      if (d.action === 'next') deck.next();
      else if (d.action === 'prev') deck.prev();
      else if (d.action === 'reset') deck.reset();
      else if (d.action === 'goTo') {
        let n = d.target;
        if (n === -1) n = deck.getSlideCount() - 1;
        if (typeof n === 'number') deck.goTo(n);
      } else if (d.action === 'resetPrototype') {
        window.dispatchEvent(new CustomEvent('deck:reset-prototype'));
      }
    });

    window.addEventListener('beforeunload', () => { try { channel.close(); } catch (e) {} });
  } else {
    // Mirror: follow only. No broadcasts, no command handling.
    channel.addEventListener('message', (e) => {
      const d = e.data;
      if (!d || d.type !== 'state' || typeof d.index !== 'number') return;
      if (d.index !== deck.index) deck.goTo(d.index);
    });
    post({ type: 'hello', mirror: true });
  }
})();
