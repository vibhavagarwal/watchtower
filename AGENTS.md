# AGENTS.md

Handoff and working rules for any coding assistant on this project.

## What this is

**Watch Tower** is a clickable mockup of a lightweight product roadmap tool for a PM team and their stakeholders across a six-brand portfolio. It sits between a ticket tracker (too detailed for roadmap conversations) and a dedicated roadmapping product (more than the need justifies).

It is a static page with no backend. It is meant to be packaged later as a SharePoint (SPFx) web part backed by a SharePoint list. None of that is built.

## Hard rules

- **Synthetic data only.** The repo is meant to become public. Company, brands, people, initiatives and Jira keys must all be invented. Never add real names or data, even temporarily or in comments, commit messages or test fixtures. Before committing, check new text for anything that could identify a real organization or person. See `docs/adr/0001-synthetic-data-only.md`.
- **No requirements or spec file in this repo.** The owner keeps requirements privately. Ask the owner when a rule is unclear, and don't copy private requirements text or links here.
- **Vocabulary.** Use the terms in `CONTEXT.md` in the UI, code comments and docs: "initiative" (not item or feature), "PM owner" for the one person on an initiative, "PM / PMO / Stakeholder / Admin" for permission tiers, "work stream leads" (PM Lead, Eng Lead, PMO Lead). When a term is settled or changed, update `CONTEXT.md` in the same change.
- **How it works page.** When a rule it describes changes (buckets, statuses, approval, permissions, Data check), update that page in the same change.
- **Mockup phase.** Build what is asked. Report bugs you notice, but don't fix them unless asked.
- **Commit, push and change repository visibility only when the owner asks.**

## Tech stack

Plain HTML, CSS and JavaScript. No build step, package manager, framework, bundler or modules, and that is deliberate. Fonts load from Google Fonts. PDF export loads html2canvas and jsPDF from cdnjs on first use.

## Install, run, test

Nothing to install. Serve the folder and open it:

```
npx -y http-server . -p 8080 -c-1
```

Then open http://localhost:8080. The same command is the `roadmap-demo` config in `.claude/launch.json`. If port 8080 is busy, use another. Opening `index.html` from disk also works.

There are **no automated tests or linter**. Check changes by hand in a browser:

1. No errors in the console.
2. Each view renders: Flight Plan, Now / Next / Later, Approvals board, Work streams, Data check, How it works.
3. Switch "Viewing as" through PM, PMO, Stakeholder and Admin to check permissions.
4. After changing seed data or the saved data shape, use "Reset demo data".

## Key files

| Path | Contents |
|---|---|
| `index.html` | Page markup only, no inline style or script |
| `js/data.js` | Constants and synthetic seed data, as top-level `var`s |
| `js/app.js` | State, rendering, filters, exports |
| `css/styles.css` | All styling, including the theme token blocks |
| `assets/favicon.svg` | Tab icon |
| `CONTEXT.md` | Glossary, and the fullest statement of the behaviour rules |
| `README.md` | Feature overview |
| `docs/adr/` | Decision records |

`index.html` loads `data.js` before `app.js`, which uses its `var`s as globals.

## Code conventions

- Seed dates use `qd(quarterOffset, monthInQuarter, day)` so examples stay relative to the current quarter. Don't use fixed dates.
- Seed data gives every board column and every Data check rule at least one example. When you add a rule, add a seed initiative that triggers it.
- Edits persist to `localStorage` under `roadmapDemoV6`.
- Escape user-entered text with `escapeHtml` or `escapeAttr` before putting it in markup.

## Decisions to preserve

- Board buckets are always derived from status, approval and end date, never set by hand.
- Only a PMO approves, from the initiative panel. Approval locks the approved status and approval month. Only an Admin can unlock.
- Every initiative has an approval month and a start date. An end date is required once work starts or the initiative is approved.
- Backlog (Deferred, or unapproved Discovery / Not Started) never appears on the Flight Plan.
- Work may start before approval; Data check lists it.
- Stakeholders don't see Work streams, Data check or the "Only mine" filter.
- Navigation is across the top, not a side rail.
- Filters are search, five checkbox dropdowns, Sort by, Clear all, History, Forward and Collapse/Expand all. Read the existing code before changing any control. Cancelled initiatives are shown through the Status filter.
- Themes: Original (default), Pastel, Sticker sheet, Night shift, Brick set. They change only the look. Exports always use Original. Never use a real toy brand's name.
- Downloaded files are named `watch-tower-...`.
- Each status keeps its hue: Not Started blue, In Progress amber, Blocked red, Complete green, Deferred violet, Discovery grey.
- On diagrams, don't lead with statuses. A "Where an initiative shows" section was removed from How it works on purpose.

## Current status

As of December 2026, the mockup's redesign is complete and on `main`, which is the only branch. The latest feature work added the PMO tier, approval months and locking, the Approvals board, the new Backlog definition and the How it works page. No feature is half-built. The repository is private; the owner decides if and when it becomes public.

## Known issues and gaps

- Jira links use a placeholder domain (`JIRA_BASE_URL` in `js/data.js`).
- Budget is stored per initiative in the mockup. What the figure means (approved, forecast, spent), and whether it should live on the work stream instead, needs the owner's confirmation before real development.
- The PDF snapshot needs a network connection.
- There is no sign-in. "Viewing as" and the profile are demo stand-ins for platform permissions, and data stays in one browser.

## Next steps

None of these is started. Confirm with the owner before picking one up.

- Settle the budget question.
- Add more PMO attributes (the owner has said more are coming).
- Collect team feedback, possibly with a feedback checklist.
- Decide whether to make the repo public and host it on GitHub Pages. Commit history shows the author's email address.
- SharePoint deployment (planned only).
- Later: archiving data older than about two years.
