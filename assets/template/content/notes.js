/**
 * notes.js — speaker notes, kept out of the slide markup.
 *
 * Keys are slide `data-id` values from index.html. Keying by id (rather
 * than by position) means reordering slides never detaches a note.
 * An array is also accepted, in which case notes are matched by position.
 *
 * Notes are read by runtime/presenter-sync.js and shown in the presenter
 * console. They never render on a slide.
 *
 * Write notes as what you will SAY, not as a transcript of the slide:
 * the opening line, the transition into the next slide, the number you
 * must not misquote, and the question you expect.
 */
window.DECK_NOTES = {
  "cover": "Open with the stake, not the agenda. One sentence on why this matters to this room, today.",
  "section-01": "Signal the shift. Two beats of silence here is fine — let people settle.",
  "problem": "State the problem in the audience's words. Point at the one thing in the image; don't narrate the whole picture.",
  "insight": "This is the line to slow down for. Say it, pause, then give the evidence.",
  "approach": "Walk the three moves left to right. Keep to one sentence each — detail lives in the appendix.",
  /* PROTOTYPE-BLOCK:START (removed by the scaffold unless --prototype) */
  "prototype-demo": "Say the question the demo answers before clicking anything. Drive it from the deck; if it fails, keep talking — the static capture is already on screen.",
  /* PROTOTYPE-BLOCK:END */
  "results": "Give the baseline before the number, or the number means nothing. Name the period.",
  "close": "Make the ask explicit and time-bound. Then stop talking."
};
