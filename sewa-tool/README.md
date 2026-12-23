# Rasuna Internal Tools

Next.js tools for Rasuna operations and document generation.

## Operations data modes

### Workbook demo

The default development mode reads `template/RASUNA Master Operations.xlsx`. Follow-up demo changes remain in browser storage and do not modify the workbook.

### Google Sheets pilot

Set `OPERATIONS_DATA_SOURCE=sheets` only after one authoritative native Google Sheet has been selected and hardened.

Required server configuration is documented in [.env.example](.env.example). Do not commit `.env` files or downloaded Google credentials.

The Google Cloud service account is a different credential from the OAuth client used for staff sign-in:

- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` support individual Google sign-in.
- `GOOGLE_SERVICE_ACCOUNT_JSON` or its base64 form is used only by the Next.js server to access Sheets.
- Share the authoritative Sheet with the service account's `client_email`.
- `APPROVED_STAFF_EMAILS` is the allowlist; domain membership alone does not grant access.
- Keep `OPERATIONS_AUTH_REQUIRED=true` whenever `OPERATIONS_DATA_SOURCE=sheets`.

For this Vercel deployment, register the exact Google OAuth callback rather than the site root:

- `https://rit-five-iota.vercel.app/api/auth/callback/google`
- `https://rit-git-mvp-chitrakats-projects.vercel.app/api/auth/callback/google`

The downloaded OAuth client secret must never be placed in `.env.example`, committed, or uploaded in chat. Rotate a client if its secret is exposed.

Configure these Sheets API tabs and columns before enabling writes:

| Tab | Required identity and write fields |
|---|---|
| `CLIENT PIPELINE` | `Internal Client ID`, `Client Name`, lifecycle/audit fields |
| `SERVING CLIENTS` | `Internal Client ID`, `Client Name`, lifecycle/audit fields |
| `Archive` | `Internal Client ID`, `Client Name`, lifecycle/audit fields |
| `HCA APPLICANTS` | `Internal HCA ID`, `HCA Name`, lifecycle/audit fields |
| `READY TO WORK HCA` | `Internal HCA ID`, `HCA Name`, lifecycle/audit fields |
| `ACTIVE EMPLOYEES` | `Internal HCA ID`, `HCA Name`, lifecycle/audit fields |
| `DAILY FOLLOW-UP` | Stable ID, subject, action, owner, due date, audit, version fields |
| `ASSIGNMENT HISTORY` | Assignment ID, client/HCA IDs and names, dates, status, audit, version |

Each record tab used for writes must include:

- `Lifecycle Stage`
- `Record Status`
- `Created By`
- `Created At`
- `Updated By`
- `Updated At`
- `Version`

Protect ID, audit, version, and configuration columns while allowing staff to edit approved operational fields.

## Development

```bash
npm install
npm run dev
```

## Validation

```bash
npm run lint
npx vitest run
npm run build
```

Test all Sheet mutations against a copied test Sheet before configuring the authoritative `GOOGLE_SHEETS_SPREADSHEET_ID`.
