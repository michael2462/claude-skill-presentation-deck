# Architecture

What a scaffolded presentation project contains, how the pieces talk to each
other, and the contracts you must respect when authoring slides.

```
presentation-project/
├── index.html                 the deck — one <section> per slide
├── presenter.html             the presenter console (second window)
├── presentation.config.js     identity, canvas, namespaces, feature flags
├── content/notes.js           speaker notes, keyed by slide id
├── runtime/
│   ├── deck-stage.js          <deck-stage> engine: canvas, nav, rail, print
│   ├── presenter-sync.js      deck side of the presenter link
│   ├── presenter-console.js   presenter side (notes, timer, mirror, splitter)
│   ├── live-edit.js           optional in-browser copy editing
│   └── prototype-bridge.js    optional live prototype integration
├── styles/
│   ├── theme.css              design tokens — the file a new deck rewrites
│   ├── reset.css              minimal reset + reduced-motion
│   ├── layouts.css            structural slide primitives
│   ├── runtime.css            page-level styles the runtime needs
│   ├── presenter.css          presenter console (its own token set)
│   ├── live-edit.css          edit-mode chrome
│   ├── print.css              print / PDF
│   └── custom.css             this presentation's own styles
├── assets/                    images, fonts, video
├── prototype/                 optional embedded app (only with --prototype)
├── scripts/serve.js           zero-dependency static server
└── README.md
```

Nothing is bundled, transpiled or installed. The only requirement is a static
server, because browsers block iframes and module loading over `file://`.

---

## Configuration

`presentation.config.js` assigns `window.PRESENTATION_CONFIG` and loads before
everything else, in both windows. It is plain JS rather than JSON so it loads
synchronously without a fetch and can carry comments; keep it JSON-shaped.

| Key | Purpose |
|---|---|
| `title`, `slug`, `id` | identity; the slug generates the namespaces |
| `lang`, `dir` | mirrored onto `<html>` by the scaffold |
| `canvas.width/height` | design size; also the `@page` size when printing |
| `files.deck`, `files.presenter` | filenames the presenter/mirror resolve |
| `channel` | `BroadcastChannel` name — must be unique per presentation |
| `storagePrefix` | `localStorage` prefix for every stored value |
| `presenterWindowName` | window name when opening the console |
| `features.*` | `thumbnailRail`, `slideManagement`, `liveEdit`, `presenterMirror`, `prototype` |
| `prototype.*` | path, origin, screen param, advance/reload behaviour, timeouts, explicit screen map |
| `timer.*` | elapsed vs remaining, target duration |
| `print.*` | one-page-per-slide, whether skipped slides print |

Two decks open at once with the same `channel` would drive each other. The
scaffold derives `channel` and `storagePrefix` from the slug so that cannot
happen accidentally.

---

## Slide markup contract

```html
<deck-stage id="deck" width="1920" height="1080">
  <section class="slide slide--center"
           data-id="cover"           <!-- stable key: notes, session state -->
           data-label="Title"        <!-- rail + presenter console -->
           data-section="Open"       <!-- optional grouping -->
           data-screen="step-one">   <!-- only on prototype slides -->
    …
  </section>
</deck-stage>
```

- Every **direct child** of `<deck-stage>` is a slide, whatever its tag.
- Missing `data-label` is inferred from the first heading; missing `data-id` is
  generated — but both should be authored, because ids bind notes and labels are
  what the speaker sees.
- Slides are **hidden, never unmounted**: inactive slides keep `visibility:
  hidden; opacity: 0`, so videos, forms, iframes and any component state survive
  navigation.

## Canvas and scaling

The canvas is a fixed pixel design surface (default 1920×1080). `deck-stage`
scales it with `transform: scale()` to the largest size that fits the viewport,
centred, with letterbox bars in `--deck-letterbox`. Authoring therefore happens
in fixed pixels — no responsive breakpoints, no reflow surprises between your
screen and the projector.

`noscale` renders 1:1 (used by capture tooling). `no-rail` suppresses the rail.
`?mirror=1` puts the deck in follower mode: no rail, no overlay, no broadcasts.

## Events and API

```js
const deck = document.querySelector('deck-stage');

deck.addEventListener('slidechange', (e) => {
  e.detail.index, e.detail.previousIndex, e.detail.total,
  e.detail.slide, e.detail.previousSlide,
  e.detail.reason        // 'init' | 'keyboard' | 'click' | 'tap' | 'api' | 'mutation'
});

deck.addEventListener('deckchange', (e) => {
  e.detail.action        // 'move' | 'skip' | 'unskip' | 'delete' | 'reset-order'
});

deck.next(); deck.prev(); deck.goTo(i); deck.reset();
deck.getCurrentSlide(); deck.getSlideCount();
deck.getSlideKey(i); deck.getSlideLabel(i); deck.getSection(i);
deck.isSkipped(i); deck.resetOrder();
deck.index; deck.length; deck.slides;
```

`reason` matters when integrating: a sync layer can tell user navigation from
its own programmatic calls and avoid feedback loops.

## Keyboard

`←` `→` `Space` `PgUp` `PgDn` navigate · `Home` `End` jump · `1`–`9` go to slide
· `R` reset · `E` toggle live edit (when enabled) · `Esc` closes menus/dialogs.
Keys are ignored while typing in an input or contenteditable, so live editing
and note editing never fight navigation.

## Thumbnail rail

Left column of lazily-cloned thumbnails (an `IntersectionObserver`
materialises a clone only when it approaches the viewport; document CSS is
snapshotted into a constructable stylesheet each thumbnail's shadow root
adopts, with `:root`/`html` selectors rewritten to `:host` so tokens still
apply). Click or `↑`/`↓` to navigate, drag the right edge to resize (persisted),
and — when `features.slideManagement` is on — drag to reorder, right-click for
skip / move / delete / reset order.

Slide-management changes are **session state**: they are stored in
`localStorage` under the presentation's prefix and never touch the source file.
"Reset slide order" restores the authored sequence and clears every skip.

## Print

`deck-stage` injects an `@page` rule sized from the canvas and lays slides out
in document flow for print, one per page, with all chrome hidden and skipped
slides omitted (including their page breaks). `Ctrl/Cmd+P` → Save as PDF →
Margins None → Background graphics on.

## Feature flags in practice

| Flag | Default | Turn on when |
|---|---|---|
| `thumbnailRail` | on | almost always; turn off for kiosk/embedded use |
| `slideManagement` | off | rehearsing a deck you will re-cut on the fly |
| `liveEdit` | off | copy is still moving, or you rehearse with a client |
| `presenterMirror` | on | you present from a laptop and cannot see the stage |
| `prototype` | off | a slide must host a live application |

With a flag off, the corresponding code path returns immediately: no iframe, no
listeners, no chrome. Deleting the unused runtime file from `index.html` is
safe if you want a leaner project.
