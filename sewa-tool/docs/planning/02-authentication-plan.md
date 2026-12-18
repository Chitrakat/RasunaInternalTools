# 2. Authentication Plan for the Matching App

Status: 🟡 Authentication requirements confirmed; implementation and production-account setup not started (updated 2026-12-18)

Doc 1 recommends Supabase for the database. Prefer Supabase Auth so identity and database access policies are designed together. The client confirms each staff member needs an individual account and wants admin/manager and regular-staff roles. Four accounts are needed initially. Rajan's account will be the initial admin/manager; future regular-staff accounts will have the same operational access except deletion. Staff should be able to sign in with either managed email/password or Google Workspace SSO, and the client should own the production Supabase project, billing, and recovery access. Staff: 3 now, growing, mid-low technical comfort.

## Problem

Once the caregiver-matching tool (doc 1) is deployed as a web app on Vercel, it's publicly reachable by URL unless access is locked down. Client wants only their staff (username/password) to be able to use it — not the general public.

## Options (ranked by fit for a small internal tool)

### Option A — Supabase Auth (recommended)
Use Supabase Auth with the Supabase database proposed in doc 1. Enable managed email/password and Google Workspace sign-in for the same user accounts.

### Option B — Auth.js with a separate identity strategy
Consider only if Supabase is rejected or there is a concrete requirement it cannot meet. Avoid building a custom password table unless the client accepts the added security and account-maintenance burden.

### Option C — Zero-code gate (fastest, least flexible)
- Vercel supports simple **password protection** on deployments (paid plans) or you can put the whole app behind a middleware check with one shared password.
- Fine as a stopgap, but doesn't give per-user accounts, audit trail, or easy revocation — not recommended as the long-term answer since client explicitly wants username/password per user.

## Recommendation
Use Supabase Auth. Support both managed email/password authentication and Google Workspace SSO. Link both methods to the same staff identity to avoid duplicate accounts. Revisit Auth.js only if the database/provider decision changes.

## Security Requirements (non-negotiable regardless of option chosen)
- Never implement or store plaintext passwords; rely on the selected provider's supported authentication flow.
- Protect every data read and write on the server and enforce least privilege at the database layer; client-side redirects are not authorization.
- Use HTTPS and secure session handling supported by the provider.
- Disable public self-service signup; accounts must be provisioned by an authorized admin.

## Requirements and Permissions
- ✅ Each staff member should have an individual account (no shared login).
- ✅ Four accounts are needed initially: three staff accounts plus one for the client.
- ✅ Two role classes are needed: admin/manager and regular staff.
- ✅ Rajan's account is the initial admin/manager account.
- ✅ Admin/managers and regular staff can view and maintain operational records, export data, change statuses, modify assignments, and add/edit users.
- ✅ Only admin/managers may delete or archive records. Deletion applies to caregiver, client, assignment, and uploaded-document records and must be implemented as archive/soft deletion, not immediate permanent deletion.
- 🟡 User-account removal should be performed by disabling/revoking the account rather than preserving a login in an archived business-data sense.
- ✅ The admin/manager and authorized backend administrator may add/remove users, reset passwords, revoke sessions, and recover locked accounts.
- ✅ Staff may sign in with either email/password or their Google Workspace identity.
- ✅ Google sign-in is limited to approved users on the confirmed company Workspace domain; domain membership alone does not grant access. An admin must invite/approve each account, and the company domain must be supplied during setup.
- ✅ Authentication should not add a repeated CAPTCHA challenge to normal sign-ins. Use provider safeguards and adaptive/risk-based checks rather than requiring an interactive challenge every time.
- 🟡 MFA remains optional at launch. Recommend MFA for admin/manager accounts, with a later decision to require it after staff try the workflow.
- ✅ The client will own and control the production Supabase project, billing, recovery, and administrator access.
- 🟡 Production owner and billing email are not needed during planning; provide them when creating the client-owned Supabase project. The client will also be the backup recovery administrator.

## Permission Matrix

| Capability | Admin/manager | Regular staff |
|---|---:|---:|
| View operational records | ✅ | ✅ |
| Create and edit operational records | ✅ | ✅ |
| Change statuses and assignments | ✅ | ✅ |
| Export data | ✅ | ✅ |
| Add, edit, disable, and recover users | ✅ | ✅ |
| Delete/archive business records | ✅ | ❌ |
| Reset passwords and revoke sessions | ✅ | Authorized backend administrator only |

Authorization must be enforced at the server and database layers; hiding controls in the UI is not sufficient.

## Implementation Checklist
1. ✅ Confirm roles, permissions, deletion behavior, sign-in methods, account administration, and ownership.
2. 🟡 Create the production Supabase project using the client's owner email and billing details.
3. 🟡 Configure email/password and Google Workspace providers, the allowed Workspace domain, account approval, and email/password recovery.
4. 🟡 Create the four initial accounts and assign Rajan to admin/manager; confirm the roles for the other initial accounts before launch.
5. 🟡 Implement the permission matrix with database row-level security and server-side authorization.
6. 🟡 Test email/password sign-in, Google sign-in, account linking, invitations, role changes, archive restrictions, disabled-account access, session revocation, and recovery.
7. 🟡 Document client-owned production access, the backup recovery administrator, and the account-provisioning procedure.
