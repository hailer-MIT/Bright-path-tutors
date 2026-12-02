# Verification record and suggested tests

## Run during this export
Command: `bunx vitest run --maxWorkers=2`, 2 December 2026 UTC.
Result: **10 test files passed; 29 tests passed**.
Files: account-db, account-email, account-ids, account-origin, account-policy, admin-access, admin-endpoints, app-routing, store, uploads.

Better Auth printed two schema-validation errors in account-ids tests. Those tests construct auth with deliberately fake database credentials and assert options; process exited successfully. This is a test-isolation caveat, not evidence of a live outage and not a live schema pass.

No manual build/typecheck, fresh browser app verification, live account sign-in, real R2 upload, schema migration, deployment or webhook change was performed in this handoff task. Available build-error log was absent during initial inspection. Existing historical live confirmations are documented separately.

## What tests establish
Selected account configuration, UUID/IP settings, origin, email provider handling, policy/legacy denial, private-handler denial cases, storage transport, routing structure and basic per-file limits. They do not establish full deployment success, all allowed paths, real email inbox delivery or production account/data isolation.

## First production acceptance checklist
Use owner-approved synthetic inputs, real verified session and deployed state, not signed-out/demo-only checks:
- Signup/verify/sign-in/reset/sign-out; verify same canonical origin.
- Ordinary account cannot retrieve admin lists, change status, save plans or open document URL.
- Admin application submission/read/download/approve/reject with actual R2+Neon; row/object references match.
- Private documents 403 signed out/non-admin, 404 invalid/missing key, successful authorized read; no public bucket access.
- Plans edit/readback persists across refresh; missing-table behavior understood, not confused with successful save.
- Actual bot request handled and still resolved after refresh; report error if not.
- Sign-out + Back/refresh/direct server function cannot retrieve cached private data.
- Measure deployed auth CPU/rate-limit failures independently from homepage; verify plan requirements before pilot.

## Add tests with each future rule
Age 12/13 boundaries and server bypass; parent/child cross-family denial and revocation; tutor assignment isolation; admin role cannot be user-edited; plan snapshot/version and quota boundaries; payment duplicate/replay/amount/state transitions; screenshot access/type/size/body limits; link-token expiry/reuse/wrong account; attendance corrections/audit; outbox retry idempotence. Tests must assert concrete behavior, not copy/styling/snapshots or unconditionally true statements.

## Packaging acceptance
Package entries are inspected recursively, including hidden files; excluded repository metadata, dependencies, build output and private environment files. A manifest allows integrity checks. Source references to generated publishable/browser configuration are not private service credentials and remain necessary source; never share private environment values. Test fixtures contain deliberately fake credentials, not production secrets.
