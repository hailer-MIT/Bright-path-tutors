# Phased continuation plan and acceptance criteria

The owner approved continuing the broad sequence. Keep implementing coherent slices; business decisions and live-only steps are called out where needed.

## Phase 0 — finish acceptance of existing changes
- Confirm 005 applied and latest Worker deployment/binding.
- Verify tutor upload → database record → private admin read → approval readback end-to-end with synthetic records.
- Reproduce Mark handled; exact owner-reported error still missing. Avoid guessing it is solved by a toast.
- Verify administrator plan save → public pricing readback; confirm actual terms remain placeholders.
- Check safe rollback/recovery, failed-upload orphan cleanup needs, anonymous upload abuse/body limits, file-content validation and document retrieval controls.
Acceptance: live signed-in flow verified; unprivileged access denied; no private URLs exposed; test evidence recorded. Owner action required for production secrets/data/provider controls.

## Phase 1 — finish site-wide look and feel
Already done: Raey branding, profile menu, persistent language switch and broad English-keyed Amharic coverage across public shell, auth/reset/account/apply/tutors/admin/demo and the new student/tutor/calendar flows. Missing dynamic strings fall back to English; native-speaker review, desktop/mobile overflow and language persistence still need acceptance. Keep compatibility identifiers unchanged. Resolve support mailbox and Telegram handle with owner.

## Phase 2 — tutor recruitment and vetting
Already code exists: detailed form, private required/optional docs, admin details/links and approve/reject. The comprehensive admin detail panel for bio/references/Telegram/document metadata was added 2 Dec 2026; live flow still needs acceptance. Admin-only review notes/history and explicit tutor-account association are implemented: a verified matching-email user receives tutor role only after admin approval and explicit linking. Apply migrations 006 and 011 before deploy. Upload handling enforces a 20 MB aggregate limit, validates PDF/JPG/PNG signatures and attempts cleanup after failed writes when R2 delete is available. Next: agreed safeguarding checklist and safe upload retention; public tutor profile opt-in and linkage to assigned classes. Applications alone never grant tutor privilege. Public directory remains sample-only.
Acceptance: anonymous application accepted safely; ordinary accounts cannot review; only verified admin can transition; public profile excludes sensitive recruitment records; audit entry records decisions. Owner supplies safeguarding/retention requirements.

## Phase 3 — family/student registration, role routing and plans
Replace main Open demo action with real role-aware entry while retaining labeled sample tour. Signup now offers parent/student; a self-declared DOB is checked against Addis Ababa time in the UI and insert trigger, roles are limited to parent/student at signup, and the signup identity fields are immutable. Added a private student dashboard and parent-only minimal managed-child records (name + grade, no login), with timestamped self-attestation of guardian status and under-13 age. Apply `database/007-student-age-gate.sql` and `database/008-managed-children.sql` before deploying. Parent identity verification and child-link/revocation policy remain open. Add boundary tests for 12 rejected / 13 allowed and parent-owned child management before production acceptance.

Version agreements and snapshot selected plan/terms at enrollment; admin editing must not silently rewrite previously accepted agreements/allowances. Current strings do not enforce quotas. Define family-link revocation and identity safeguards.
Acceptance: user enters correct private dashboard; parent manages only own authorized children; 13+ registration boundary works; tutor/admin cannot be self-selected to gain privilege; accepted terms and plan version saved. Prices/terms need owner answers.

## Phase 4 — manual payments
Admin billing setup and manual payment flow are implemented. The owner configures Telebirr/CBE Birr destinations, bilingual plan agreement/refund text, plan durations and explicitly confirms activation on approval. The enable switch fails closed until those values, positive plan prices/durations, and an active destination exist. Authenticated parent/student submits private screenshot/PDF with a unique reference; server snapshots learner/plan/destination/terms; admin approves or rejects with reason and reviewer timestamp; approval creates exactly one active subscription by single SQL statement. Apply `database/009-manual-billing-setup.sql` and `database/010-manual-payments.sql`. Live payment acceptance remains unverified. Telegram claims alone never activate anything.
Acceptance: submit → admin review → receipt/entitlement readback; reject leaves inactive; replay cannot double-credit; unrelated family/tutor cannot see proof. Owner supplies destination and commercial/refund policy.

## Phase 5 — classes, calendar, attendance and progress
Implemented first slice: admin schedules a one-time class against an active subscription and explicitly linked tutor, selecting duration, subject, provider and private HTTPS meeting URL. The server verifies the learner/subscription/tutor relationship, checks saved session allowance, and rejects tutor/learner time overlaps. Student and tutor dashboards, admins and authorized linked parents see role-scoped classes; class URLs are returned only after those checks. Tutor/admin can save attendance and a per-class progress note; events are recorded. The selected display/input zone is Africa/Addis_Ababa. Apply `database/012-classes-calendar.sql` or the matching Drizzle migration before deploy.
Remaining: rescheduling/cancellation business rules and UI, recurring classes, richer calendar navigation, learner-specific progress history and live permission/overlap acceptance. No automated Zoom provisioning or in-app conferencing.
Acceptance: assigned users see correct classes; unrelated users cannot fetch links/notes; attendance corrections are audited; parents see only linked learner information.

## Phase 6 — verified Telegram linking, role menus and notifications
Implemented first slice: signed-in account creates a 10-minute random deep-link token; only its hash is stored; one private Telegram `/start` consumes it, with active chat/account uniqueness, account-side disconnect and linked/revoked audit events. Link payloads are redacted before incoming updates are retained. The linked bot menu shows role-scoped real class links and recent tutor notes; payments/rescheduling stay unavailable until safe workflows exist. Payment and class actions can enqueue deduplicated bilingual notices; claimed deliveries get bounded backoff and disconnect cancels pending notices. Retries run when another linked event/message invokes delivery, not from a scheduled worker. Database-free demo mode still uses samples. Apply migrations 013–014 to the Better Auth Neon database and configure the confirmed `TELEGRAM_BOT_USERNAME`; no production webhook switch was made.
Remaining: verify wrong/expired/reused token, cross-account/revocation, and failed-send retry behavior in deployed setup; agree queue retention; decide on payment-photo intake only after linked-account and private-storage acceptance. Admin notification management must select only verified authorized recipients.
Acceptance: wrong/expired/reused link rejected; unlinked chat sees no private data; revocation blocks reads; failed sends are safely retryable; account/admin actions remain website-only. Use a separate test bot before production cutover.

## Secondary backlog
Implemented: parent/student account testimonial submission in English and/or Amharic, explicit consent before public display, maximum three submissions per account per 90 days, private admin approve/reject with history, and public rendering only after approval. Apply migration 015; old demo testimonials are labeled when live records are not configured, and historical Lovable rows are not auto-imported. Remaining: export/deletion workflows; pagination/search for applications/requests; reconciliation/ops reporting after core flow. Keep backups/restore, rate-limit tests, Workers auth CPU, cross-family isolation and sign-out acceptance on the pre-pilot checklist.

## Explicitly deferred
Automated payment gateway, tutor payouts automation, in-app chat/video, automated Zoom/Meet creation, LMS/content/quizzes, native apps, sophisticated analytics, self-managed Hetzner without measured justification and maintainer.

## Release gate
Do not open real-child pilot solely because public pages look polished. Verify private permissions, managed-child/consent behavior, paid-plan access, safeguarding process, uploads, payment review, backup restore, deployment reliability and email/Telegram delivery. Report each unverified gate to owner; do not invent completion.
