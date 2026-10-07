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

**PMO**:
The permission tier that can do everything a PM can, and is the only one that can approve initiatives. A person, not to be confused with the **PMO Lead**, a reference role on a work stream.
_Avoid_: PMO (for the work stream lead)

**Stakeholder**:
The permission tier that can view the Flight Plan, the board and each initiative, and comment, but not edit. Doesn't see the Work streams or Data check views. Includes leadership.
_Avoid_: Viewer, reader, guest

**Admin**:
A person assigned to tidy up the data: merge and remove work streams, hard-delete initiatives, delete inappropriate comments, and unlock approved initiatives. There can be more than one, and each has every other right PMs have too.
_Avoid_: Owner, superuser

**Approval month**:
The month, with its year, in which an initiative is or will be approved. Required on every initiative. Tentative until a PMO approves it, then locked together with the approved status. A new initiative always starts unapproved.
_Avoid_: Commit date, target month

**Approved**:
An initiative a PMO has approved and committed. Work can start before approval, but it still needs approving; Data check lists started work that isn't approved. The PMO approves from the initiative panel, on a screen showing the approval month, start date and end date (prefilled, editable, end date required); confirming locks the approved status and the approval month. Only an Admin can unlock it, which returns it to unapproved, and the Admin sets a tentative month at the same time. The status shows on the Approvals board and the initiative panel, not on the Flight Plan or Now / Next / Later.
_Avoid_: Committed, signed off, locked (as the status name)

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

**Approvals board**:
The view that groups initiatives by approval month in five columns: Earlier, this month, next month, the month after, and Later. Within a column, Approved sits above Tentative. The current month's column is wider. PMs, PMOs and Admins drag a tentative card to another column to change its month; Earlier and Later ask which month. Later has its own search by initiative name or month.
_Avoid_: Commitments board, approval kanban

**Data check**:
The list of initiatives and work streams whose data doesn't add up (overdue, missing or contradictory dates, missing leads). Visible to PMs and Admins, not stakeholders; the only way to clear an entry is to fix the data.
_Avoid_: Exceptions report, audit, issues list

**How it works**:
A page visible to everyone, with diagrams, explaining the buckets, statuses, the approval flow and who can do what. Update it in the same change as any rule it describes.
_Avoid_: Help, guide, rules page

**Theme**:
The look of the app: colours, type, corner shapes and texture, picked from the Theme dropdown in the top bar and remembered in the browser. It changes nothing about the data or the rules. The themes are Original, Pastel, Sticker sheet, Night shift and Brick set; exports (CSV, image, PDF) always use Original.
_Avoid_: Skin, mode, style

## Statuses

**Cancelled**:
An initiative that was stopped and won't be done as planned. Kept on record, not deleted, and can be revived by changing its status back.
_Avoid_: Deleted, dropped, killed, archived

**Deferred**:
An initiative that's still wanted but pushed out with no committed timing. Always sits in Backlog, approved or not, and keeps its tentative dates; past dates are fine and never flagged.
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
Plans nobody has committed to or started: Deferred initiatives, and Discovery or Not Started initiatives that aren't approved yet. Never on the Flight Plan. Every initiative has a start date (tentative until approved); the end date is optional here and becomes required once work starts or the initiative is approved. Approval or starting work takes an initiative out of Backlog (Deferred stays).
