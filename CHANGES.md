# Rasuna Internal Tools — Change and Case Study Log

## Project goal

Transform Rasuna’s Excel-centered client and caregiver operations into a usable web workflow without prematurely replacing the spreadsheet. The initial product focuses on helping staff answer:

> What needs attention today, who owns it, and where does this client or caregiver stand in the workflow?

## HCI case study themes

### Problem framing

The original workflow used a multi-tab workbook as an operational system. It contained useful information, but staff had to scan rows and tabs to determine:

- which follow-ups were overdue or due today;
- who owned an action;
- which clients were waiting for CCU approval;
- which caregivers were applicants, ready to work, or active;
- how client and HCA history connected over time.

The prototype therefore did not begin with visual redesign. It began by identifying high-frequency decisions, data relationships, failure modes, and the organization’s need to keep an Excel-like workflow familiar.

### Human-centered constraints

- Staff have mixed, mid-low technical comfort.
- The workflow must remain recognizable to spreadsheet users.
- The company is cost-sensitive and needs client-owned accounts.
- The organization initially has a small team, but the structure must survive growth.
- Staff need individual sign-in rather than a shared password.
- The application must protect operational history and avoid silent overwrite failures.
- A departing intern should not become the only person who understands the system.

### Research and system evidence

The workbook was profiled without copying personal operational data into planning documents. Important findings included:

- separate lifecycle tabs for clients and HCAs;
- missing or inconsistent IDs across some stages;
- no dedicated assignment-history tab;
- accumulated notes mixed with actionable work;
- direct spreadsheet editing by all staff;
- broken or unused workbook dashboard formulas;
- multiple editable workbook copies or storage locations.

These findings shaped the decision to separate:

- historical activity;
- actionable follow-ups;
- stable person identity;
- workflow stage;
- assignment history.

## Major changes

### 1. Operations dashboard

Added a personalized dashboard showing:

- open actionable work;
- due-today work;
- overdue work;
- follow-ups completed today;
- follow-ups completed during the last seven days;
- active follow-up queue;
- client pipeline and serving-client totals;
- caregiver applicant, ready-to-work, and active totals;
- missing-owner, missing-date, missing-ZIP, and missing-status indicators.

**HCI rationale:** The dashboard converts a spreadsheet-scanning task into a prioritized “start here” view. Counts are linked to the corresponding filtered queue, making the metric both informational and actionable.

The active queue includes row-level **Edit** and **Complete** actions. Edit opens the existing full editing flow, while Complete opens the same result-note dialog and completion-date logic used from the Follow-ups page.

### 2. Follow-up workflow

Added structured follow-up entry and editing with:

- stable person selection;
- event date and type;
- action-required choice;
- owner and due date;
- status and result note;
- completed date;
- direct status actions for Complete and Cancel.

Changing status to `Done` automatically records the current local date as the completed date. Server-side create/update paths apply the same default so the behavior is not dependent on the browser form.

Completing directly from the follow-up queue opens a focused dialog for the result/follow-up note. Confirming the dialog uses the same update path as editing: it stores the note, sets the status to Done, clears action-required state, and records today as the completed date. Cancel retains the existing direct status behavior.

**HCI rationale:** A note remains understandable as history while an actionable item becomes an explicit, owned task. Automating the completion date removes avoidable friction and prevents inconsistent completion records.

The initial intake deliberately asks for **Person name** rather than Type or an internal ID. It searches one combined client/HCA name list, with a short note that stable ID selection will be added later, so staff are not burdened with system categories or identifiers before the identity model and migration are ready.

When a follow-up is actionable, Owner is a controlled staff select and is marked required alongside Due date. Required field markers use a darker tint derived from the logo red, while browser and application validation enforce the same conditional rules.

When a result/follow-up note is added while the status remains unchanged, the app preserves the original note and creates a linked child follow-up instead of overwriting the parent. Every later note can become another child, and the complete original → follow-up → follow-up chain appears directly beneath the original Action / Note in the same table row, with a date for each entry. A status change synchronizes across every entry in the thread, so completing or cancelling one linked item keeps the main item and all follow-ups in the same status.

Each follow-up can therefore carry `parentId` and `threadId` values while users see one understandable operational row rather than a separate history panel or technical identifiers.

### 3. Multi-select status filter

The queue status filter changed from a single select to touch-friendly multi-select chips.

- Multiple statuses can be viewed together.
- Clearing the selection returns to all statuses.
- Selecting no values has clear “All” semantics.
- The model still stores one status per follow-up.

**HCI rationale:** Staff often need to compare workflow states such as Open and In Progress. A multi-select filter matches that analytical task without incorrectly allowing a record to hold multiple saved statuses.

### 4. Mobile Add Follow-up action

The Add Follow-up action became a circular floating action button at the bottom-right on mobile. It:

- remains reachable while scrolling;
- uses a 52×52 touch target;
- uses an authored SVG plus icon;
- rotates into a close icon while the form is open;
- preserves an accessible text label for assistive technology.

The same floating circular action is used consistently on desktop.

**HCI rationale:** A high-frequency creation action should remain visible and reachable without returning to the page header. The same control across viewport sizes reduces interaction-model differences.

### 5. Form focus and scroll behavior

Opening the form smoothly scrolls it into view with a defined top offset so the form begins beneath the prior section’s spacing rather than opening off-screen.

**HCI rationale:** The user should immediately see the result of pressing Add rather than wonder whether the action succeeded.

### 6. Persistent desktop navigation

The desktop sidebar is sticky, viewport-height, and independently scrollable. Mobile retains its compact horizontal navigation.

**HCI rationale:** Persistent navigation reduces the cost of moving among dashboard, follow-ups, lifecycle views, and assignment history during long operational sessions.

On mobile and tablet widths, the two navigation categories move into a top-right menu button in the application header. Documents and Operations remain clearly grouped in one dropdown, the active route stays visible, and Escape or selecting a route closes the menu.

Linked follow-up notes use separate bordered entries inside the main Action / Note cell. An original note is visually distinct from indented linked entries, dates have a dedicated hierarchy, and body text uses increased line spacing so multi-note records can be scanned without a separate history panel.

### 7. Client and HCA lifecycle

Implemented server-ready lifecycle views:

- client pipeline;
- serving clients;
- client archive;
- HCA applicants;
- ready-to-work HCAs;
- active HCAs.

Moves use stable internal IDs and version checks. Records do not acquire a new identity each time they change stage.

**HCA path:** Applicant → Ready to Work → Active

**Client path:** Pipeline → Serving → Archive

**HCI rationale:** Users can understand a stage as a filter over one person’s lifecycle rather than as a copied person on several disconnected tabs.

### 8. Assignment history

Added a structured assignment screen and export path with:

- linked client and HCA IDs;
- assigned, start, and end dates;
- active/ended/cancelled status;
- recorded-by identity;
- notes;
- preserved history rather than overwritten assignments.

Active duplicate assignments are rejected so a client or HCA cannot silently receive two active records.

**HCI rationale:** Assignment is a relationship with history, not a client note. Structuring it supports reassignment, accountability, and future analysis.

### 9. Spreadsheet and database strategy

The product intentionally separates three modes:

1. **Excel demo:** local read-only workbook with browser-only edits for presentation.
2. **Google Sheets pilot:** one native authoritative Sheet with server-side, validated reads and writes.
3. **Future Postgres migration:** if the workflow needs stronger relationships, concurrency, permissions, auditing, matching, or scale.

The app avoids maintaining multiple writable sources indefinitely.

**Design decision:** Use the familiar spreadsheet during the pilot, then migrate only after the workflow and schema are validated. This reduces implementation and organizational risk without locking the team into spreadsheet limitations forever.

### 10. Google Sheets integration

Implemented server-side support for:

- native Google Sheet reads;
- stable-ID record writes;
- exact schema/header validation;
- duplicate-ID detection;
- version-conflict detection;
- follow-up create/update/complete/cancel;
- client and HCA create/edit/move;
- Serving Clients;
- assignment history;
- CSV and Excel exports;
- visible error, stale, and source-status states.

Writes target stable IDs rather than row numbers, so sorting the Sheet does not cause the app to edit the wrong record.

### 11. Authentication and access

Implemented:

- individual Google sign-in;
- approved staff email/domain allowlist;
- company-domain access for `@rasunacare.com` and `@sewasenior.com`;
- explicit admin role;
- server-side authorization;
- disabled public self-signup.

**HCI rationale:** Staff should recognize normal Google sign-in while administrators retain a controlled approval boundary.

### 12. Excel and CSV export

Added exports for:

- filtered workflow views;
- follow-ups;
- assignments.

Export files use formula-injection protection for user-controlled values and are presented as snapshots, not alternate writable systems.

**HCI rationale:** Familiar spreadsheet exports preserve trust and reporting convenience without reintroducing multiple sources of truth.

### 13. Visual and interaction consistency

The interface palette was aligned to the Rasuna logo’s extracted dominant colors:

- brand blue: `#0070A0`;
- success green: `#209050`;
- danger red: `#E03030`;
- matching soft tints and accessible darker text tones.

Generic amber and unrelated red/green states were removed from operational feedback.

**HCI rationale:** Color should communicate product identity and status consistently rather than create competing visual languages.

## Reliability and engineering decisions with design impact

- Browser-only demo writes are never presented as real saves in Sheets mode.
- A save is only reported after the Sheet confirms the write.
- Missing Sheet configuration produces a visible error rather than a silent fallback.
- Required headers and IDs fail validation early.
- Duplicate IDs are rejected.
- Concurrent/stale edits are rejected with a refresh-and-review message.
- Direct Sheet editing remains a known limitation because app permissions cannot prevent an editor from bypassing workflow rules.
- Production secrets are excluded from source control.
- An exposed OAuth secret is treated as compromised and must be rotated, not normalized into repository configuration.
- The app supports server-only credentials and client-owned account transfer.

## Validation performed

- focused and full unit tests;
- TypeScript checks;
- ESLint;
- Next.js production build;
- local HTTP smoke tests;
- CSV and XLSX structural validation;
- dependency security audit;
- Vercel preview deployments;
- mechanical UI checks for changed responsive surfaces.

## Potential case-study story

### Challenge

Turn a familiar but fragile multi-tab workbook into an operations interface that is easier to scan, safer to update, and more explainable to non-technical staff.

### My role

Product discovery, workflow modeling, interaction design, frontend implementation, data integration planning, security/account setup, and deployment.

### Process

1. Profiled the existing workbook without exposing personal data.
2. Mapped client, HCA, follow-up, and assignment lifecycles.
3. Identified the key staff question: what needs attention now?
4. Designed a dashboard and structured daily workflow around that question.
5. Added stable identity and explicit state transitions.
6. Prototyped in familiar spreadsheet semantics.
7. Built a Sheet integration that can later migrate to Postgres.
8. Iteratively adapted the interface for desktop persistence and mobile thumb reach.
9. Validated behavior, build integrity, dependency safety, and deployment.

### Tradeoffs worth discussing in an application portfolio

- Familiar Sheets experience versus relational-data correctness.
- Low cost versus stronger database guarantees.
- Direct staff editing versus complete application-level auditing.
- Single status storage versus multi-status filtering.
- Persistent desktop navigation versus mobile horizontal navigation.
- A floating creation action versus traditional header buttons.
- Automatic completion defaults versus user-entered historical dates.
- Demo transparency versus presenting prototype behavior as production.

### Evidence that supports HCI judgment

- Mapped task urgency into owner-filtered dashboard metrics.
- Converted hidden spreadsheet rules into explicit UI constraints.
- Preserved identity across workflow stages.
- Reduced risky row-position assumptions through stable IDs.
- Adapted a desktop operations system for touch interaction.
- Used visible errors instead of silent success.
- Designed for handoff, account ownership, and maintainer continuity.
- Kept the system’s behavior explainable to the users it serves.

## Remaining deployment items

The application implementation is complete, but live Google Sheets mode still requires:

- the authoritative native Google Sheet;
- required Sheet columns and lifecycle tabs;
- a valid service-account JSON key;
- replacement of the previously exposed OAuth secret;
- final Google OAuth callbacks;
- Vercel environment configuration;
- approved Sheet sharing;
- staff testing on a copied Sheet.

These are deliberately external prerequisites, not reasons to fake production connectivity.

## Presentation and portfolio reminder

Do not include client names, phone numbers, emails from operational records, real notes, credential values, internal Sheet URLs, or private IDs in screenshots or a case study. Use fictionalized or blurred samples and describe aggregate workflow outcomes.
