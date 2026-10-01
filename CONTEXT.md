# Roadmap

A lightweight product roadmap for the PM team and their stakeholders across the six-brand portfolio, replacing Jira for roadmap-level visibility.

## Language

**Initiative**:
One piece of planned work on the roadmap, with an owner, dates, status and a work stream. What the Flight Plan and the board show, one per row or card.
_Avoid_: Item, feature, capability, project, epic

**Brand**:
One of the six portfolio brands an initiative affects; an initiative can have several. A tag on the initiative, not a way of grouping the roadmap. Shown as a **brand badge**: a circle in the brand's colour holding the first two letters of its name (Co, Bl, Sa, No, Gr, Fr), in its own Brand column on the Flight Plan.

**All brands**:
An explicit brand choice meaning the initiative is portfolio-wide; it matches every brand filter. Different from a blank brand, which means not yet tagged.
_Avoid_: Portfolio, cross-brand, global

**PM owner**:
The one PM who drives an initiative day to day. Exactly one per initiative.
_Avoid_: Owner (unqualified), driver, assignee

## People and permissions

**Profile icon**:
A small drawn animal a person picks to mark themselves, from a fixed set. It shows beside their name wherever they are the PM owner (Flight Plan, board, Data check, initiative panel). Optional, and saved in the browser; the demo has no sign-in, so the profile also says who "I" am among the PM owners.
_Avoid_: Avatar, emoji, photo

**Only mine**:
A filter, next to the dropdowns, that narrows the Flight Plan and board to initiatives where the profile's person is the PM owner. Cleared by Clear all, and carried into exports like the other filters.
_Avoid_: My items, assigned to me

**PM**:
The permission tier with full edit rights on every initiative and work stream, not only the ones they own.
_Avoid_: PM owner (for the tier), editor

**Stakeholder**:
The permission tier that can view the Flight Plan, the board and each initiative, and comment, but not edit. Doesn't see the Work streams or Data check views. Includes leadership.
_Avoid_: Viewer, reader, guest

**Admin**:
A person assigned to tidy up the data: merge and remove work streams, hard-delete initiatives, and delete inappropriate comments. There can be more than one, and each has every other right PMs have too.
_Avoid_: Owner, superuser

**Priority**:
High, Medium or Low, relative to the other initiatives in the same work stream, not across the whole roadmap. Doesn't affect which bucket an initiative is in.
_Avoid_: Rank, importance, severity

**Dependency**:
Another initiative this one relies on. Recorded as a link between initiatives, never as text; it never changes status on its own.
_Avoid_: Blocker, prerequisite, predecessor

**Blocked**:
A status a PM sets by hand when work can't proceed. Not the same as waiting on a dependency, which is shown automatically and doesn't change status.
_Avoid_: Waiting, stuck

**Comment thread**:
The single shared conversation on an initiative, visible to everyone who can view it. Comments can't be edited once posted, and only an Admin can delete one, for inappropriate content.
_Avoid_: Notes, chat, discussion

## Work streams

**Work stream**:
The primary grouping of initiatives on the roadmap; every initiative belongs to exactly one.
_Avoid_: Track, program, portfolio, team

**Work stream leads**:
The three reference roles on a work stream: **PM Lead** (accountable for the work stream's roadmap as a whole), **Eng Lead** and **PMO Lead**. Informational only, they carry no extra rights over the work stream's initiatives, and a lead can also be a PM owner.
_Avoid_: Work stream owners, PMO (unqualified)

**Merge (work streams)**:
An Admin folding a duplicate work stream into another: every initiative moves to the target, the source is removed, and the target's leads are kept unchanged.
_Avoid_: Combine, consolidate

**Budget**:
A whole-dollar figure on each initiative, not on the work stream. Any work stream total is a sum of its initiatives.

## Views

**Flight Plan**:
The timeline view: initiatives plotted by start and end date, one quarter per column, grouped by work stream.
_Avoid_: Gantt, timeline, roadmap view

**Board**:
The Now / Next / Later view: initiatives as cards in buckets.
_Avoid_: Kanban

**Data check**:
The list of initiatives and work streams whose data doesn't add up (overdue, missing or contradictory dates, missing leads). Visible to PMs and Admins, not stakeholders; the only way to clear an entry is to fix the data.
_Avoid_: Exceptions report, audit, issues list

**Theme**:
The look of the app: colours, type, corner shapes and texture, picked from the Theme dropdown in the top bar and remembered in the browser. It changes nothing about the data or the rules. The themes are Original, Pastel, Sticker sheet, Night shift and Brick set; exports (CSV, image, PDF) always use Original.
_Avoid_: Skin, mode, style

## Statuses

**Cancelled**:
An initiative that was stopped and won't be done as planned. Kept on record, not deleted, and can be revived by changing its status back.
_Avoid_: Deleted, dropped, killed, archived

**Deferred**:
An initiative that's still wanted but pushed out with no committed timing. Setting it clears the initiative's dates.
_Avoid_: On hold, parked, paused, deprioritized

**Revive**:
Moving a Cancelled initiative back to an active status.

## Board buckets

**Bucket**:
Where an initiative sits on the Now / Next / Later board, always derived from its status and end date, never set by hand.
_Avoid_: Column, lane, horizon

**Last quarter**:
Complete initiatives whose end date fell in the previous calendar quarter: what was just delivered. After that quarter they leave the board.
_Avoid_: Done, delivered, shipped (as column names)

**Now**:
Initiatives ending in the current calendar quarter, plus overdue ones (end date passed, not Complete). A Complete initiative stays in Now while its end date is in the current quarter, then moves to Last quarter.

**Next**:
Initiatives ending in the calendar quarter right after the current one.

**Later**:
Initiatives ending two or more calendar quarters out.

**Backlog**:
Initiatives with no dates; only valid while status is Discovery, Not Started or Deferred. Deferred initiatives are tagged so they read apart from new ideas.
