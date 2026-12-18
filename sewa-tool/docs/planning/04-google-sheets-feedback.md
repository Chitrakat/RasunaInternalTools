# 4. Google Sheets / Excel Feedback

Status: 🟡 Major workflow decisions captured; client lifecycle, app migration, and permissions still need confirmation (updated 2026-12-18)

## Context

The client-provided `template/RASUNA Master Operations.xlsx` is now available and has been reviewed. A staff walkthrough is still needed to validate how the tabs are used, reconcile unclear status/ownership rules, and decide the transition approach. This doc is prep notes — fill in during/after the meeting. Do not copy personal records into planning docs.

## Why This Matters for Other Docs
- Doc 1 (matching system) needs to map the actual tabs/columns and determine whether rows across workflow tabs represent the same people.
- Doc 3 (form intake) needs confirmation of the live form fields, submission process, and whether the workbook or app will receive new submissions.

## Decisions and Remaining Questions
- ✅ Workbook received: `DASHBOARD`, `DAILY FOLLOW-UP`, `CLIENT PIPELINE`, `ACTIVE EMPLOYEES`, `READY TO WORK HCA`, `HCA APPLICANTS`, `Archive`.
- ✅ HCA lifecycle: `HCA APPLICANTS` → `READY TO WORK HCA` (ready/waiting) → `ACTIVE EMPLOYEES` (matched with a client).
- ✅ `CLIENT PIPELINE` currently contains clients waiting for CCU.
- ✅ `DAILY FOLLOW-UP` rows are notes/events; action and result notes accumulate in each row.
- ✅ There is no assignment-history tab in the workbook. Assignment history is currently kept in Verveware; the new app should record it going forward.
- ✅ Who edits the spreadsheet, and how often? All office employees edit it. Client notes are updated daily; the rest is updated less frequently.
- ✅ Are there formulas, formatting, or manual processes to preserve? None are important enough to reproduce. The workbook is used as a simple database. The broken dashboard formulas are not a requirement.
- 🟡 Any data quality issues today? Staff report no known duplicates or inconsistent ZIP/status data, but the automated workbook profile found cross-tab ID overlap, missing IDs, inconsistent stage/status values, and `#REF!` formulas. Validate these findings with staff before migration rather than assuming the sheet is clean.
- ✅ Where is assignment history kept? It is in Verveware, not the workbook. Verveware will continue serving its existing purpose; its data does not need to be migrated into this app. New assignment workflow/history in this app should operate separately.
- ✅ Ready and active HCAs use the same manually assigned Employee ID. It is given during office paperwork and remains their folder number/identifier. Applicants do not have an Employee ID; they receive one during promotion to ready-to-work.
- 🔴 What happens to clients after they leave the CCU-waiting stage, and what does moving a row to `Archive` mean?
- ✅ Should the broken dashboard metrics be preserved? No. Staff do not use the current dashboard. Build a personalized daily view showing each employee what requires attention.
- 🟡 The WordPress-to-spreadsheet automation is currently assigned externally. It remains an interim option only; confirm its implementation status and stop or redirect duplicate integration work now that the app will be authoritative.
- ✅ After cutover, the app will be the source of truth. Staff will use it for daily follow-ups and for adding clients and caregivers. The spreadsheet will be retained only for import, export/reporting, or reference after migration.
- ✅ The live form is hosted on WordPress. 🔴 Identify its form plugin and confirm the production form/submission route.
- 🟡 A copy is on Google Drive and copies also exist on computers/servers. The synchronization mechanism still matters for selecting the migration snapshot and preventing staff from editing conflicting copies during cutover.
- ✅ Approved clients receive a manually maintained, sequential business ID after all paperwork is complete and CCU approval. `CLIENT PIPELINE` rows have a temporary `SN` today.
- 🟡 `SN` cannot be the permanent client key because only approved clients receive the real Client ID, while pipeline notes and follow-ups must be recorded earlier. The database will create an immutable internal ID for every client at entry; after approval, the staff-maintained business Client ID will be stored separately and enforced as unique.
- ✅ The ready-stage Employee ID and active folder number are the same identifier. The app must preserve it as a staff-entered value, not silently recompute or replace it.

## Feedback to Prepare (general Sheets/Excel pain points to raise)
- Spreadsheets do not enforce identities or relationships across clients, caregivers, assignments, notes, and tasks.
- Repeated values and free text can drift even at low volume.
- Geocoding and distance matching belong in the application/database, not formulas.
- SQL enables field-level permissions, transactions, uniqueness constraints, and a structured audit trail.
- Excel remains useful for one-time migration and familiar export/reporting.

## System Recommendation

Use SQL as the operational data layer, preferably managed Postgres through Supabase as already proposed in doc 1. Staff should never work with SQL directly; they should use the web app, while Postgres provides durable records, relationships, permissions, uniqueness, audit history, and transactional updates. Use Excel only to import the initial workbook and export familiar reports or review copies.

## Logical Issues and Risks

1. **"No data quality issues" conflicts with the workbook profile.** The workbook has inconsistent HCA statuses, missing IDs, overlapping pipeline/archive IDs, and broken dashboard formulas. This may mean staff have workable manual conventions, but migration still needs a cleanup and validation report.
2. **Manual sequential IDs are not collision-proof.** Low volume reduces risk but does not remove it. A database-generated internal ID should identify every record; the staff-managed Employee ID/Client ID can remain as a unique business/reference number.
3. **Clients need identity before CCU approval.** An approved-client ID assigned later cannot link early pipeline notes, tasks, and follow-ups. Use an internal client key from first entry and add the eventual CCU business ID separately.
4. **Assignment history is in Verveware, but it is not a migration source.** It is missing from this workbook, but Verveware will continue serving a different purpose. The app should begin its own structured assignment history without replacing or importing Verveware data.
5. **"The sheet is simple" conflicts with the intended daily multi-user workflow.** It contains relationships, lifecycle transitions, ownership, notes, and assignments even if they are represented informally. The app must make those rules explicit.
6. **Spreadsheet automation and app authority must not run indefinitely in parallel.** Two writable systems will drift. The app and spreadsheet may overlap only during a controlled migration, with explicit cutover and a tested export path.

## Outcome / Notes
- ✅ Decisions captured from the client:
  - HCA path: applicant → ready/waiting → active after client match.
  - `CLIENT PIPELINE` currently tracks clients waiting for CCU.
  - `DAILY FOLLOW-UP` records events/notes, with actions and results accumulating in each row.
  - Assignment history exists in Verveware, which will continue operating separately. The new tool will begin its own structured history without a Verveware migration.
  - The app, not the spreadsheet, will be the operational source of truth after cutover.
  - The new dashboard should be personalized to each employee rather than reproduce the current workbook dashboard.
  - Staff need individual accounts, with admin/manager and regular-staff roles.
- ✅ Workbook received at `template/RASUNA Master Operations.xlsx` (contains personal data; keep it local and do not attach it to tickets or commit it).
- 🔴 Remaining decisions:
  - Client stages after CCU approval and the meaning of `Archive`.
  - The migration snapshot and cutover procedure for the multiple spreadsheet copies.
  - Form plugin, production submit route, and whether to redirect the delegated automation toward the app.
  - Availability format, task rules, role permissions, SSO/account administration, and notification needs.
