# Google Sheets automation vs. this UI tool

Both approaches create and edit Meta campaigns, ad sets and ads. They fit different jobs.

## Where the UI tool is better

| Area | Sheets automation (Task 2) | UI tool (Task 3) |
|---|---|---|
| Validation | Errors appear after the script runs, row by row | Rules run as you type. The banner says "Ad cannot be launched: headline is missing, creative is not uploaded" before anything is sent |
| Hierarchy | Flat rows. Parent/child links are IDs or naming conventions | Campaign > Ad set > Ad tree, with readiness shown on every node |
| Bulk edits | The sheet is changed, then a script pushes it. A wrong paste goes straight to Meta | Choose the fields, see an Item / Field / Old / New preview, flag items that would break, apply only to valid ones |
| Partial failures | Often a log line or a stopped run | Per-item results ("8 updated, 2 failed") with Meta's reason and a Retry button |
| Typos and formatting | Free text for objectives, CTAs and countries invites typos | Dropdowns, chips and segmented controls. URLs get `https://` added. Counters on headline and text |
| Creative | A link or hash in a cell | Drag-and-drop upload and a live feed-style preview |
| Guard rails | Depends on the script author | Server-side launch block, `LIVE_SPEND_GUARD`, PAUSED by default, confirmations in live mode |
| Non-technical teammates | Need to know the column conventions | Labels, helper text and guided next steps, keyboard and screen-reader friendly |

## Honest trade-offs

| Area | Sheets automation | UI tool |
|---|---|---|
| Effort | A few hours of Apps Script | A server, a client and tests to build and maintain |
| Hosting and access | Runs inside Google Workspace, with its sharing and login | Needs hosting, a secret store for the token, and its own authentication (this version has none) |
| Large imports | Pasting 500 rows is natural | Row-by-row forms are slow for big loads. Bulk edit covers changes, not imports |
| Collaboration and audit | Comments, named versions, edit history and sharing for free | None built in. Meta's own activity history is the only record |
| Quick edits and offline-style work | Edit freely, push later | Needs the server and the API to be reachable |
| Flexibility | Anyone can add a column or a formula | New fields need code changes |
| Reporting and analysis | Pivot tables and charts sit next to the data | Not a reporting tool |

## When to use which

- **Use Sheets** for large imports, one-off migrations, planning with several people commenting, and anything where the audit trail and sharing matter more than guard rails.
- **Use the UI tool** for day-to-day building and editing by people who should not have to think about field names, where a mistake costs money, and where seeing the hierarchy and a preview helps.
- **Use both:** plan and review in Sheets, then create and tune in the UI. The shared validation rules could later run inside the sheet script too.

## Ethics notes

- Both approaches must stay within the Meta Platform Terms and Advertising Standards. Neither should be used to get around ad review.
- The token is a credential for spending money. It stays server-side (UI tool) or in script properties (Sheets), never in a cell, a URL shown to users or a repository.
- Create objects PAUSED, keep a spend guard on until the point of contact agrees, archive test data, and use only the permissions the task needs.
- Collect no end-user data. Targeting here is limited to country, age and gender.
