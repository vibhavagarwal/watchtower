# Watch Tower — Roadmap Management Tool Demo

A clickable mock of a lightweight product roadmap tool for a PM team and their stakeholders across a multi-brand portfolio. It's meant to sit between a ticket tracker, which is too detailed for roadmap-level conversations, and a dedicated roadmapping product, which costs more than the need justifies.

It's a static HTML/CSS/JS page with no backend, built so it could later be packaged as a SharePoint (SPFx) web part backed by a SharePoint list. All data is synthetic: an invented restaurant group, invented brands and people, and fake Jira keys (see [ADR 0001](docs/adr/0001-synthetic-data-only.md)).

The vocabulary (initiative, work stream, PM owner, buckets, statuses) is defined in [`CONTEXT.md`](CONTEXT.md).

## What it does

- **Flight Plan**: initiatives on a quarterly timeline, grouped by work stream, with a today line, collapsible work streams and a configurable date range. Initiatives outside the range keep a row with an edge arrow; Complete ones drop off.
- **Approvals board**: initiatives by approval month in five columns (Earlier, this month, next month, the month after, Later), with Approved above Tentative. The current month is the widest column and Later has its own search by name or month. Only a PMO can approve, from the initiative panel (confirming month, start and end date), which locks the status and month; only an Admin can unlock.
- **Now / Next / Later board**: five columns (Last quarter, Now, Next, Later, Backlog), always computed from each initiative's status, approval and end date, never set by hand. Backlog holds Deferred and unapproved Discovery / Not Started initiatives, which stay off the Flight Plan.
- **How it works**: a diagram-led page for everyone covering buckets, statuses, approval and permissions.
- **Data check**: every initiative and work stream whose data doesn't add up, such as overdue work, missing or contradictory dates, blank brands, dependency timing clashes, dependencies on cancelled or deferred work, and missing work stream leads.
- **Work streams**: each has a PM Lead, Eng Lead and PMO Lead for reference. Admins can merge a duplicate into another work stream.
- **Search and filters** across the Flight Plan and board, carried into exports.
- **Exports**: CSV, a Flight Plan image sized for a 16:9 slide, and a dated PDF snapshot of whichever view is on screen.
- **Initiative detail**: description (up to 50 words), budget, dependencies, Jira reference and a shared comment thread.
- **Profile icon and Only mine**: pick a drawn animal icon that shows beside your name as PM owner, and narrow everything to the initiatives you own.
- **Themes**: a dropdown in the top bar switches between Original, Pastel, Sticker sheet, Night shift and Brick set. Only the look changes, and exports always use Original.
- **"Viewing as" switch** (PM / PMO / Stakeholder / Admin) to demo the four permission tiers. In a real deployment the role would come from the platform's permissions, not a switch.

## Running it

No build step. Serve the folder statically and open `index.html`, for example:

```
npx http-server . -p 8080
```

Opening `index.html` directly from disk also works, but a static server is closer to how it would be hosted.

## Structure

```
index.html            page shell — markup only, no inline style or script
assets/favicon.svg    tab icon
css/styles.css        all styling
js/data.js            constants and synthetic seed data
js/app.js             application logic — state, rendering, filters, exports
CONTEXT.md            glossary of the project's terms
docs/adr/             decision records
```

`data.js` is loaded before `app.js` and declares its constants as plain top-level `var`s (no bundler, no modules) so `app.js` can reference them as globals. Seed dates are relative to the current quarter, so the demo's examples (last quarter's deliveries, overdue work, future starts) stay accurate whenever it's opened.

## State

All edits (initiatives, comments, work streams, sort order, timeline range, collapsed work streams, the "Viewing as" role) persist to `localStorage` under the key `roadmapDemoV6`, in the browser they're made in. "Reset demo data" in the top bar returns to the seed data.

The PDF snapshot export loads html2canvas and jsPDF from cdnjs the first time it runs, so it needs a network connection.

## Known gaps

- Jira links use a placeholder domain, set in one place (`JIRA_BASE_URL` in `js/data.js`).
- Budget is decided to live on each initiative; what the figure means (approved, forecast, spent) is still open.
