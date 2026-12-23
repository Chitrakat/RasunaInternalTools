# Planning Docs Index

This folder tracks feature requests, open problems, and design decisions raised by the client, separate from the actual app code. Each file below is a standalone plan for one workstream. Update the relevant file as decisions are made, questions are answered, or scope changes — don't let this drift out of sync with reality.

## Files

1. [01-caregiver-matching-system.md](01-caregiver-matching-system.md) — Core caregiver ↔ client (senior) matching search tool (replaces manual zip-code lookup).
2. [02-authentication-plan.md](02-authentication-plan.md) — Login/auth approach for the matching app once it's hosted publicly on Vercel.
3. [03-caregiver-form-updates.md](03-caregiver-form-updates.md) — Caregiver application form changes + Google Sheets automation.
4. [04-google-sheets-feedback.md](04-google-sheets-feedback.md) — Prep notes/questions for the upcoming Google Sheets/Excel feedback meeting.
5. [05-dashboard-and-tasks.md](05-dashboard-and-tasks.md) — Dashboard redesign and daily tasks/reminders moved out of Excel.
6. [06-google-sheets-web-mvp.md](06-google-sheets-web-mvp.md) — Google Sheets-backed web dashboard and follow-up workflow MVP.
7. [07-mvp-client-review-and-requirements.md](07-mvp-client-review-and-requirements.md) — Plain-language client review, workflow improvements, and access/decision checklist.

## Status Legend
- 🔴 Open question — needs client/decision input
- 🟡 Decided, not started
- 🟢 In progress / partially built
- ✅ Done

## Current Snapshot (2026-12-18)

| Item | Status |
|---|---|
| Caregiver matching search tool | 🟡 Supabase/Postgres direction proposed; lifecycle clarified; stable internal IDs and availability details pending |
| Auth for matching app | 🟡 Requirements and role permissions confirmed; client-owned Supabase, dual sign-in, and authorization implementation pending |
| Dashboard + daily tasks | 🟡 Daily-follow-up rows are event notes; task rules and dashboard priorities need confirmation |
| Caregiver form intake and field changes | 🟡 WordPress automation delegated, but should target the future authoritative app rather than create a long-term spreadsheet source |
| Spreadsheet-to-app migration | 🟡 Workbook profiled; app approved as the post-cutover source of truth; migration snapshot, cleanup, and Verveware history remain unresolved |
| Google Sheets-backed web MVP | 🟢 Integration implemented; native Sheet, company-owned API access, hardened schema, and staff pilot pending |
| Excel-backed web operations demo | 🟢 Dashboard, follow-up queue/entry, and workbook views implemented as a SQL-ready demonstration |

## Execution Order

The active demonstration is the Excel-backed web operations prototype described in [05-dashboard-and-tasks.md](05-dashboard-and-tasks.md). Use it to validate the dashboard and daily follow-up workflow before connecting a permanent SQL data store. The [Google Sheets-backed web MVP](06-google-sheets-web-mvp.md) remains an optional intermediate direction only if a Google Sheet must remain writable during the pilot. Do not establish parallel writable systems.

1. **Review the assignment/ID prototype** — also viewable in the app at `/assignment-history` (sidebar: Operations → Assignment History (Prototype); in-memory demo data only) — agree the assignment fields and proposed client/HCA ID rules before adapting them to the shared workbook.
2. **Stabilize spreadsheet identity/data** — select the migration snapshot and sync/cutover approach; agree how internal IDs and staff-maintained Client/Employee IDs are carried across tabs.
3. **Resolve the delegated intake automation** — confirm its implementation status and redirect or retire it so it does not become a permanent second source of truth.
4. **Specify and validate the import** — map all tabs, resolve identity/deduplication rules, produce a cleanup report, and build a safe repeatable import.
5. **Build the protected operations core** — auth, client/caregiver records, status transitions, structured assignment history, and activity history.
6. **Build follow-ups and the agreed dashboard.**
7. **Build matching** — after availability, distance, language, and assignment rules are agreed and data is normalized.
8. **Validate with staff and agree on cutover** — the client has approved making the app authoritative after validation; retain tested Excel/CSV export and freeze/retire writable spreadsheet copies at cutover.

The workbook snapshot has been inspected and staff have clarified the core workflows. For the current MVP, a single client-owned Google Sheet is proposed as the operational source of truth and the web app will use the Google Sheets API. SQL/Postgres remains a possible later migration after the workflow and data contract are validated; do not establish parallel writable sources of truth.
