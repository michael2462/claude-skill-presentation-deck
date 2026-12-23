# Presentation design guidelines

How to approach designing a presentation, independent of any one project's
look. These are the constants. The variable — palette, type, imagery, mood —
is decided per presentation (see *Visual direction* at the end, and
`customization-checklist.md`).

Sources behind this document: `presentation-research-sources.md`.

---

## 1. Strategy: decide these before opening the deck

| Question | Why it changes the deck |
|---|---|
| Who is in the room? | Sets vocabulary, evidence standard, how much context is needed |
| What must they *do* after? | A deck that asks for nothing is a document |
| Live, self-guided, or both? | Live decks carry less text; self-guided decks must stand alone |
| How long? | Slide count follows minutes, not the other way round |
| Must it survive as a PDF? | If yes, every slide must be readable without narration |
| What is the setting? | Bright room → dark text on light; dark room → light on dark |
| Language and direction? | RTL affects layout, punctuation, numerals, iconography |

Write the **core message as one sentence**: your point of view plus what is at
stake for this audience if they accept or reject it. Everything in the deck
either supports that sentence or comes out. If you cannot write the sentence,
you do not have a presentation yet — you have material.

A live talk and a document are different artifacts. When one deck must be both,
design the slides for the room and put the density in speaker notes or a
separate appendix, not in 18px body text nobody can read from row eight.

---

## 2. Narrative structure

**Storyboard before styling.** A list of slide purposes ("prove the problem is
expensive", "show the mechanism", "make the ask") is cheap to rearrange; a
styled deck is not.

Structure that reliably works:

1. **Open on the stake**, not the agenda. Why this, why now, why them.
2. **Establish what is** — the current reality, in the audience's own terms.
3. **Show what could be** — and keep alternating between the two. The tension
   between the status quo and the alternative is what carries attention through
   the middle of a talk.
4. **Land the change** — the decision, the ask, the next step, time-bound.

Practical constraints:

- Roughly **one slide per 1–2 minutes** of narrated talk. Ten minutes is not
  thirty slides. Self-guided decks can go denser because the reader sets pace.
- **Section dividers** are load-bearing: they tell the audience a gear changed.
  Use them deliberately, not decoratively — a divider every third slide stops
  meaning anything.
- Every slide should follow from the previous one. If you cannot say the
  transition sentence out loud, the order is wrong.
- **Cut ruthlessly.** A slide that only exists because the work was done is a
  slide that costs you attention you need later.

---

## 3. Slide hierarchy

- **One idea per slide.** If the title needs "and", it is two slides.
- **One dominant element.** The eye needs a place to land first — the biggest
  type, the strongest contrast, or the only image. When everything is equally
  weighted, nothing is read.
- **Titles carry meaning, not topic.** "Handoffs cost 6 hours a week" beats
  "Handoff analysis". A reader skimming only the titles should get the argument.
- **Separate primary from secondary** by size, weight, color and position — not
  by boxes around everything.
- **Say it once.** If you will say the sentence out loud, the slide needs the
  phrase, not the sentence.
- Delete decoration that competes: gradients behind text, drop shadows on
  everything, icons that repeat the words next to them.

---

## 4. Typography

The deck template ships a type scale in `theme.css`; keep its shape even when
you replace the fonts.

- **Legibility floor.** On a 1920×1080 canvas, ~22px is the smallest text a
  viewer eight screen-heights back can read; the template floors captions at
  24px. Body text 28–34px, headlines 68–130px. Never solve overflow by dropping
  below the floor — cut words instead.
- **One scale, applied consistently.** Resizing type per slide to make things
  fit destroys the hierarchy the audience is using to navigate.
- **Two typefaces maximum** (often one, with weights). Choose faces with even
  stroke weight; hairline weights disappear on projectors, which soften edges
  and lose contrast.
- **Line length**: 45–60 characters for body, ~20–30 for headlines. Long
  measures at large sizes are unreadable across a room.
- **Line height** 1.1–1.25 for display, 1.4–1.55 for body.
- **Avoid all-caps for anything longer than a label.**
- **Numerals**: use tabular figures in tables and metric rows so digits align.
- **Hebrew/Arabic/RTL**: set `dir="rtl"` on `<html>` (not in CSS); use logical
  CSS properties so layout mirrors automatically; check that Latin fragments,
  numerals, punctuation and parentheses sit correctly inside RTL lines; pick a
  face with a real Hebrew/Arabic cut rather than relying on fallback; expect
  different optical sizes — Hebrew often needs slightly more leading and looks
  larger at the same nominal size.

---

## 5. Layout and grid

- Work to a **consistent grid** (the template assumes a 12-column field with
  8px spacing steps) and a **safe margin** nothing important crosses. The
  template's default margins are 128px × 96px on a 1920×1080 canvas.
- **Space is structural.** Grouping by proximity does the work that boxes and
  rules are usually asked to do. Empty area is not wasted area.
- **Align intentionally.** Two near-alignments read as a mistake; one deliberate
  alignment reads as design.
- **Do not fill the frame.** A slide at 60% density reads faster than one at
  95%, and projects better.
- **Prevent edge collisions**: full-bleed images excepted, keep content inside
  the margin; on 4:3 projectors a 16:9 deck loses the edges.
- Consistency comes from **shared rules**, not identical slides. Same margins,
  same scale, same alignment logic — different compositions.

---

## 6. Visual rhythm

- **Mix slide types.** Text-and-visual, statement, section divider, full-bleed,
  metric row, quote, diagram. A deck of nine identical card grids reads as one
  long slide.
- **Alternate density.** Put a sparse, single-sentence slide after a dense one.
  It gives the audience a beat to catch up and gives the sparse slide weight.
- **Full-bleed and giant statements are punctuation.** Effective because they
  are rare.
- Recurring layouts are fine — recurring *identical* compositions are not.

---

## 7. Images, screenshots and diagrams

- Include a visual only when it makes something clearer or truer. Decorative
  stock photography costs attention and buys nothing.
- Use assets at **2× the displayed size** where possible; upscaled screenshots
  look careless on a large screen.
- **Crop with intent.** Show the part of the picture the sentence is about.
- **Product screenshots**: never drop a whole complex UI on a slide and talk
  over it. Crop to the region, or dim the rest and highlight the region (the
  template's `.screenshot__focus` does this). Label what the viewer should see.
- **Preserve aspect ratios.** Distorted screenshots are read as sloppiness about
  the product itself.
- **Diagrams**: one direction of flow, consistent shapes with consistent
  meaning, labels on the elements rather than in a legend, no more than ~7
  nodes on a slide meant to be understood in 20 seconds.
- Provide a caption whenever the image needs context that the narration will
  not carry into the PDF.

---

## 8. Product and UX case-study presentations

- Frame decisions against a **user or business need**, not against the artifacts
  you produced. "We ran a diary study" is not a finding.
- **Show flows, not isolated screens.** A decision is legible in sequence.
- Be explicit about **what changed and why** — before/after, with the constraint
  that forced the choice.
- **Separate evidence from interpretation.** Say what you observed, then what
  you concluded. Audiences trust the conclusion more when the seam is visible.
- Show the messy middle *selectively*: the dead end that taught you something
  earns a slide; the other eleven do not.
- **Prototypes are narrative devices.** Enter the demo with a question the demo
  answers, and leave with the answer stated.
- **Always prepare fallback media** for a live demo: the template shows a static
  capture automatically if the prototype fails to load. Rehearse that path.
- A case study is an argument, not a portfolio gallery.

---

## 9. Data visualization

- **Pick the chart from the question**: change over time → line; comparison of
  categories → bar (bars beat pies for anything but a rough two-part split);
  relationship → scatter; distribution → histogram/box; part-to-whole over time
  → stacked area, used sparingly.
- **State the takeaway in the title.** "Handoff time fell 38% after rollout"
  tells the audience what to look for; "Handoff time" makes them work it out.
- **Label directly** on the series instead of forcing a legend round-trip.
- Remove everything that is not data or navigation: gridline clutter, 3D,
  drop shadows, redundant axis labels.
- **Do not truncate a bar-chart axis** at anything but zero; for line charts,
  make a non-zero baseline obvious.
- Keep scales consistent across slides that will be compared.
- **Limit categorical colors** to ~5, and make the comparison you care about the
  only saturated element; everything else can be neutral.
- Never paste a dense analytics dashboard onto a slide. Extract the one view
  that supports the point and cite where it came from.

---

## 10. Accessibility

- **Contrast**: at least 4.5:1 for body text, 3:1 for large text (≥24px, or
  ≥18.5px bold) and for meaningful graphics and UI edges. Check the actual
  values; do not eyeball them.
- **Never carry meaning in color alone.** Add labels, shape, position or
  ordering — a red/green chart is unreadable for a common form of color
  blindness and dies on a washed-out projector.
- **Respect `prefers-reduced-motion`.** The template already disables
  transitions under it; anything you add must too.
- **Keyboard**: navigation works without a mouse, focus states are visible,
  nothing traps focus (check embedded iframes especially).
- **Semantic HTML**: real headings, lists and `alt` text — this is what makes
  the deck comprehensible when exported or read with assistive tech.
- **Room realities count as accessibility**: bright room → dark type on light
  ground; dark room → light type on a dark, non-pure-black ground; avoid
  vibrating color pairs and thin strokes.
- Describe visual content aloud in the talk, and make sure printed slides still
  make sense without the narration.
- No flashing or strobing content.

---

## 11. Motion

- Motion earns its place when it **explains a relationship**: a state changing,
  a part relating to a whole, a sequence unfolding.
- Transitions should be short (~150–250ms) and predictable. Slide-to-slide
  changes in this template are instantaneous by design — the audience's
  attention should move, not the pixels.
- Never gate navigation on an animation finishing.
- No entrance animation on text the audience is waiting to read.
- Under `prefers-reduced-motion`, everything still works and nothing moves.

---

## 12. Speaker notes

Notes are what you will *say*, not a transcript of the slide:

- The opening line for the slide, in words.
- The transition into the next slide.
- Numbers you must not misquote, with their baseline.
- The question you expect here, and the answer.
- Cues: where to pause, what to click, what to skip if you are behind.

Every slide gets a note, including dividers ("let them settle, two beats"). The
presenter console keeps notes editable during rehearsal and can export the
edited set back to you.

---

## 13. Printing and PDF export

- Assume any deck may be forwarded. Check the PDF: one slide per page, nothing
  clipped, backgrounds intact, prototype slides showing their static capture.
- If the deck's argument depends on narration, ship the notes with it — the
  presenter console exports them as Markdown.
- Light backgrounds print better and cost the recipient less ink; if the deck is
  dark, verify that "background graphics" is on when producing the PDF.

---

## 14. Quality control

Before delivery, check every slide for: text overflow · clipping · overlapping
elements · broken wrapping (orphans, a single word on the last line of a
headline) · text below the legibility floor · weak or absent hierarchy ·
inconsistent margins and type · broken images and embeds · missing notes ·
keyboard traps · slide order · print rendering · RTL/LTR correctness · presenter
sync. The runnable version of this list is `quality-assurance.md`.

---

## Visual direction (the variable half)

For each presentation, write a short spec before touching CSS:

1. **Objective and tone** in one line ("credible and calm, engineering-led").
2. **Color**: ground, ink, one accent that means something, states, data series.
   Decide light vs dark from the room, then verify contrast.
3. **Typography**: display and body face, the scale, what the eyebrow/caption
   roles look like.
4. **Grid and spacing**: margins, columns, the rhythm step.
5. **Imagery**: photography vs illustration vs product UI; crop and treatment.
6. **Screenshots**: framed, cropped, or highlighted-in-context.
7. **Diagrams**: line weight, corner language, label placement.
8. **Data viz**: series colors, label style, gridline treatment.
9. **Motion**: what moves, if anything.
10. **Accessibility constraints**: contrast targets, minimum sizes, RTL needs.

Derive it from the topic, audience, brand, source materials, emotional tone,
setting and language. When the user has a design system, use it. When they do
not, design a professional neutral direction that suits the subject — and note
explicitly that it is a proposal they can redirect.

Then translate the spec into `styles/theme.css` tokens and, only where the spec
needs something structural the primitives do not cover, into `styles/custom.css`.
