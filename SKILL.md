---
name: customized-presentation-deck
description: Use when creating or reworking a presentation that runs in a browser — an HTML or interactive presentation, a product or UX case-study deck, a pitch deck, a workshop deck, a deck with speaker notes, a presenter console on a second screen, or a deck that embeds a live product prototype. Also use when asked to restyle, extend, print/PDF or validate a deck built from this system.
---

# Customized Presentation Deck

## Overview

Builds a self-contained, dependency-free presentation project: a **stage**
(fullscreen slides on a fixed, auto-scaled canvas) plus a **presenter console**
(speaker notes, live mirror, timer, navigation) in a second window, synced over
a `BroadcastChannel`. Optional: a live prototype embedded in slides, in-browser
copy editing, rehearsal slide management, print-to-PDF.

Two things are kept strictly apart:

- **The methodology** — hierarchy, narrative, legibility, pacing, accessibility,
  quality control. Constant across every presentation. See
  `references/presentation-design-guidelines.md`.
- **The visual direction** — palette, type, grid feel, imagery, motion. Designed
  fresh for *each* presentation from its topic, audience, brand and setting.
  The template ships a neutral default precisely so it gets replaced.

Never reuse a previous presentation's look because it exists. Derive a new one.

Invoke directly with `/customized-presentation-deck`, or let it trigger from a request to
build slides, a deck, or a presenter view.

## When to use

- "Build me a presentation / deck / slides" (browser-based, HTML, interactive)
- Product review, UX case study, pitch, workshop, teaching deck
- A deck needing speaker notes or a presenter view on a second screen
- A deck that must demo a live prototype inside a slide
- Restyling, extending or QA-ing a deck already built from this template

**Not for**: PowerPoint/Keynote/Google Slides files, Reveal.js/Slidev/MDX
pipelines, or writing slide copy with no artifact to build.

## Workflow

Follow these phases in order. Do not start styling before the storyboard holds.

### 1. Discovery — ask only what changes the result

Establish, from what the user said or from the materials they gave you:
audience · objective and the response you want · setting (live, self-guided or
both) · duration · whether it must also work as a PDF · language and text
direction · brand or design system, if any · whether a live prototype is needed.

**Inspect the source materials before inventing content.** If the user pointed
at a repo, doc, research file, product or Figma, read it first. Ask only about
decisions you cannot infer; take sensible defaults for the rest (16:9 1920×1080
canvas, LTR, presenter console on, slide management off).

### 2. Storyboard — before any styling

Write the storyboard in the chat or a scratch file: core message in one
sentence, then a slide-by-slide list with each slide's *purpose* and the number
of minutes it holds. Cut slides that do not advance the argument. Roughly one
slide per 1–2 minutes of talk for a narrated deck; denser only for self-guided.
See "Narrative structure" in the guidelines.

### 3. Visual direction — written, then built

Produce a short spec — objective, tone, color approach, typography, grid and
spacing, image/screenshot/diagram treatment, data-viz approach, motion,
accessibility constraints — derived from *this* presentation's context. Use the
user's brand system when there is one; otherwise design a professional neutral
direction that fits the topic. Then express it in `styles/theme.css` tokens.
Checklist: `references/customization-checklist.md`.

### 4. Scaffold — copy the template, never edit the master

```bash
node ~/.claude/skills/customized-presentation-deck/scripts/scaffold.js \
  --name "Deck title" --dir <project-dir> [--slug my-deck] \
  [--lang he --text-dir rtl] [--canvas 1920x1080] \
  [--prototype] [--live-edit] [--slide-management]
```

Creates the project in the user's chosen directory with namespaces derived from
the slug. **Never modify files under `~/.claude/skills/customized-presentation-deck/assets/template/`**
while building a presentation — that is the master copy for every future deck.

### 5. Build

Slides in `index.html` (one `<section>` per slide, `data-id` + `data-label` +
optional `data-section`), notes in `content/notes.js` keyed by `data-id`,
tokens in `styles/theme.css`, presentation-specific CSS in `styles/custom.css`.
Layout primitives are in `styles/layouts.css` — compose them; add new classes in
`custom.css` rather than editing the primitives.

Every slide gets a speaker note. Prototype slides get `data-screen` plus a
`[data-prototype-frame]` anchor containing a static fallback image.

Architecture and the full markup contract: `references/architecture.md`.
Prototype integration: `references/interactive-prototype-contract.md`.
Presenter behaviour: `references/presenter-system.md`.

### 6. Validate — in a real browser, not by reading code

```bash
node ~/.claude/skills/customized-presentation-deck/scripts/validate.js --dir <project-dir> --browser \
  --screenshots <dir>
```

Runs static checks (config, references, slide ids, note coverage, placeholders,
absolute paths) and, with `--browser`, a live suite in headless Chrome: scaling
and letterboxing, every keyboard shortcut, thumbnails, presenter sync both ways,
note editing and persistence, timer, mirror, splitter, prototype sync, print
pagination and console errors.

Then **look at the screenshots** — the validator cannot see weak hierarchy,
clipping or bad line breaks. Walk `references/quality-assurance.md` before
telling the user it is done. Report what you actually ran.

## Running a generated deck

```bash
cd <project-dir> && node scripts/serve.js     # http://localhost:8000/
```

Deck on the projector, `http://localhost:8000/presenter.html` on the laptop.
Print/PDF: `Ctrl/Cmd+P` → Save as PDF → Margins None → Background graphics on.

## Reference files

| File | Read it when |
|---|---|
| `references/presentation-design-guidelines.md` | Storyboarding, hierarchy, type, grid, data-viz, accessibility — the methodology |
| `references/architecture.md` | Wiring a deck: file roles, markup contract, config, events, API |
| `references/presenter-system.md` | Presenter console, sync protocol, notes, mirror, splitter, timer |
| `references/interactive-prototype-contract.md` | Embedding or adapting a live prototype |
| `references/customization-checklist.md` | Turning a visual direction into theme tokens |
| `references/quality-assurance.md` | Pre-delivery checks, functional and visual |
| `references/presentation-research-sources.md` | Where the guidance comes from |

## Common mistakes

- **Styling before the storyboard.** Produces pretty slides that argue nothing.
- **Reusing the last deck's look.** Each presentation earns its own direction.
- **Editing the installed template.** Copy first; the master serves every deck.
- **Namespace collisions.** Two decks sharing a `channel`/`storagePrefix` will
  fight over the presenter and each other's stored edits. The slug prevents it.
- **Notes in slide markup.** Notes live in `content/notes.js` and never render.
- **Type below the floor.** Nothing under ~24px on a 1920-wide canvas.
- **Claiming completion without running the deck.** Serve it, click through it,
  read the console, look at the slides.
