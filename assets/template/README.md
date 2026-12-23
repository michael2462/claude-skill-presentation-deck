# __TITLE__

A browser-based presentation: a slide stage plus a presenter console, no build
step and no framework. Everything runs from these files.

## Run it

```
node scripts/serve.js          # http://localhost:8000/
```

Windows: double-click `scripts/start.bat` (starts the server and opens both
windows). macOS/Linux: `sh scripts/start.sh`.

| Window | URL | Put it on |
|---|---|---|
| Deck | `http://localhost:8000/` | the projector / shared screen |
| Presenter console | `http://localhost:8000/presenter.html` | your laptop |

The two windows sync over a `BroadcastChannel`; they must be same-origin (both
served from the same local server), but nothing goes over the network.

## Keyboard

**Deck** — `←` `→` `Space` `PgUp` `PgDn` navigate · `Home` `End` jump ·
`1`–`9` go to slide · `R` reset · `E` toggle live edit (if enabled)

**Presenter** — same navigation keys (forwarded to the deck) · `T` start/pause
timer · `M` toggle mirror · `[` `]` resize the split · double-click the divider
to reset it

## Files

```
index.html               the deck: one <section> per slide
presenter.html           the presenter console
presentation.config.js   title, slug, canvas, namespaces, feature flags
content/notes.js         speaker notes, keyed by slide id
runtime/                 deck engine, presenter sync, live edit, prototype bridge
styles/theme.css         design tokens — the file to edit for a new look
styles/layouts.css       structural slide primitives
styles/custom.css        this presentation's own styles
assets/                  images, fonts, video
prototype/               optional interactive prototype (see below)
scripts/serve.js         local static server
```

## Authoring slides

```html
<section class="slide slide--center" data-id="cover" data-label="Title" data-section="Open">
  <h1 class="title-xl">…</h1>
</section>
```

- `data-id` — stable key; speaker notes and session state hang off it
- `data-label` — shown in the thumbnail rail and presenter console
- `data-section` — optional grouping shown in the presenter console

Slides stay mounted while inactive, so videos, forms and iframes keep their
state when you navigate away and back.

Add the note in `content/notes.js` under the same `data-id`.

## Print / PDF

`Ctrl/Cmd+P` → Destination **Save as PDF** → Margins **None** → Background
graphics **on**. One slide per page at the canvas size.

## Interactive prototype (optional)

Set `features.prototype: true` in `presentation.config.js`, give the slides
that host it `data-screen="…"`, and put a `[data-prototype-frame]` element on
those slides with a static fallback image inside. `prototype/index.html` is a
working example of the message contract; swap in your real app.

With the flag off, no iframe is created and prototype slides simply show their
fallback image.

## Feature flags

`presentation.config.js` → `features`:

| Flag | Effect |
|---|---|
| `thumbnailRail` | left rail of slide thumbnails |
| `slideManagement` | drag-reorder / skip / delete during rehearsal (session only) |
| `liveEdit` | press `E` to fix copy in the browser |
| `presenterMirror` | live slide mirror in the presenter console |
| `prototype` | live prototype iframe on prototype slides |

Session changes (reordering, skipping) live in `localStorage` under this
presentation's own prefix — the source files are never modified.
