# CLAUDE.md

## Synthetic data only

This repo is meant to be public. Everything in it must be invented: company, brands, people, initiatives and Jira keys. Never add real names or data, even temporarily or in comments, commit messages or test fixtures. Before committing, check new text for anything that could identify a real organization or person. See `docs/adr/0001-synthetic-data-only.md`.

Requirements are maintained outside this repo. Don't add a requirements or spec file here.

## Vocabulary

Use the terms in `CONTEXT.md` in the UI, code comments and docs: "initiative" (not item or feature), "PM owner" for the one person on an initiative, "PM / Stakeholder / Admin" for permission tiers, "work stream leads" (PM Lead, Eng Lead, PMO Lead). When a term gets settled or changed, update `CONTEXT.md` in the same change.

## Working on the code

- No build step. `index.html` loads `js/data.js` and then `js/app.js`. `data.js` declares plain top-level `var`s that `app.js` uses as globals. There are no modules or bundler, and that's deliberate.
- Seed dates use `qd(quarterOffset, monthInQuarter, day)` so examples stay relative to the current quarter. Keep new seed data on `qd()` rather than fixed dates.
- The seed data is built so every board column and every Data check rule has at least one example. When you add a rule, add a seed initiative that triggers it.
- Preview with the `roadmap-demo` config in `.claude/launch.json` (a static server on port 8080).
- This is a mockup, so known bugs listed in the README are intentionally left alone unless asked.
