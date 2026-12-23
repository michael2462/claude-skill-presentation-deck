/**
 * presentation.config.js — one place for everything that is specific to
 * THIS presentation. The deck, the presenter console, the prototype bridge
 * and the local server all read it.
 *
 * It is plain JS (not JSON) on purpose: it loads synchronously, works from
 * file:// as well as http://, needs no build step, and can carry comments.
 * Keep it JSON-shaped so tooling can rewrite it safely.
 */
window.PRESENTATION_CONFIG = {
  /* Identity ------------------------------------------------------- */
  title: "__TITLE__",
  slug: "__SLUG__",              // lowercase, hyphenated; namespaces derive from it
  id: "__ID__",                  // unique per presentation; keeps storage separate

  /* Language & direction ------------------------------------------- */
  lang: "__LANG__",              // e.g. "en", "he"
  dir: "__DIR__",                // "ltr" | "rtl"

  /* Canvas --------------------------------------------------------- */
  canvas: { width: __CANVAS_W__, height: __CANVAS_H__ },

  /* Files ---------------------------------------------------------- */
  files: {
    deck: "index.html",
    presenter: "presenter.html"
  },

  /* Cross-window namespaces (derived from the slug — keep unique) --- */
  channel: "__SLUG__-deck",          // BroadcastChannel name
  storagePrefix: "__SLUG__:",        // localStorage key prefix
  presenterWindowName: "__SLUG__-presenter",

  /* Features ------------------------------------------------------- */
  features: {
    thumbnailRail: true,     // left rail of slide thumbnails
    slideManagement: false,  // drag-reorder / skip / delete (rehearsal tool)
    liveEdit: false,         // press E to edit copy in the browser
    presenterMirror: true,   // live slide mirror in the presenter console
    prototype: false         // live prototype iframe on prototype slides
  },

  /* Interactive prototype (only used when features.prototype is true) */
  prototype: {
    path: "prototype/index.html",
    origin: "same-origin",   // or an explicit "https://host" for cross-origin
    screenParam: "screen",   // query param the prototype reads on load
    advance: true,           // single-step forward via message instead of reload
    reloadOnBackward: true,  // most prototypes cannot unwind; reload instead
    readyTimeoutMs: 6000,    // no handshake by then -> fall back to static images
    screens: {}              // optional { slideId: screenId } instead of data-screen
  },

  /* Presenter timer ------------------------------------------------ */
  timer: {
    mode: "elapsed",         // "elapsed" | "remaining"
    durationMinutes: 0       // set for countdown mode (0 disables it)
  },

  /* Print ---------------------------------------------------------- */
  print: {
    onePagePerSlide: true,
    includeSkipped: false
  }
};
