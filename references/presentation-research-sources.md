# Research sources

Sources consulted while writing `presentation-design-guidelines.md` (research
performed July 2026). The guidelines are a synthesis in our own words; nothing
here is quoted at length. Where sources disagreed, the guideline states the
functional reason for the choice rather than the aesthetic preference.

## Accessibility and standards

- **W3C WAI — Making Events Accessible: presentations checklist**
  <https://www.w3.org/WAI/teach-advocate/accessible-presentations/>
  Text size for the back of the room, even-weight typefaces, sufficient
  contrast, dark-room vs bright-room polarity, limiting text per slide,
  questioning whether motion aids understanding, describing visuals aloud,
  captions/transcripts for media.

- **WCAG 2.2 — Understanding SC 1.4.3 Contrast (Minimum)**
  <https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html>
  4.5:1 for normal text, 3:1 for large text; "large" = 18pt / 14pt bold
  (≈24px / ≈18.5px). Non-text and graphical contrast is SC 1.4.11.

- **W3C — Technique C39: using `prefers-reduced-motion`**
  <https://www.w3.org/WAI/WCAG21/Techniques/css/C39>
  Suppress non-essential animation; users with vestibular disorders experience
  distraction and nausea from motion.

- **W3C i18n — Structural markup and right-to-left text**
  <https://www.w3.org/International/questions/qa-html-dir>
  `dir="rtl"` belongs in markup, not CSS; use logical (start/end) properties;
  language does not imply direction.

## Legibility at presentation distance

- **Presentation Guild — the 8H rule**
  <https://presentationguild.org/how-big-big-enough-the-8h-rule-reveals-all/>
  Back row no further than 8× screen height; text at least 1/50 of screen
  height. This is the origin of the guidelines' "legibility floor" (~22px on a
  1080px-tall canvas) and of the template's 24px caption minimum.

- **Butterick — Practical Typography, "Presentations"**
  <https://practicaltypography.com/presentations.html>
  Pick a base size that yields a consistent number of lines and keep it; avoid
  pure white projected backgrounds in dark rooms and pure black-on-white in lit
  ones; even-weight sans faces; design from the content out rather than filling
  the frame.

## Narrative and structure

- **Duarte — the Big Idea formula**
  <https://www.duarte.com/blog/how-to-develop-the-best-big-idea-for-your-presentation/>
  A point of view plus the stakes for the audience, compressed to one memorable
  sentence, used as the filter for everything else in the deck.

- **Duarte — Presentation Sparkline / contrast between "what is" and "what
  could be"**
  <https://www.duarte.com/blog/move-presentation-audience-with-story-techniques-in-presentations/>
  The alternation that carries attention through the middle of a talk.

- **Sequoia-style investor deck structure** (widely republished; e.g.
  <https://www.slideshare.net/slideshow/sequoia-capital-pitchdecktemplate/46231251>)
  Purpose, problem, solution, why now, market, competition, product, model,
  team. Used only as a checklist of what investors expect to find, not as a
  layout.

- **UX portfolio / case-study presentation practice** (survey of current
  hiring-side guidance, e.g.
  <https://www.uxdesigninstitute.com/blog/ux-portfolio-presentation-guide/>)
  One project, one problem, ~10–12 slides; process and decision-making over
  artifact volume; selective use of dead ends; evidence separated from
  interpretation.

## Hierarchy, grid and layout

- **Nielsen Norman Group — visual hierarchy**
  <https://www.nngroup.com/videos/visual-hierarchy/>
  Size, color, proximity and common region as the controls for where attention
  lands; hierarchy as a means of lowering cognitive load.

- **Müller-Brockmann, *Grid Systems in Graphic Design*** (Swiss typographic
  practice; overview: <https://www.curated.supply/products/grid-systems-in-graphic-design>)
  Column/modular grids, baseline rhythm, consistent alignment as the source of
  order — adapted here to an 8px spacing step and a 12-column field on a fixed
  canvas.

## Data visualization

- **Datawrapper — A friendly guide to choosing a chart type**
  <https://www.datawrapper.de/blog/chart-types-guide>
  Let the statement choose the chart; bars over pies for comparison; introduce
  complexity only after the simple view has landed.

- **Datawrapper — What to consider when creating line charts / using text in
  visualizations**
  <https://www.datawrapper.de/blog/line-charts> ·
  <https://www.datawrapper.de/blog/text-in-data-visualizations>
  Direct labeling instead of legends, color-matched labels, annotation as the
  carrier of the takeaway.

## Deliberately not used

Generic "top N presentation tips" listicles, template marketplaces and
single-influencer aesthetic advice. Where such pages were returned by search,
their claims were only adopted if a standards body, a practitioner reference
above, or a functional argument supported them.
