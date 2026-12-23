# Quality assurance

Run this before telling anyone the deck is finished. Automated checks first,
then the parts a script cannot judge.

## 1. Automated

```bash
node ~/.claude/skills/customized-presentation-deck/scripts/validate.js --dir <project> --browser \
  --screenshots <dir>
```

**Static** — required files; config parses; title/slug set; channel and storage
namespaced; canvas size; text direction; no broken local references; no
unreplaced `__PLACEHOLDER__`; no machine-specific absolute paths; slides have
unique ids and labels; notes parse and cover every slide; prototype wiring
(file, mapping, anchor, fallback); print stylesheet linked.

**Live (headless Chrome)** — deck boots; canvas scales and letterboxes;
`next/prev/goTo/reset`; slide counter; every keyboard shortcut; inactive slides
stay mounted; `slidechange` payload; thumbnails render, click-navigate,
arrow-navigate, resize, and persist their width; reorder and skip when enabled;
presenter connects; deck→presenter and presenter→deck sync; label and note shown;
note edit persists, flags, reverts; notes export served; timer runs and survives
navigation; timer reset; splitter drag, double-click reset, persistence; mirror
toggle, render, follower mode; live edit on/off; prototype drive, handshake,
trusted-click sync, unmapped-screen safety, reset; print pagination; console
errors in both windows.

Report results honestly, including anything that failed or was skipped.

## 2. Visual — look at every slide

The validator cannot see design. Open the screenshots (or the deck) and check
each slide for:

- **Overflow / clipping** — text or images past the safe margin or cut by the
  slide edge.
- **Overlap** — elements colliding at the canvas size, not just at your window
  size.
- **Line breaking** — orphan words, a headline breaking after "the", stacked
  hyphenation.
- **Text too small** — nothing under ~24px on a 1920-wide canvas.
- **Hierarchy** — squint: is there one clear entry point?
- **Contrast** — measure the actual ratios; do not trust your monitor.
- **Alignment and spacing** — consistent margins, one rhythm, no near-misses.
- **Broken images / embeds** — placeholder art still in place, missing files.
- **Direction** — in RTL: alignment, punctuation, numerals, mirrored layout,
  Latin fragments inside RTL lines.
- **Density rhythm** — several dense slides in a row with no relief.

## 3. Presenter rehearsal (manual, 5 minutes)

1. Serve the project; open the deck and the presenter console in two windows.
2. Walk the whole deck from the console: does each note match its slide?
3. Edit a note, revert it, edit another, export the set.
4. Start the timer, navigate around, confirm it keeps counting.
5. Drag the splitter, double-click it, reload — position restored?
6. Toggle the mirror off and on.
7. Close the deck window and reopen it: does the console recover?

## 4. Prototype (if enabled)

- Deck→prototype: navigating to each prototype slide lands the app on the right
  screen, with no visible reload when moving one step forward.
- Prototype→deck: a real click inside the app moves the deck exactly one step.
- Backwards navigation recovers cleanly.
- Stop the prototype's server and confirm the static fallbacks take over and the
  deck still tells the story.

## 5. Print / PDF

- One slide per page, correct size, no blank trailing page.
- Backgrounds and colors intact (Background graphics on, Margins none).
- Skipped slides omitted.
- Prototype slides show their static captures.
- Deck still comprehensible without narration — or notes exported with it.

## 6. Portability

- The project runs from its own directory with only Node installed.
- No dependency on the skill directory after scaffolding.
- No absolute paths anywhere in the project.
- Relative asset paths only; fonts self-hosted.
- Works in Chrome and Edge (the two the runtime targets).

## Common failures and their causes

| Symptom | Cause |
|---|---|
| Presenter stuck on "Open the deck first" | `channel` differs between windows, or the deck was opened from `file://` |
| Notes show "no speaker note" | note key does not match the slide's `data-id` |
| Mirror is blank | `files.deck` does not match the deck's filename |
| Prototype never appears | `features.prototype` off, no `data-screen`, or no `[data-prototype-frame]` anchor |
| Prototype flickers on every navigation | something other than the bridge is writing the requested screen — see the loop-prevention rule |
| Blank page in the PDF | a trailing skipped slide (handled by the runtime — check you did not override the print CSS) |
| Slide state resets when navigating away | something is unmounting slides; the runtime hides them, it never removes them |
| Two decks fighting over the presenter | two projects sharing a slug |
