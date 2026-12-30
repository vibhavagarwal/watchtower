# SharePoint administrator runbook · Watch Tower 1.1.0.0

## Prepare the site

Use SharePoint Online, a restricted modern pilot site, a site owner and an authorized app catalog administrator. Use separate non-owner accounts for access testing. Keep the pilot page and all four lists in the same web. Back up list data and retain the prior package before upgrading. Enable list version history. Use synthetic records only.

## Provision the lists before installing

Under Site contents → New → List → Blank list create these exact names. Keep Title required. Create columns using their exact internal names first. All custom columns are single line of text unless indicated. Avoid renaming existing fields to simulate new internal names.

| List | Setup |
|---|---|
| WTInitiatives | Title is the name. Add Scope and RoadmapDetails as multiple lines, plain text, append changes off. Add StartDay (required), EndDay (optional), Progress (required), MonthKey, TentativeMonth. Use YYYY-MM-DD dates and YYYY-MM months. The app maintains MonthKey and RoadmapDetails. |
| WTApprovals | Enforce unique values on Title. Add required DecisionMonth (YYYY-MM). Start empty on fresh installations. |
| WTUnlocks | Same configuration as WTApprovals. Preserve both histories on upgrades. |
| WTDirectory | Add Kind, Label, PMLead, EngLead and PMOLead. Require Kind. Leave the lead fields optional. |

Populate WTDirectory before opening the page. Use one row of each kind at minimum. Replace the synthetic email below with the tester’s Microsoft 365 email in the site only. Add every assignable owner. Directory membership controls dropdown choices. SharePoint groups grant access.

| Kind | Title | Label | Other fields |
|---|---|---|---|
| Owner | pilot@example.test | blank | Leave leads empty |
| Stream | ws_dig | Digital ordering | Enter the three leads if known |
| Brand | shop | Pilot shop | Leave leads empty |

Stream and brand keys must be stable and unique within each kind. Use letters, numbers, underscores and hyphens. Reserve unassigned and ALL. Before upgrading, map old owner names to emails and retain existing stream and brand keys. Unknown brand IDs can be dropped when a record is edited. Review unassigned records before reopening the site.

Use these exact Progress values: Discovery, Not Started, In Progress, Blocked, Complete, Deferred, Cancelled.

## Configure validation and access

In WTInitiatives → List settings → Validation settings paste the formula below. Use regional separators as needed. Set the error message to “Enter a start date and an end date on or after the start for active or completed work.” Test using Edit in Lists.

~~~
=AND(LEN([StartDay])=10,OR(AND(LEN([EndDay])=0,OR([Progress]="Discovery",[Progress]="Not Started",[Progress]="Deferred",[Progress]="Cancelled")),AND(LEN([EndDay])=10,[EndDay]>=[StartDay])))
~~~

The formula assumes ISO text. It checks length and order. The web part checks calendar validity and approval-dependent dates. Direct list access bypasses some application rules. SharePoint cannot validate across these lists in this formula. For strict enforcement, route edits through a trusted service and restrict direct writes. The version check and decision write are separate operations. Concurrent edits remain possible between them.

Under Site permissions → Advanced permissions → Permission Levels, copy Contribute twice. For initiative writers remove Delete Items and Delete Versions. For decision writers also remove Edit Items. Keep View Items and Add Items. On each list go to List settings → Permissions for this list → Stop inheriting permissions. Retain site owners, remove broad copied edit grants and grant Read to all pilot groups. Add the following rights on top of Read.

| Group | WTInitiatives | WTApprovals | WTUnlocks | WTDirectory |
|---|---|---|---|---|
| Stakeholder | Read | Read | Read | Read |
| PM | Initiative writer | Read | Read | Read |
| PMO | Initiative writer | Decision writer | Read | Read |
| Admin | Initiative writer | Read | Decision writer | Read |
| Site owners | Manage | Manage | Manage | Manage |

Use Check Permissions for each tester, including overlapping memberships. Allow readers to see all initiatives. Only mine is a filter. Keep sharing restricted to owners. The pilot reads up to 5,000 records per list and needs manual refresh for team changes.

## Deploy and verify

1. Download [the package](release/watch-tower.sppkg). Compare the SHA-256 from PowerShell using Get-FileHash .\watch-tower.sppkg against the value below.
2. In SharePoint admin center → More features → Apps → Open, use Manage apps to upload the package. For upgrades replace the same solution. Review and enable the app for site installation. Limit deployment to the pilot. The solution does not provision lists. [Microsoft deployment walkthrough](https://learn.microsoft.com/sharepoint/dev/spfx/web-parts/get-started/serve-your-web-part-in-a-sharepoint-page)
3. On the pilot site open Site contents → New → App → From your organization. Add watch-tower or update the installed app. Confirm version 1.1.0.0. Create a modern draft page with one wide column, add WatchTower from the web part picker, and publish to the restricted pilot group.
4. Run the [acceptance tests](TEST-CASES.md). Verify the sandboxed frame renders and that organizational network policy permits the PDF export libraries from cdnjs.cloudflare.com. Pause rollout if the page is blank, unauthorized decisions succeed or approved months change unexpectedly.
5. For rollback restrict access to the page, preserve version history and decision rows, and use a tenant-approved previous build with an appropriate solution version. For a first installation remove the web part from the page and restrict the lists. Retain the lists for investigation.

SHA-256 for the published package

~~~
46A6055069FC2099EB13715F4F22D824E9F5AEBEB54B27F21D047263B5366C4C
~~~
