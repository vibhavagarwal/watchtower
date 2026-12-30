# Watch Tower | SharePoint Online pilot

Use a private test site with synthetic initiatives. Keep tenant details and group membership in Microsoft 365.

## Site owner

1. In Site contents choose New → List → Blank list. Create the four lists below on the same site as the page. Keep Title required (single line of text). Use the exact names below at creation so the internal names match.
2. In WTInitiatives use Title for the initiative name. Add Scope (multiple lines, plain text), StartDay and EndDay (single line, YYYY-MM-DD), Progress (single line), MonthKey (single line), and TentativeMonth (single line, YYYY-MM). Date strings preserve calendar days across time zones.
3. In WTApprovals and WTUnlocks use Title for the unique decision key. In each list open Title column settings and enforce unique values. Add DecisionMonth (single line, required, YYYY-MM). SharePoint supplies Created and Created By. Keys combine initiative ID and previous decision ID. Keep both lists empty for the app.
4. Enable version history under List settings → Versioning settings. Use All items without filters. In List settings → Permissions for this list, stop inheriting permissions on each list. Remove copied broad edit grants while retaining the owners. Grant all pilot groups Read on all four lists.
5. In advanced site permissions → Permission Levels, copy Contribute. For initiative writers remove Delete Items and Delete Versions. For decision writers also remove Edit Items. Retain View Items and Add Items. Grant initiative writer to PM, PMO and Admin on WTInitiatives. Grant decision writer to PMO on WTApprovals and Admin on WTUnlocks. Check effective permissions including overlapping groups. Keep ordinary testers out of Owners. Restrict sharing to owners.
6. Create a modern page in Site Pages and save as draft. After catalog approval install the app on the site and add the web part to the page. Test on a restricted pilot page before wider publication.

## Acceptance check

Configure the directory and validation below before creating a synthetic initiative as PM. Refresh as PMO and approve with an end date. Refresh as PM and change scope, dates and progress. Verify the approved month persists. Check that PM cannot add approval or unlock records directly in Lists. Verify Admin unlock sets a new tentative month and PMO can approve again. Check Stakeholder has read access only in this first build. Try saving two stale copies and refresh after a conflict.

This pilot uses separate append-only lists with one valid next key per decision. Protect list administration and test direct list access. Authorized writers could submit future keys directly. For stricter workflow validation use a trusted service before production. The first build reads up to 5000 rows per list and requires refresh to see colleagues’ edits.



## Flight Plan upgrade

Before opening the updated web part, on WTInitiatives choose Add column → Multiple lines of text. Name it RoadmapDetails, select plain text, leave it optional and disable append changes. This field stores the initiative key, work stream, brands, PM owner, priority, value driver, dependencies, Jira reference and budget. Keep the existing columns. Test using synthetic data. Blank details remain unassigned with no brands. Assign an owner and work stream in Edit. Approval decisions still come from WTApprovals and WTUnlocks.

For local development run node bundle.cjs from WatchTower-SPFx, then npm run build in watch-tower. The pilot/index.html preview uses an independent sample store. Run node preview.cjs from watch-tower to generate pilot/bridge.html for simulated list requests. Use a dedicated modern page with a wide single column. Test iframe policy and script restrictions on your tenant.

## Upgrade for the team pilot

1. Before replacing the package, back up existing list data and turn on version history. Create WTDirectory on the same site. Give all testers Read and only site owners write access. Keep Title required. Add five Single line of text columns named Kind, Label, PMLead, EngLead and PMOLead (five additional columns plus Title). Use the names exactly as written.
2. Create one row per PM owner with Kind set to Owner and Title set to their Microsoft 365 email. For each work stream use Kind Stream, Title a stable unique key such as ws_dig, Label the display name and the three lead names in PMLead, EngLead and PMOLead. Reserve unassigned for the system. Add at least one owner and one stream. Directory entries do not confer access. Use the same email as the signed-in profile. Reassign old sample names in Edit. Confirm existing stream IDs before migration. Keep sample data out of production.
3. In WTInitiatives make StartDay and Progress required. Keep EndDay optional at column level. Open List settings → Validation settings. Paste this list formula and set the message to “Enter a start date and a valid end date for active or completed work.” Adapt commas to regional separators if necessary.

~~~
=AND(LEN([StartDay])=10,OR(AND(LEN([EndDay])=0,OR([Progress]="Discovery",[Progress]="Not Started",[Progress]="Deferred",[Progress]="Cancelled")),AND(LEN([EndDay])=10,[EndDay]>=[StartDay])))
~~~

The formula assumes ISO date text. Test direct edits in Lists as well as the web part. This checks length and ordering and cannot inspect approval records across lists. For a strict boundary against direct changes to approved dates or crafted list edits, restrict direct writes and use a trusted write service. Keep unique Title enforcement on both decision lists. Maintain the existing column types and exact status spelling.
4. Check effective permissions with separate accounts. Initiative editors need both Add Items and Edit Items. Read-only and add-only accounts see a viewer. PMO needs Add Items on WTApprovals, Admin needs Add Items on WTUnlocks. Grant neither group edit or delete on decision history. Keep comments, deletes and work stream editing disabled in the web part. Restrict directory changes to site owners.
5. Replace the package in the app catalog, deploy to the pilot site and update the app there if prompted. Refresh the page. Test Only mine, theme and icon after reload, missing classifications, approval and unlock, conflicting edits, and recovery after a denied save. Save date changes through Edit before approving. Approval records the decision in one write. PMs can still edit dates and scope. Deferred work remains approved but moves to Backlog until resumed. Unlock explicitly to withdraw approval. The pilot checks the initiative version before writing a decision. The two lists have no shared transaction, so a simultaneous initiative edit can still occur during that short interval.


### Brand directory and migration

Add one WTDirectory row per brand with Kind set to Brand, Title set to a stable code and Label set to its display name. Use at least one brand. Reserve ALL for portfolio-wide work. Use only letters, digits, underscores or hyphens for stream and brand keys. Keep keys unique within each kind and reuse the original codes for existing records. Unknown brand codes disappear from the picker and saving will drop them, so reconcile mappings before editing. Review missing owner emails, work streams and brands before opening to testers. Direct list edits to RoadmapDetails can invalidate the pilot. Keep that column out of ordinary views and use the web part for edits.
