# Presenter system

The presenter console (`presenter.html` + `runtime/presenter-console.js`) runs
in a second window — normally the laptop screen while the deck is on the
projector. It is not a notes viewer; it is the control surface for the talk.

## Why two windows instead of one app

Both windows load the same origin and join one `BroadcastChannel`. Nothing goes
over the network, no server state is involved, and either window can be closed
and reopened without losing the other. The deck stays the source of truth for
which slide is current; the presenter sends intentions, not state.

## Message protocol

Channel name comes from `config.channel` (derived from the slug).

**Deck → presenter**

```js
{ type: 'state',
  title, index, total, slideId, label, section,
  note, noteId,          // note text + stable fingerprint for edit storage
  nextLabel, nextNote,   // the "what's coming" strip
  skipped: [ …indices ], at: <timestamp> }

{ type: 'heartbeat', at }                       // every 2.5s
{ type: 'notes', notes: [ { index, id, slideId, label, text } ], title }
```

**Presenter → deck**

```js
{ type: 'hello' }                               // announce; deck replies with state
{ type: 'cmd', action: 'next' | 'prev' | 'reset' }
{ type: 'cmd', action: 'goTo', target: n }      // -1 = last slide
{ type: 'cmd', action: 'requestState' }
{ type: 'cmd', action: 'requestNotes' }         // for copy/export
{ type: 'cmd', action: 'resetPrototype' }
```

State is broadcast on every `slidechange` and `deckchange`. The heartbeat exists
because a speaker can dwell on one slide for minutes: without it, silence is
indistinguishable from a closed deck.

## Connection states

| State | Meaning | Behaviour |
|---|---|---|
| Waiting | no state message yet | empty screen with instructions; pings every 1.2s |
| Live | state or heartbeat within 12s | full console |
| Stale | no signal for 12s | badge turns amber, a ping is sent, **notes stay on screen** |

Notes are never hidden once they have been shown. A speaker mid-sentence must
not lose their notes because a heartbeat was missed.

## Duplicate-controller prevention

The mirror pane loads the deck with `?mirror=1`. In that mode the deck:

- does not broadcast state and does not accept commands — it only follows the
  `state` messages of the real deck;
- hides the thumbnail rail and the navigation overlay;
- skips the live prototype and shows static fallbacks instead (running a second
  instance of an app for a thumbnail-sized mirror is wasted work);
- sets `data-mirror` on `<html>` so slide CSS can react if it needs to.

The mirror iframe is also `pointer-events: none`, so clicking it cannot navigate
anything. Drive from the console's controls or the deck window.

If the mirror fails to load, a fallback panel explains what to check; the
console keeps working without it. Turning the mirror off detaches the iframe
(`about:blank`) rather than hiding it, so nothing renders in the background.
The preference persists.

## Speaker notes

- Notes live in `content/notes.js`, keyed by slide `data-id` (an array indexed
  by position also works). They never render on a slide.
- The console shows the current note large, with the next slide's label and note
  in a strip below.
- The note is **editable in place**. Edits save ~250ms after typing stops.
- Edits are keyed by `noteId` — a fingerprint of the note's own text, not its
  slide index — so reordering or inserting slides does not detach them.
- Type size steps down automatically for long notes.
- Paste is forced to plain text.
- The editor is never overwritten while it has focus, so an incoming state
  broadcast cannot eat keystrokes.
- **Revert** drops the current note back to the deck's text; **Clear edits**
  drops all of them; both are reversible only by retyping, so Clear asks first.
- **Copy notes** / **Export notes** ask the deck for the full note set, overlay
  local edits, and produce Markdown (clipboard or a downloaded `.md`). That is
  the path for folding rehearsal edits back into `content/notes.js`.

## Timer

Elapsed by default; set `timer.durationMinutes` to enable the remaining mode
(the mode toggle persists, and overrun shows in a warning color). The timer is
attached to the talk, not the slide: navigating, resetting the deck, or
reordering slides does not disturb it. Start/pause with the clock or `T`, reset
with the Reset button.

## Split-screen layout

Notes and mirror are separated by a draggable divider:

- Drag with pointer capture; the body gets `user-select: none` and the mirror
  iframe `pointer-events: none` during the drag, so the pointer never gets
  stolen mid-drag and no text gets selected.
- Clamped to 28–80% so neither pane can be dragged away.
- **Double-click resets** to the default split; the position persists per
  presentation in `localStorage`.
- Keyboard accessible: the divider is focusable, exposes `role="separator"`,
  and responds to `←`/`→` (direction-aware in RTL) and `Home`/`Enter` to reset.
  `[` and `]` adjust it from anywhere in the console.
- Below 900px wide the layout stacks and the divider is removed.

## Presenter keyboard

`←` `→` `Space` `PgUp` `PgDn` navigate · `Home` `End` jump · `1`–`9` go to slide
· `R` reset · `T` timer · `M` mirror · `[` `]` split. All are suppressed while
the note editor or the jump field has focus.

## Extending it

`window.presenterConsole` exposes `getState()`, `send(action, target)`,
`applySplit()`, `applyMirror()` and `toggleTimer()` — used by the validator, and
useful for wiring a hardware clicker or a custom control.
