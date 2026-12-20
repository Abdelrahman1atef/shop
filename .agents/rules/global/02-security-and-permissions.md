# Security And Permissions


## What the code does today

One role per staff user, and no customer accounts. The vocabulary is exactly two values, `admin` and `supplier`, declared in `packages/shared/src/domain/shop.ts`. A role is fixed by the application: `admin-web` runs as admin, `supplier-web` as supplier, `customer-web` has no role at all. No user record, session, token or permission grant is stored anywhere, and none may be added as part of the current work.

Authorisation is the `role` the app supplies on every staff command, checked in `packages/shared/src/data/shop_commands.ts` before a mutation applies, plus the per-screen scoping that follows from it (a supplier sees and edits only its own listings). That is the whole access model: keep it. Do not invent roles, do not add granular permissions, do not add a second role to a user, and do not add an approval step that stands between a user and access.

Deny by default still holds. Fail closed, bind parameters, allowlist fields, keep secrets and sensitive PII out of logs, scan uploads before they become usable evidence, and keep sensitive files on authorised private streaming rather than public links.

## Future backend target, not a description of this code

The paragraph below is the production authentication and authorisation design for when a backend exists. None of it is implemented in this repository today, and nothing in it may be assumed to be present while reviewing current code.

Deny by default. Distinct customer/admin principals, exact credential channels; admin cookie only, mobile customer bearer only. Sanctum, policy per operation/record, fresh active/auth_version/grant on every request including replay; scope nested resources and return 404 for foreign resources. MFA current session for finance and protected owner operations (except approved bootstrap/challenge/logout). No owner wildcard or self-check stock adjustment. Session/CSRF isolation, regenerate session, HTTPS, Secure HttpOnly cookie, exact CORS, no tokens in browser storage. Fail closed for DEP-018/022 and G03. Scan uploads before usable evidence ID, private authorized streaming, no public sensitive links. Parameter binding; field allowlists; no PAN/CVV, secrets or sensitive PII logs. Initial S02 limits (120/min public IP/principal, login 5/min identity+IP plus aggregate IP, checkout 10/min, sensitive 20/min, upload 10/min). Verify current permission under mutation lock; deny stale revocation and prevent last-owner lockout. Do not invent roles. Read S02 §1/8, S03 §6/10/11 and S04 §12.



Authority: S05 §7 and the scoped sources listed in docs/README.md.
