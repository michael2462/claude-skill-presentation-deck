# Interactive prototype contract

How a slide can host a live application — and why the rules below are what keep
a live demo from derailing a talk.

Enabled with `features.prototype: true`. With the flag off, `prototype-bridge.js`
returns immediately: no iframe, no listeners, no controls, and prototype slides
show their static image.

## The one rule that matters

**The deck is the source of truth for where you are in the story.** The
prototype may report anything it likes, but only one message — a *trusted user
interaction* — is allowed to move the deck. Everything else the prototype says
is observational. Without that asymmetry, a prototype that auto-advances, boots,
re-renders or fires a timer will start driving the presentation, and the two
sides will push each other in a loop.

## Markup

```html
<section data-id="flow-intake" data-label="Intake" data-screen="step-one">
  <div class="prototype-frame" data-prototype-frame
       style="--prototype-w: 780px; --prototype-h: 520px">
    <img class="prototype-fallback" src="assets/step-one.png" alt="Intake screen">
  </div>
</section>
```

- `data-screen` may sit on the slide or on any element inside it. Alternatively
  map slide ids to screens in `config.prototype.screens`.
- Slides in DOM order define the prototype's step order, so reordering slides
  reorders the flow — no indices are hard-coded anywhere.
- The `[data-prototype-frame]` box is the anchor: one shared iframe is
  positioned over the active slide's anchor. It is `position: fixed` and outside
  the scaled canvas, so the app renders at true device resolution instead of
  being scaled up.
- The fallback image inside the anchor is what shows when the prototype is
  disabled, mirrored, degraded or printed. **Always ship one.**

## Message protocol

Deck → prototype (`postMessage`):

```js
{ type: 'deck:navigate', screen: 'step-two', direction: 'next' | 'jump' }
{ type: 'deck:reset' }
{ type: 'deck:request-state' }
```

Prototype → deck:

```js
{ type: 'prototype:ready',           screen }              // handshake
{ type: 'prototype:state',           screen }              // passive report
{ type: 'prototype:user-navigation', screen }              // trusted click only
{ type: 'prototype:error',           screen, reason }      // cannot comply
```

Rules for the prototype side:

1. Emit `prototype:user-navigation` **only** from a real user interaction —
   gate on `event.isTrusted`. Programmatic navigation (in response to
   `deck:navigate`) reports `prototype:state` instead.
2. Never navigate the parent directly. Post a message and let the deck decide.
3. If a requested screen is impossible, say so with `prototype:error` rather
   than guessing. The deck will reload you at the right screen.
4. Read the initial screen from the query parameter (`?screen=…`, name
   configurable) so a reload lands in the right place.

`prototype/index.html` in a scaffolded project is a working example of exactly
this contract, in ~60 lines of vanilla JS. Replace its screens and rendering;
keep its messaging block.

## Navigation strategy

`goToScreen(screen)` on the deck side:

| Situation | Action |
|---|---|
| Same screen already requested | no-op (idempotent) |
| Unknown screen | no-op — never guess a fallback screen |
| First time | load the iframe at `?screen=…` |
| Exactly one step forward | `deck:navigate` with `direction: 'next'` — no reload, state preserved |
| Multi-step jump or backwards | reload the iframe at the target (most apps cannot unwind) |

Slide → prototype sync is debounced (180ms by default) so holding the arrow key
does not reload the app once per intermediate slide — only the slide you land on
counts. Set `prototype.reloadOnBackward: false` if your app *can* step
backwards; it will then receive `direction: 'jump'` instead.

## Loop prevention

The deck records only what **it** asked for (`state.requested`). That value is
written in exactly three places: when it loads the iframe, when it sends a
single-step advance, and when a trusted `prototype:user-navigation` confirms the
prototype already moved itself. Because that last write happens before the deck
navigates, the debounced slide→prototype sync that follows sees "already there"
and does nothing — no reload, no flicker.

Passive `prototype:state` reports are never written to it. If you find yourself
wanting to branch on what the prototype claims, stop: that is the loop.

## Failure handling

- No `prototype:ready` within `readyTimeoutMs` (default 6s) → the bridge marks
  itself degraded, hides the overlay and leaves the static fallback visible,
  with a console warning. The talk continues.
- `prototype:error` → the iframe is reloaded at the requested screen.
- Mirror window → static fallbacks, no second app instance.
- Print → static fallbacks.

## Cross-origin

Set `prototype.origin` to the exact origin (`"https://app.example.com"`) when
the app is not served from the deck's origin. Incoming messages are checked
against both the iframe's `contentWindow` and that origin, and outgoing messages
are targeted at it rather than `*`. Do not reach into `iframe.contentDocument`
from slide code — cross-origin it will throw, and same-origin it couples the
deck to the app's internals.

## Manual controls

```js
window.prototypeBridge.goToScreen('step-two');
window.prototypeBridge.reset();
window.prototypeBridge.getState();   // { requested, ready, degraded, order }
window.dispatchEvent(new CustomEvent('deck:reset-prototype'));  // also from the presenter
```

## Rehearsal advice

Rehearse the failure path once: block the prototype (stop its server) and check
that the deck still tells the story with static captures. If it does not, the
demo is carrying narrative weight it should not carry — move the claim into a
slide.
