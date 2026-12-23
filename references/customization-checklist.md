# Customization checklist

Turning a written visual direction into a working deck. Work top to bottom;
each step assumes the one above is settled.

## 0. Before touching CSS

- [ ] Storyboard exists and holds together.
- [ ] Visual direction written (objective, tone, color, type, grid, imagery,
      screenshots, diagrams, data viz, motion, accessibility constraints).
- [ ] Brand system located and read, if one exists. If not, say explicitly in
      your handoff that the direction is a proposal.
- [ ] Room and format known: bright or dark, projector or screen share, PDF or
      not, LTR or RTL.

## 1. Project setup

- [ ] Scaffolded into the user's chosen directory (never edit the installed
      template).
- [ ] Slug is distinctive → `channel` and `storagePrefix` are unique.
- [ ] `lang` / `dir` correct; canvas size matches the venue (16:9 unless told
      otherwise).
- [ ] Feature flags set: prototype, live edit, slide management, mirror.
- [ ] `timer.durationMinutes` set if the talk is time-boxed.

## 2. Theme tokens (`styles/theme.css`)

Color

- [ ] `--color-bg` / `--color-bg-alt` chosen for the room (light ground in a lit
      room; a dark-but-not-pure-black ground in a dark one).
- [ ] `--color-ink`, `--color-ink-muted`, `--color-ink-subtle` form a real
      three-step hierarchy, all ≥4.5:1 on their grounds (≥3:1 for ≥24px).
- [ ] `--color-accent` means something (the thing you want looked at) and is
      not used for decoration.
- [ ] `--color-rule`, surfaces and shadows tuned to the ground.
- [ ] `--series-*` set for data viz: ordered, distinguishable without hue
      alone, with `--series-muted` for context.
- [ ] Dark-mode block updated or deleted — do not ship a half-themed variant.

Typography

- [ ] `--font-display` / `--font-body` replaced; ≤2 families; even stroke
      weight; real script coverage for the deck's language.
- [ ] Web fonts self-hosted in `assets/` (a conference network is not a
      dependency you want) and preloaded in `index.html`.
- [ ] Scale adjusted proportionally; `--text-caption` never below 24px on a
      1920-wide canvas.
- [ ] `--measure` / `--measure-body` give 20–30ch headlines, 45–60ch body.
- [ ] Leading and tracking set for the chosen faces, not left at defaults that
      suited the old ones.

Space and surface

- [ ] `--slide-margin-x/y` set; check nothing important sits outside them.
- [ ] Spacing steps kept on one rhythm (the default is 8px-based).
- [ ] `--radius-*`, `--border-width`, shadows expressing the direction (crisp
      and flat, or soft and layered — pick one).
- [ ] `--duration-*` / `--easing` set; motion stays short and purposeful.

Runtime chrome

- [ ] `--deck-letterbox` matches the projection environment (usually near-black).
- [ ] `--deck-canvas-bg` matches the slide ground so scaling never flashes.
- [ ] `--deck-ui-accent` legible against the rail.

## 3. Slides

- [ ] Every slide: `data-id`, `data-label`, and `data-section` where the deck
      has sections.
- [ ] Layout primitives composed from `layouts.css`; anything bespoke lives in
      `custom.css`, not in the primitives.
- [ ] Slide type varies with the narrative — dividers, statements, splits,
      metrics, full-bleed used deliberately.
- [ ] Titles state meaning, not topic.
- [ ] Images at ≥2× displayed size, with real `alt` text; aspect ratios intact.
- [ ] Screenshots cropped or focus-highlighted, never a raw full UI.
- [ ] Charts carry their takeaway in the title and label series directly.

## 4. Notes

- [ ] `content/notes.js` has an entry for **every** slide id.
- [ ] Notes are what you will say: opening line, transition, numbers with their
      baseline, expected question, timing cue.
- [ ] No note depends on being read verbatim off the screen.

## 5. Prototype (if enabled)

- [ ] `data-screen` on the right slides; screens ordered by slide order.
- [ ] `[data-prototype-frame]` anchors sized to the app's aspect ratio.
- [ ] Static fallback image present in every anchor.
- [ ] The app implements the contract (`interactive-prototype-contract.md`).
- [ ] Failure path rehearsed with the prototype offline.

## 6. Print

- [ ] PDF generated and opened: one slide per page, backgrounds intact, nothing
      clipped, prototype slides showing captures.
- [ ] If the deck needs narration to make sense, notes exported alongside it.

## 7. Handoff

- [ ] `README.md` start commands verified on the user's platform.
- [ ] `validate.js --browser` run and reported honestly.
- [ ] Screenshots reviewed slide by slide.
- [ ] Anything you assumed (audience, duration, palette) stated explicitly so
      the user can redirect it.
