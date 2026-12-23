# Evaluations

Scenarios used to check that this skill produces working presentations, plus the
results of the runs performed when it was built. Re-run these after any change
to the template, the runtime or the scaffold.

## E1 — Neutral scaffold, all features on

**Scenario.** Scaffold a deck for a fictional B2B SaaS product with prototype,
live edit and slide management enabled; write 8–9 slides across title, problem,
insight, solution, product flow, live prototype, results, close; give every
slide a speaker note; apply a visual direction unrelated to any previous deck;
then run the full validator.

```bash
node scripts/scaffold.js --name "FlowGrid — Ops Workflow Platform" \
  --slug flowgrid-demo --dir ./flowgrid-demo \
  --prototype --live-edit --slide-management
node scripts/validate.js --dir ./flowgrid-demo --browser --screenshots ./shots
```

**Result (July 2026):** 78/78 checks passed. Screenshots reviewed slide by
slide: no overflow, clipping, overlap or broken wrapping; type above the
legibility floor; margins and scale consistent; prototype overlay aligned to its
anchor; presenter console showing correct note, next-slide strip and clean
mirror.

**Bugs this scenario caught** (all fixed):

1. The presenter's mirror rendered the deck's thumbnail rail and navigation
   overlay. Fixed by making `?mirror=1` suppress rail and overlay in
   `deck-stage.js`.
2. The prototype check timed out at 900ms on a loaded machine — a test-side
   timing issue, not a runtime one; the wait is now 1200ms and the failure
   detail prints the bridge state.
3. `.click()` on a prototype button was correctly ignored by the example
   prototype (`isTrusted === false`). The validator now dispatches a real mouse
   event through CDP, which is also what a real audience click does.

## E2 — RTL scaffold, defaults only

**Scenario.** Scaffold with `--lang he` (direction inferred as RTL), change
nothing else, and validate.

```bash
node scripts/scaffold.js --name "בדיקת כיווניות" --slug rtl-check --dir ./rtl-check --lang he
node scripts/validate.js --dir ./rtl-check --browser --screenshots ./shots-rtl
```

**Result (July 2026):** 66/66 checks passed. Layout mirrors from `dir="rtl"`
alone — text alignment, column order, thumbnail numbering and presenter splitter
direction all follow. Known cosmetic limitation: the thumbnail rail stays on the
left in RTL (it is tool chrome, not slide content).

## E3 — Prototype-off deck

**Covered inside E2** (defaults have `features.prototype: false`): the validator
asserts that no prototype iframe exists, no prototype code runs, and the deck
loads without console errors. Any deck without a prototype must produce zero
prototype-related output.

## E4 — Fresh scaffold, both feature paths

**Scenario.** Scaffold twice straight from the installed template — once with
`--prototype --live-edit --slide-management`, once with defaults — and validate
both without writing any content.

**Result (July 2026):** 77/77 and 65/65 checks passed. The defaults project
contains no prototype or live-edit files, no references to them, and no example
prototype slide; the full-feature project ships a working prototype slide out of
the box.

**Bug this scenario caught** (fixed): `--prototype` used to enable the feature
without giving the deck a slide that used it, and the unused runtime scripts
were linked regardless of flags. Feature-gated blocks in the template
(`PROTOTYPE-BLOCK`, `LIVE-EDIT-BLOCK`) plus file skipping in the scaffold now
keep a generated project free of anything its flags did not ask for.

## E5 — Namespace isolation

Two decks scaffolded with different slugs must not share a `BroadcastChannel` or
`localStorage` prefix. Checked statically by the validator (`channel` and
`storagePrefix` must not be the defaults) and structurally by the scaffold,
which derives both from the slug.

## What to add when extending the skill

- A scenario per new feature flag, asserting both the on and the off path.
- A visual pass — screenshots, read by eye — for anything that changes layout.
- A failure-path scenario for anything that touches the network or an iframe
  (turn it off, confirm the deck degrades gracefully).
