# Rasuna Operations MVP: Client Review and Requirements

Status: 🟡 Ready for client review (updated 2026-12-18)

## Purpose

This document explains the proposed first version in plain language. It is meant for the owner and staff to review before development starts.

The proposed MVP will:

- Use the existing Google Sheet as the place where information is stored.
- Add a simple web dashboard for daily work.
- Make notes and follow-ups easier to add, find, complete, and track.
- Avoid moving all information into a new database at this stage.

This first version is not intended to replace every spreadsheet and office process. It is a focused test of the most important daily workflow.

## What the MVP Will Do

### 1. A Daily Dashboard

The web dashboard will show:

- Follow-ups due today
- Overdue follow-ups
- Open work
- Work completed this week
- Client pipeline counts
- Caregiver applicant, ready-to-work, and active counts
- Records missing an owner, due date, ZIP code, or status
- A staff-member filter, such as "Kathleen", "Binay", or "All staff"

The dashboard will answer:

> "What needs attention today, and who is responsible for it?"

### 2. Notes and Follow-Ups

Staff will be able to:

- Add a new note
- Mark whether the note needs action
- Assign an owner
- Set a due date
- Choose a status
- Record the result of the follow-up
- Mark it complete
- Cancel it without deleting the history
- Find and update an earlier item

Every new update will be a separate row. Staff will not need to keep adding more text to an old note cell.

### 3. Search and Filters

Staff will be able to find follow-ups by:

- Client or caregiver name
- Owner
- Type
- Status
- Due date
- Open, overdue, or completed work

### 4. Safe Updates

The app will:

- Check that the correct Google Sheet is being used
- Add one row for one new note
- Find the correct row even if the Sheet has been sorted
- Show an error instead of pretending a save worked
- Refresh the dashboard after a successful update

### 5. Individual Staff Access

Each approved employee will use their own login. The MVP will support:

- Regular staff
- Admin/manager
- Staff who can be removed or disabled

The MVP will not have one shared password for everyone.

## What the MVP Will Not Do

The first version should stay focused. It will not include:

- Automatic caregiver-to-client matching
- Distance or ZIP-code calculations
- Full client record editing
- Full caregiver record editing
- Assignment history
- Email or text reminders
- Repeating tasks
- Automatic messages to families or caregivers
- Importing all old Verveware history
- Connecting the website's caregiver application form
- Replacing Google Sheets with a full database

These can be considered after the daily dashboard and follow-up process have been tested.

## Problems With the Current Workflow

### Several updates are stored in one cell

Notes, actions, and results can grow inside one row or cell. This makes it difficult to know:

- What changed
- When it changed
- Who made the change
- Which item is still open

**Improvement:** create one row for each meaningful note or action.

### Notes and tasks are mixed together

A row may be only a historical note, an open task, or both. This makes the dashboard unsure whether it should count the row as work that needs attention.

**Improvement:** add a clear "Action Required" choice. A note can be history only, or it can create a follow-up.

### The dashboard does not clearly show each person's daily workload

Staff currently need to scan the Sheet to determine:

- What is overdue
- What belongs to them
- What has already been completed
- What has no owner

**Improvement:** show a daily dashboard with owner filters and overdue highlights.

### Open work can lack an owner or due date

If an actionable row has no owner or follow-up date, it is easy for the item to be missed.

**Improvement:** when "Action Required" is Yes, require an owner and due date.

### Status choices can be inconsistent

Different words, spelling, blanks, and old status values can cause dashboard counts to be wrong.

**Improvement:** use dropdown choices for status, owner, type, and "Action Required."

### Row order cannot be trusted as an identity

Rows can move when staff sort, insert, or filter the Sheet. If the web app thinks "row 25 is Kathleen's item," it may update the wrong record after the Sheet order changes.

**Improvement:** give every follow-up a permanent ID that stays with it wherever the row moves.

### The same person can appear on multiple tabs

A caregiver may appear as an applicant, ready to work, and active. A client may appear in the pipeline and in the archive.

**Improvement:** for the MVP, show each tab accurately but do not automatically merge people. Merging should require a staff review so two different people are not combined by mistake.

### Multiple copies could create conflicting information

If the same workbook is saved on several computers or copied in Drive, the web app and staff may see different versions.

**Improvement:** choose one authoritative Google Sheet and retire other editable copies.

### The current Sheet can change in ways the app cannot predict

Renaming a tab, moving columns, or changing headers may break the connection.

**Improvement:** agree on fixed tab names and column positions, and protect headers from accidental changes.

### The existing dashboard formulas can become unreliable

Broken references can produce incorrect totals or stop the dashboard from updating.

**Improvement:** calculate the web dashboard directly from the Sheet's data and show a warning if the Sheet format changes.

## Clarifications Needed for the MVP

Please answer these before development begins.

### The main Google Sheet

1. Is the working file a real Google Sheet, or is it an Excel file stored inside Google Drive?
2. What is the link to the one Sheet staff should use?
3. Who owns that Google Sheet?
4. Are there any other editable copies? If yes, which ones should stop being used?
5. Who is allowed to edit the Sheet directly?

### Notes and follow-ups

6. Should one row represent one note or update?
7. What makes a row "action required"?
8. Which statuses should we use?
9. Should the status choices be: `Open`, `In Progress`, `Done`, and `Cancelled`?
10. When is a row considered complete?
11. Does every open action need a due date?
12. Does every open action need an owner?
13. Should completed work stay visible in the same Sheet, or move to a history area?
14. If staff add a correction, should they edit the old row or add a new update?

### Daily dashboard

15. What should be the first things staff see at the start of the day?
16. Should each person see only their own work by default?
17. Should managers see everyone's work?
18. Which owner names must appear in the dropdown?
19. Which client and caregiver status values should the dashboard count?
20. Is an item overdue only after its due date, or on the due date if it is still open?

### Staff access

21. What are the approved staff email addresses?
22. Who should be the admin/manager?
23. Can all staff edit all follow-ups, or only their own?
24. Can regular staff cancel a follow-up?
25. Does anyone need access to delete records?
26. Who can add or remove staff users?
27. Who is the backup person if the owner is unavailable?

### Google Sheet structure

28. Can the app team add these columns to `DAILY FOLLOW-UP`?
   - Follow-Up ID
   - Action Required
   - Completed Date
   - Created By
   - Created At
   - Updated By
   - Updated At
29. Can the main headers, tab names, and column order be kept unchanged after setup?
30. Which formulas or protected areas should the app never change?
31. Are there hidden tabs that staff use for dropdown choices or calculations?

## What the Client Needs to Provide for the MVP

### Required

- Link to the one authoritative Google Sheet
- Written approval to connect the web app to it
- List of approved staff and their email addresses
- Name of the admin/manager and backup person
- Confirmed answers to the MVP questions above
- Permission to add the small number of follow-up columns listed above
- Access for one app account that can read and update only the approved Sheet
- One person available to test and approve the workflow

### Accounts and access

The app needs access in two places:

1. **Staff login:** approved employees need to sign in to the web app.
2. **Sheet connection:** a separate app account needs permission to read and update the approved Google Sheet.

The app account should only be given access to the Sheet it needs. It should not receive access to unrelated personal or company files.

### Cost expectations

The MVP may require:

- A paid Vercel plan if the app needs private hosting features
- A Google account or Google Workspace account owned by the client
- Google Cloud setup
- A small amount of usage-based Google API cost, if the account exceeds the free allowance

The exact cost should be confirmed before production launch. The client should own the accounts and billing.

## Things Needed for More Than an MVP

If the goal later becomes a complete operations system, the client will need to provide or approve more:

### Full access and ownership

- Client-owned hosting and billing account
- Client-owned database and backup settings
- Client-owned Google, Vercel, and other service accounts
- Two recovery administrators
- Written staff permission rules
- A plan for transferring access if an employee leaves

### A real database

A Google Sheet is enough to test the workflow, but a larger system will benefit from a proper database when the app must handle:

- Many connected records
- Strict user permissions
- High-volume searching
- Automatic caregiver matching
- Reliable assignment history
- Complex reporting
- File uploads
- Higher traffic
- Stronger audit and recovery requirements

Moving to a database would be planned and tested. It would not happen silently during the MVP.

### Additional business decisions

- Full client life cycle after CCU approval
- Meaning of archive versus inactive or closed
- Stable client and caregiver IDs
- Availability format
- Language and travel preferences
- Assignment start/end rules
- Historical assignment data
- Required fields for clients and caregivers
- What can be deleted versus archived
- Email or text notification rules
- Data-retention and backup requirements

### Additional costs

A full system may require paid services for:

- Hosting
- Database storage
- Automatic backups
- Sign-in and user management
- Email or SMS messages
- Address or ZIP-code lookup
- File storage
- Monitoring and support

## Recommended Ways to Improve the Workflow

1. Add one row for every new note or update.
2. Keep tasks and historical notes separate with "Action Required."
3. Require an owner and due date for every open action.
4. Use the same dropdown choices everywhere.
5. Keep one authoritative Google Sheet.
6. Use permanent IDs instead of row numbers.
7. Protect header rows, formulas, and configuration cells.
8. Use the web app for daily follow-up entry.
9. Do not allow the app to edit columns that staff have not approved.
10. Review the workflow with staff after a short pilot before building more features.

## Suggested MVP Review Meeting

The owner and one or two daily users should review:

1. The dashboard layout
2. What counts as due or overdue
3. How a note becomes a follow-up
4. Required owners and statuses
5. Who can edit each item
6. How staff will use the Sheet during the pilot
7. Which copy of the Sheet is authoritative
8. Which accounts and permissions can be approved

## Success Criteria

The MVP is successful if:

- Staff can see their daily work without searching through the whole Sheet.
- A new note can be added from the app and appears once in the Google Sheet.
- A completed or cancelled follow-up still has a clear history.
- Sorting the Sheet does not cause the app to update the wrong item.
- The web totals match the Sheet.
- Staff cannot sign in without approval.
- Staff describe the workflow as faster and clearer than the current process.

## Next Step

Complete the clarification questions, identify the authoritative Google Sheet, and approve the required access. Development should begin only after the Sheet structure and staff responsibilities are confirmed.
