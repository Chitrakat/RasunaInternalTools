# 5. Dashboard and Daily Tasks

Status: 🟢 Google Sheets integration implemented; authoritative Sheet/access configuration and staff pilot remain pending (updated 2026-12-22)

Depends on: [01-caregiver-matching-system.md](01-caregiver-matching-system.md) (database, statuses, assignments).

## Current Web Demo

The app now includes an Operations area that reads `template/RASUNA Master Operations.xlsx` on the server and caches the normalized result until the workbook changes or the server restarts:

- `/operations` — owner-filtered dashboard, due/overdue metrics, active queue, pipeline snapshot, and data-quality links
- `/operations/follow-ups` — searchable follow-up queue plus structured follow-up entry
- `/operations/records/clients` — client pipeline view
- `/operations/records/applicants` — applicant view
- `/operations/records/ready` — ready-to-work HCA view
- `/operations/records/active` — active HCA view
- `/operations/records/archive` — archive view

The app now supports two explicit modes:

- `workbook` — read-only local Excel demo; temporary follow-up changes stay in that browser.
- `sheets` — server-only Google Sheets reads and writes, individual Google sign-in, stable-ID mutations, conflict checks, client/HCA lifecycle transitions, Serving Clients, assignment history, and CSV/Excel exports.

Production does not silently fall back to workbook or browser storage. If the Sheets configuration is missing or the required schema is invalid, the operations UI displays a visible failure.

The demo workbook contains stable `Internal Client ID` and `Internal HCA ID` columns. The production Sheet adapter additionally requires record lifecycle/audit/version columns in writable tabs, `ASSIGNMENT HISTORY`, and `SERVING CLIENTS`. Historical rows without stable IDs are rejected rather than being guessed or matched by name alone.

In the web app, Client/HCA follow-ups require selecting a stable person record. A person name links to that person's searchable follow-up history. In Sheets mode the same stable-ID row is updated after a version check; in workbook mode edits remain browser-only demo overrides.

## Context

The received workbook contains a `DASHBOARD` with pipeline/readiness/follow-up counts, a `DAILY FOLLOW-UP` tab, and a `CLIENT PIPELINE` `Next Follow-Up` field. Staff clarified that each daily-follow-up row is a note/event and action/result notes accumulate in its row. Treat these primarily as activity history, not independent tasks; create a separate task only for a confirmed actionable follow-up. Two dashboard formulas have broken `#REF!` references.

## Proposed Dashboard

- Pipeline counts by status; each count clicks through to the filtered list.
- Today's and overdue tasks assigned to the logged-in staff member (confirm whether everyone can see all tasks).
- Unmatched clients, longest-waiting first.
- New caregiver applicants awaiting review (fed by the caregiver form, doc 3).
- Top suggested caregivers for each unmatched client (uses doc 1 matching).
- Recent activity feed (matches made, status changes).
- Coverage view: caregiver counts per area/zip vs client demand.

The dashboard should be personalized to the logged-in employee. Do not reproduce the workbook's broken aggregate dashboard or its current formulas.

## Proposed Tasks Model

Proposed `activity`: id, occurred_at, event type, content, actor/owner, optional related client/caregiver, source row. Preserve each source row and its accumulated notes; split old notes into multiple events only when dates and boundaries are unambiguous, otherwise retain the raw note for staff review.

Proposed `tasks`: id, title, due_at, assigned_to, optional related client/caregiver, status, created_by, created_at, completed_at. Create a task only when a follow-up is explicitly actionable; do not treat every activity event as an open task. Add recurrence or notifications only if staff confirm the need.

## Open Questions

- ✅ Each `DAILY FOLLOW-UP` row is a note/event; action/result notes accumulate in that row.
- 🔴 Which due/status combinations represent a live actionable task, and should existing rows be split into events/tasks or retained as historical notes?
- 🔴 Are events/tasks shared, individually owned, recurring, or tied to a person?
- 🔴 Is there an "updates" log (notes on a client over time) that should become a per-record activity timeline?
- 🔴 Do they want email reminders/notifications, or is in-app enough?
- 🟡 The dashboard must show each employee what requires attention at a glance. Staff still need to rank the proposed widgets.
- 🟡 Staff should primarily see their own tasks; confirm whether managers can switch to a team-wide view.

## Next Steps

1. Walk through the `DAILY FOLLOW-UP` columns and examples with staff; define task status, visibility, ownership, completion, and treatment of legacy notes.
2. Rank the personalized widgets by decisions staff make daily. Replace, rather than repair, the two broken `#REF!` formulas.
3. Map follow-ups to the task/activity model and migrate only values that staff confirm are actionable or meaningful history.
4. Build tasks and agreed dashboard widgets after auth and the core client/caregiver schema are in place.
