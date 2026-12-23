# 6. Google Sheets-Backed Web Dashboard and Follow-Up MVP

Status: 🟢 Integration implemented; authoritative Sheet URL/ID, hardened tabs, service access, staff allowlist, and test pilot pending (updated 2026-12-22)

Depends on:
- [02-authentication-plan.md](02-authentication-plan.md) — approved-user and role requirements
- [04-google-sheets-feedback.md](04-google-sheets-feedback.md) — workbook workflow decisions
- [05-dashboard-and-tasks.md](05-dashboard-and-tasks.md) — dashboard and follow-up behavior

## Summary

Build a web dashboard and daily follow-up workflow backed by the client's native Google Sheet. The Google Sheet remains the single operational source of truth for the MVP. The Next.js app reads it and submits controlled row updates through the server-side Google Sheets API.

This is intentionally an operations MVP, not a spreadsheet replacement or SQL migration. The web app should make the highest-frequency workflow safer and easier without creating a second writable data store.

The repository now includes:

- a server-only Google Sheets adapter;
- Auth.js Google sign-in and approved-email allowlist support;
- persistent follow-up create/update/complete/cancel flows;
- client/HCA create/edit and lifecycle transitions;
- `SERVING CLIENTS` and `ASSIGNMENT HISTORY` support;
- CSV and Excel exports;
- stable-ID, required-header, duplicate-ID, version-conflict, and API-error checks;
- visible configuration/error states rather than workbook/browser fallbacks.

These features are not connected to production data until one authoritative Sheet is selected, the required tabs/columns are hardened, a service account is granted access, and staff identities are configured.

## Scope Decision

### In scope

- Protected web dashboard
- Owner-filtered daily workload
- Read-only client/HCA pipeline views
- Add, update, complete, and cancel follow-up rows
- Google Sheet connectivity and health reporting
- Individual staff sign-in and approved-user authorization
- Stable IDs and schema validation
- Explicit handling of API, conflict, and Sheet-structure errors

### Out of scope

- Caregiver-to-client matching
- Geocoding and travel-radius calculation
- Full client/caregiver record editing
- Assignment-history workflow
- Email or SMS reminders
- Recurring tasks
- Verveware integration
- WordPress form integration
- SQL migration
- Maintaining an additional writable spreadsheet copy

## Recommended Architecture

```text
Approved staff
      ↓
Authenticated Next.js web app
      ↓ server-only Google API calls
Client-owned Google Sheet
```

- The browser never receives Google service-account credentials.
- The app reads and writes specific named ranges or validated tab ranges.
- The app calculates dashboard values; it should not depend on dashboard formulas in the Sheet.
- Direct Sheet edits and web edits affect the same authoritative rows.
- The workbook must be a native Google Sheet, not an `.xlsx` stored in Drive.

## MVP Feature List

### P0 — Required for launch

#### Access and identity

- Individual Google sign-in
- Approved-staff allowlist; no public signup
- Admin/manager and regular-staff roles
- Disabled-user access is denied
- All Google and app credentials are server-side
- No personal data or credentials in application logs

#### Dashboard

- Active follow-ups assigned to the selected employee
- Due-today and overdue counts
- Open-action count
- Completed-this-week count
- Client pipeline counts by status
- Applicant, ready-to-work HCA, and active-HCA counts
- Missing-data indicators for owner, due date, ZIP, and status
- Search/filter by name, owner, type, and status
- Last successful refresh time
- Manual refresh control
- Clear loading, empty, stale, and error states

#### Notes and follow-ups

- Add one note/event per row
- Select Type, Owner, Status, and Action Required
- Enter due/follow-up date for actionable rows
- Update action/result note
- Mark Done and enter completion date
- Cancel without deleting history
- Find and update rows by stable Follow-Up ID
- Record created-by, created-at, updated-by, and updated-at values
- Prevent duplicate writes after a retry

#### Reliability and data health

- Validate required tabs and exact headers
- Fail visibly when a required tab, column, or data type changes
- Do not silently write to shifted columns
- Detect unexpected duplicate Follow-Up IDs
- Report the last successful Google API operation
- Use Google Drive version history as the initial recovery path

### P1 — Recommended after the first staff pilot

- Recent activity timeline
- Client/HCA detail view
- CSV export of a filtered follow-up list
- Manager team-wide owner filter
- Bulk status changes with confirmation
- A protected Google Sheet "app status" or configuration tab
- Automatic background refresh with a short controlled interval

### P2 — Later work

- Full client and caregiver editing
- Matching and geocoding
- Assignment history
- Notifications and recurring tasks
- Application-form integration
- Verveware integration
- SQL migration

## Requirements to Confirm or Fulfill

### Source Sheet and ownership

- [ ] Confirm the file is a native Google Sheet.
- [ ] Provide the authoritative Google Sheet URL or Sheet ID.
- [ ] Confirm which client account owns the Sheet.
- [ ] Confirm which Google Drive folder and organization contain it.
- [ ] Confirm there is only one writable operational copy.
- [ ] Confirm whether staff will continue editing the Sheet directly.
- [ ] Confirm who can share the Sheet with a service account.
- [ ] Confirm the Google Workspace administrator and backup administrator.

### Google Cloud access

- [ ] Create or select a client-owned Google Cloud project.
- [ ] Enable the Google Sheets API and, if required, Google Drive API.
- [ ] Create a dedicated service account for the app.
- [ ] Share only the authoritative Sheet with the service-account email.
- [ ] Store the service-account credential in Vercel server environment variables.
- [ ] Configure Google sign-in separately for approved staff identities.
- [ ] Confirm the approved Workspace domain and individual approved accounts.

### Sheet structure

Provide or confirm:

- Exact tab names
- Header row and start row for each tab
- Expected column order
- Whether columns or tabs may be renamed, added, hidden, or moved
- Which ranges contain operational data
- Which ranges or tabs are protected
- Existing formulas or named ranges that the app must preserve
- Date and time-zone convention
- Whether merged cells exist in operational data ranges

Do not use row number as a record ID. Sorting and filtering can move a row without changing the record.

### Required DAILY FOLLOW-UP columns

The app requires or proposes these fields:

| Column | Requirement |
|---|---|
| Follow-Up ID | Required; immutable unique ID |
| Date | Required; actual Google Sheet date value |
| Type | Required; controlled value |
| Name | Required when linked to a client or HCA |
| Action / Note | Required |
| Action Required | Required Yes/No value |
| Owner | Required for an actionable row |
| Due / Follow-Up | Required when Action Required is Yes |
| Status | Required controlled value |
| Result / Follow-Up Note | Optional |
| Completed Date | Required when Status is Done |
| Created By | Populated by the app |
| Created At | Populated by the app |
| Updated By | Populated by the app |
| Updated At | Populated by the app |

Existing records without all audit values can be imported with blanks; new or updated web records must populate them.

### Required controlled values

Confirm:

- Type values
- Status values
- Action Required values
- Owner list
- Client and HCA status values
- Whether `Other` is allowed for any controlled field
- Whether blank values represent unknown, not applicable, or missing data

Initial proposed follow-up values:

- Type: `Client`, `HCA`, `Assignment`, `General`
- Status: `Open`, `In Progress`, `Done`, `Cancelled`
- Action Required: `Yes`, `No`

### Workflow decisions

Ask staff:

- Is a `DAILY FOLLOW-UP` row both a note and a possible task?
- Which status values count as active?
- Which due/status combinations are overdue?
- Is `Due / Follow-Up` required for every actionable row?
- When is a row complete?
- Should completed rows remain in the same tab or move to history?
- Can staff edit another employee's rows?
- Can regular staff cancel rows?
- Are historical notes ever edited, or should corrections be a new row?
- Should one update overwrite the existing result note or append a new row?
- Should regular staff default to their own records while managers can choose all owners?

### Permission model

Confirm whether:

1. **Direct Sheet editing remains available to all staff.** The app provides workflow convenience, but its role controls cannot protect data from direct Sheet access.
2. **Only managers and the service account can edit the Sheet.** Staff use the web app, which provides stronger application-level permissions.

The second option is recommended if role-based access is a security requirement.

### Data protection

Confirm:

- No SSNs, medical records, or credentials are stored in the Sheet.
- All staff may view all operational records, or identify any required restrictions.
- Who can export data.
- Whether exports should be disabled in the first release.
- Recovery requirements if the Sheet is changed or unavailable.

## Implementation Plan

### Phase 1 — Confirm and harden the Sheet

1. Select the authoritative native Google Sheet.
2. Map every tab, header, formula range, and data validation.
3. Add stable Follow-Up IDs and audit columns.
4. Protect headers, formulas, and configuration ranges.
5. Reconcile missing/duplicate IDs and invalid controlled values.
6. Freeze the data contract before web integration begins.

**Exit criterion:** the Sheet has stable tabs, headers, IDs, and documented values.

### Phase 2 — Build the server integration

1. Configure client-owned Google Cloud access and Vercel secrets.
2. Implement server-only Google Sheets read operations.
3. Implement append and update operations for the follow-up range.
4. Validate required tabs and headers on every write path.
5. Add conflict checks, retries, and duplicate prevention.
6. Add a Sheet-connection health state.

**Exit criterion:** a test copy of the app can safely read and write a test record.

### Phase 3 — Build the protected dashboard

1. Add approved-user Google authentication.
2. Add owner and role checks.
3. Build the dashboard metrics and active queue.
4. Add search, filters, refresh, and source-status display.
5. Build clear empty, stale, validation, permission, and API-error states.

**Exit criterion:** staff can see their current daily workload without editing the Sheet.

### Phase 4 — Build the follow-up workflow

1. Add the validated new-note form.
2. Append one row for each new follow-up.
3. Update rows by Follow-Up ID rather than row position.
4. Add complete/cancel and result-note actions.
5. Confirm every web action in the Google Sheet before reporting success.

**Exit criterion:** routine DAILY FOLLOW-UP entry can be performed from the web app.

### Phase 5 — Pilot and rollout

1. Test multiple staff users and concurrent edits.
2. Test sorting and filtering between read and update operations.
3. Test disabled users, invalid credentials, changed headers, and API outages.
4. Compare web dashboard totals with direct Sheet calculations.
5. Run a one-week staff pilot.
6. Document access, recovery, and support procedures.

**Exit criterion:** staff approve the workflow for daily use.

## Acceptance Criteria

- The web dashboard matches the Google Sheet for all defined metrics.
- Adding a follow-up creates exactly one row, including after refresh or retry.
- Updating a follow-up targets the correct record after rows are sorted or filtered.
- Unauthorized or disabled users cannot read the web dashboard.
- Credentials and workbook data are never exposed to the browser or logs.
- Changing a required tab or header produces a visible error.
- The app never overwrites a row based only on its position.
- Failed writes do not show success.
- All original follow-up history remains available.

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Staff sorts or filters rows while the app updates them | Use immutable Follow-Up ID and conflict checks |
| A header is renamed or moved | Validate the full schema before reads/writes |
| Network retry duplicates a note | Generate the ID before writing and reject an existing ID |
| Simultaneous edits overwrite each other | Compare Updated At and fail with a refresh-required message |
| Sheet access bypasses web roles | Restrict direct Sheet editing if app roles must provide real security |
| Google API or network outage | Keep a clear error state and retain direct Sheet recovery procedures |
| Multiple workbook copies drift | Designate one Sheet URL as authoritative and retire writable copies |
| Formulas or merged cells break parsing | Keep operational ranges simple and protect structure |

## Remaining Decisions

- 🔴 Authoritative Google Sheet URL/ID
- 🔴 Native Google Sheet versus `.xlsx` stored in Drive
- 🔴 Direct Sheet editing versus web-app-only staff editing
- 🔴 Exact tab/header contract
- 🔴 Stable client and HCA identity rules
- 🔴 Note/task behavior and completion rules
- 🔴 Approved staff accounts and manager
- 🔴 Google Cloud, Google Workspace, and Vercel ownership
- 🔴 Pilot group and target rollout date

## Estimated Delivery

Approximately 1–2 focused development weeks after all required Sheet access, staff identities, data-contract decisions, and workflow decisions are available. The main dependency is client access and decision turnaround, not the initial application implementation.
