# The public repo uses only synthetic data

This repo is public, so everything in it is invented: the restaurant group, its brands, the people, the initiatives and the Jira keys. The mock was first built on a real roadmap export. It was switched to synthetic data and published with fresh git history so no real company, people or plans are exposed. Don't import a real export into `js/data.js`, even temporarily. The real requirements live in a private document, not in this repo.

## Consequences

- Seed dates are relative to the current quarter, so the synthetic examples (last quarter's deliveries, overdue work, Data check cases) stay true over time instead of going stale.
- `localStorage` moved to a new key (`roadmapDemoV6`), and the old key is deleted on load, so real data saved in a browser from earlier versions isn't left behind.
