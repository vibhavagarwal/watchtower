# Watch Tower deployment acceptance tests

Use the installed pilot page with separate browser profiles for PM, PMO, Admin and Stakeholder. Use synthetic data. Record each result privately with test ID, role, observed result and pass/fail. Refresh after each write to confirm persistence. Stop rollout for data loss, incorrect approvals or unexpected access.

## Set up two records

As PM use + New initiative. Choose the pilot owner, stream, brand, priority and value driver. Set the tentative month to the current month. Use A (Pilot checkout) with In Progress, start yesterday and end tomorrow. Use B (Pilot rewards) with Discovery, start next month and no end. Leave dependencies empty. Confirm both saves and reload.

| ID | Action | Expected result |
|---|---|---|
| 01 | Open the page as each account. | Each sees its signed-in identity and correct role. Refresh preserves A and B. Sample initiatives stay out of the team lists. |
| 02 | As PM create an In Progress record without an end. Edit A and clear its end. | Both forms show End date * and stay open on Save. No new row or saved change. Supply a valid end to continue. |
| 03 | Edit B and switch from Discovery to Blocked, then back. | The asterisk appears then disappears. An end before the start is rejected. Discovery saves without an end. |
| 04 | Find A and B on Flight Plan, Now / Next / Later and Approvals. | A is on the timeline and tentative in Approvals. B is in Backlog and tentative in Approvals. Data check flags started, unapproved A. |
| 05 | Search for checkout. Filter by status and then clear all. Select Only mine as the owner and again as another account. | Search and filters narrow the rows. The owner sees A under Only mine. A different account does not. Clear search and filters to restore the roadmap. |
| 06 | Edit B. Search dependencies for checkout, check A, change search, save and reopen. | Selection survives filtering and reload. B cannot depend on itself. |
| 07 | As PMO try approving B with its end blank. Edit B to save an end. Approve it and refresh. | The first attempt requires dates. The second locks the chosen month and creates one WTApprovals record with the PMO identity. |
| 08 | As PM edit approved B’s dates, scope and progress. Then defer it. | Approval month stays locked. Deferred B appears in Backlog, leaves Flight Plan and retains approval. Resume it with dates and confirm it returns. |
| 09 | As Admin unlock B and choose another tentative month. Refresh as PMO and approve again. | One WTUnlocks record appears. The new tentative month survives refresh. Reapproval adds a distinct decision and locks the new month. |
| 10 | As Stakeholder try to edit or comment. As PM check approval and unlock controls. Have IT check direct list access with the same accounts. | Stakeholder is read-only. PM cannot write decisions. PMO cannot unlock and Admin cannot approve unless explicitly assigned both rights. Testers cannot alter decision history. |
| 11 | Open A in two PM sessions. Save a name change in the first, then save stale edits in the second. | The second save reports a conflict. Copy the draft, refresh, verify the first change and reapply the second edit. A subsequent save succeeds. |
| 12 | With IT temporarily remove PMO Add on WTApprovals after the approval screen loads. Confirm a tentative decision, then restore rights and refresh. | Once permissions propagate, a denied write shows an error and leaves the saved dates intact. Verify the decision list before retrying. Retry succeeds once and the page remains usable. |
| 13 | Set an active initiative’s end to today, then yesterday. Try the first day of next quarter with a valid start. | Today is current, yesterday is overdue and the quarter boundary appears in Next. Compare across two time zones. |
| 14 | In Lists attempt to clear EndDay on an In Progress record. Test a Discovery item with blank EndDay. | List validation rejects the first and allows the second. Approval-dependent rules require the web part or a trusted service. |
| 15 | Change theme and profile icon, reload, then switch accounts. Check Work streams, Data check and export a filtered CSV. | Preferences persist per account when storage is available. Directory labels match. CSV contains the expected filtered initiatives. |
| 16 | Have IT test a user with only Add and Read on WTInitiatives, then restore the original permissions. | The user sees read-only controls. Verify an ordinary editor can still create and update. |
| 17 | Open a tentative record as PMO. Have a PM edit it elsewhere before the PMO confirms. | The stale approval fails. Refresh and review the new dates before approving. Verify the decision history contains no entry from the stale attempt. |

After testing restore all temporary permissions and restrict the test page. Retain the result log and decision history in the pilot site. Ask IT to review any failure before broad rollout.
