# Phased continuation plan and acceptance criteria

The owner approved the broad sequence. This is a continuation plan, not authorization to implement everything at once. Finish the smallest coherent next task, test it and summarize before moving on. Dependencies and business answers must be explicit.

## Phase 0 — finish acceptance of existing changes
- Confirm 005 applied and latest Worker deployment/binding.
- Verify tutor upload → database record → private admin read → approval readback end-to-end with synthetic records.
- Reproduce Mark handled; exact owner-reported error still missing. Avoid guessing it is solved by a toast.
- Verify administrator plan save → public pricing readback; confirm actual terms remain placeholders.
- Check safe rollback/recovery, failed-upload orphan cleanup needs, anonymous upload abuse/body limits, file-content validation and document retrieval controls.
Acceptance: live signed-in flow verified; unprivileged access denied; no private URLs exposed; test evidence recorded. Owner action required for production secrets/data/provider controls.

## Phase 1 — finish site-wide look and feel
Already done: Raey branding, profile menu, persistent language switch and translated public shell/core pages. Next: translate auth/reset/account/apply/tutors/admin/demo texts, dynamic status/toasts/dialogs/validation; native-speaker review; check desktop/mobile overflow and language persistence. Keep compatibility identifiers unchanged. Resolve support mailbox and Telegram handle with owner. Do not change application logic purely for styling.

## Phase 2 — tutor recruitment and vetting
Already code exists: detailed form, private required/optional docs, admin details/links and approve/reject. Next: comprehensive detail view (bio/references/Telegram), review notes/history/reviewer timestamps, agreed safeguarding checklist, safe access/cleanup/retention; approved public tutor profiles and explicit tutor-account association. No automatic tutor privilege just because someone submitted a form. Public directory currently samples, not approved applicants.
Acceptance: anonymous application accepted safely; ordinary accounts cannot review; only verified admin can transition; public profile excludes sensitive recruitment records; audit entry records decisions. Owner supplies safeguarding/retention requirements.

## Phase 3 — family/student registration, role routing and plans
Replace main Open demo action with real role-aware entry while retaining labeled sample tour. Generic existing signup defaults parent; build deliberate parent, student 13+ and tutor onboarding with protected role assignment. Managed under-13 children are records under parent control, not independent email accounts. Implement student age validation server-side and form boundary; tests for 12 rejected / 13 allowed and parent-owned management.

Version agreements and snapshot selected plan/terms at enrollment; admin editing must not silently rewrite previously accepted agreements/allowances. Current strings do not enforce quotas. Define family-link revocation and identity safeguards.
Acceptance: user enters correct private dashboard; parent manages only own authorized children; 13+ registration boundary works; tutor/admin cannot be self-selected to gain privilege; accepted terms and plan version saved. Prices/terms need owner answers.

## Phase 4 — manual payments
Display owner-provided destination on bot and website; unique payment reference tied to enrollment/amount; private screenshot upload; pending/approved/rejected review with reason/reviewer/timestamp; receipt and subscription activation only after admin approval. Prevent duplicate approval, double credit and mismatched family access. Telegram claim alone never activates anything. Add website fallback and audit record.
Acceptance: submit → admin review → receipt/entitlement readback; reject leaves inactive; replay cannot double-credit; unrelated family/tutor cannot see proof. Owner supplies destination and commercial/refund policy.

## Phase 5 — classes, calendar, attendance and progress
Admin/tutor scheduling with manually entered Zoom/Meet link, assignment constraints and collision checks. Student/tutor calendars; parent view for authorized child. Attendance authoring and corrections, weekly notes/progress with limited access; link visibility limited to relevant class users. Store timezone/recurrence deliberately.
Acceptance: assigned users see correct upcoming classes; unrelated users cannot fetch links/notes; attendance corrections audited; parents see only linked child's progress. No automated Zoom provisioning/in-app conferencing.

## Phase 6 — verified Telegram linking, role menus and notifications
One-time short-lived website-issued link token, authenticated owner confirmation, chat binding/revocation and role checks. Separate menus by real role without self-admin. Payment-photo ingestion to private storage only after link authorization. Notification outbox/history, retries and delivery status; save incoming and outgoing messages and action records with agreed privacy/retention. Admin notification management must select only verified authorized recipients.
Acceptance: wrong/expired/reused link rejected; unlinked chat sees no private data; role changes/revocation apply to bot; failed sends logged safely/retryable; every payment/attendance/admin event audit-recorded. Test separate bot first; no surprise live webhook switch.

## Secondary backlog
Portable testimonial submission/moderation; export/deletion workflows; pagination/search for applications/requests; reconciliation/ops reporting after core flow. Keep backups/restore, rate-limit tests, Workers auth CPU, cross-family isolation and sign-out acceptance on the pre-pilot checklist.

## Explicitly deferred
Automated payment gateway, tutor payouts automation, in-app chat/video, automated Zoom/Meet creation, LMS/content/quizzes, native apps, sophisticated analytics, self-managed Hetzner without measured justification and maintainer.

## Release gate
Do not open real-child pilot solely because public pages look polished. Verify private permissions, managed-child/consent behavior, paid-plan access, safeguarding process, uploads, payment review, backup restore, deployment reliability and email/Telegram delivery. Report each unverified gate to owner; do not invent completion.
