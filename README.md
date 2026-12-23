# Presentation Deck: a Claude skill

A Claude Code skill that builds browser presentations with no dependencies: fullscreen slides, plus a presenter window with speaker notes, a timer and a live mirror.

![The neutral starter template, before a visual direction is applied](docs/template.png)

## Why I built it

I present product and UX work in the browser, often with a live prototype inside a slide. This skill keeps the parts that should stay the same (narrative, legibility, quality checks) apart from the part that should change every time: the visual direction. The template looks neutral on purpose, so it gets replaced.

## What it does

- Guides Claude through discovery, storyboard, visual direction, build and validation
- Scaffolds a new deck from the template, including right-to-left decks
- Syncs the slides and the presenter window
- Embeds a live prototype in a slide, with a static fallback
- Exports to PDF through the browser's print dialog
- Validates the finished deck in headless Chrome

**Stack:** HTML, CSS, vanilla JavaScript, Node.js for the scripts

## Use it

The scripts expect this exact folder name:

```bash
git clone https://github.com/michael2462/claude-skill-presentation-deck ~/.claude/skills/customized-presentation-deck
```

Ask Claude to build a deck, or scaffold one yourself:

```bash
node ~/.claude/skills/customized-presentation-deck/scripts/scaffold.js --name "My deck" --dir ./my-deck
cd my-deck && node scripts/serve.js
```

Slides open at `http://localhost:8000/` and the presenter view at `/presenter.html`.
