# Database schema and migration handoff

## Production setup order
For an existing deployment, inspect actual tables and back up the branch before additive changes. Do not rerun the whole bot setup to enable accounts.
1. `database/neon-setup.sql`: base telegram_chats, telegram_messages, tutor_applications, bot_requests.
2. `database/004-accounts.sql`: nine Better Auth/application account tables, indexes, parent/profile trigger and server-only RLS.
3. `database/005-applications-plans.sql`: adds application details/documents and subscription_plans with three provisional default rows.
4. `database/006-application-review-history.sql`: adds private admin notes and application decision history; apply before deploying the review-history UI.
5. `database/007-student-age-gate.sql`: adds self-declared DOB/account type fields; the database trigger rejects any independent account younger than 13 and assigns only parent or student roles.
6. `database/008-managed-children.sql`: adds minimal parent-owned records for children who do not have accounts.
7. `database/009-manual-billing-setup.sql`: adds disabled-by-default bilingual billing settings, payment destinations and editable plan durations.
8. `database/010-manual-payments.sql`: adds private payment requests, review events and subscription records; R2 access uses the payment proof route.
10. `database/012-classes-calendar.sql`: adds private classes, attendance, progress notes and class event history; the validation trigger checks linked tutors, subscription learner, plan session allowance and schedule overlaps.
11. `database/013-verified-telegram-linking.sql`: adds expiring one-time account link tokens, account/chat links, revocation/audit history and server-only role-scoped bot read functions. It belongs in the Better Auth Neon database; Telegram bot inbox storage can remain on the configured bot store.
12. `database/014-telegram-notification-outbox.sql`: adds a private, deduplicated Telegram notification queue with bounded exponential retry metadata; revoking a Telegram link cancels undelivered notices.
13. `database/015-testimonial-moderation.sql`: adds private account submissions, explicit public-display consent timestamp, admin approval/rejection and decision history. Existing demo cards remain labeled when live testimonials are not configured; historical Lovable testimonial rows are not copied automatically.

Owner confirmed migration 005 was applied on 2 December 2026. This handoff session has not confirmed migrations 006–015 in Neon. Apply only after backup, in numeric order, before deploying code that reads those tables. 005 is repeatable and inserts plans ON CONFLICT DO NOTHING, preserving administrator edits.

## Tables
- telegram_chats: bigint chat id, first name/username, untrusted legacy is_admin, pending action, linked/last-seen timestamps. No verified account-link column/workflow yet.
- telegram_messages: unique update id, chat id, text, raw incoming JSON, created timestamp. Dedupe by update id.
- tutor_applications: UUID, applicant/contact/teaching/reference fields, status/created_at; 005 adds email/gender/kebele/woreda/zone/region/documents JSONB. Documents metadata includes kind/key/name/size/type; contents are R2 only.
- bot_requests: UUID, chat id, kind/body, open/resolved status, created timestamp. No receipt/progress/real booking semantics.
- subscription_plans: fixed string IDs, editable name/price_etb/period/summary/features[]/permissions[]/featured, sort and updated_at.
- bpt_user: UUID primary key with no DB default; unique email and normalized email index; verification flag, name and timestamps.
- bpt_session: UUID without default, token, user FK, expiry, IP/user-agent.
- bpt_account: provider/account identity, user FK, password hash/tokens/expiry.
- bpt_verification: identifier/value/expiry and timestamps.
- bpt_rate_limit: UUID without default, unique key, count and epoch milliseconds.
- bpt_profiles: user FK, display name/photo reference/preferences.
- bpt_roles: user FK + checked parent/student/tutor/admin role; protected from profile edits.
- bpt_family_invitations: parent FK, recipient email, status, expiry, unique parent/email.
- bpt_family_relationships: parent/student FKs, accepted/revoked, unique pair and no self-link.
- bpt_managed_children: parent-owned minimal name/grade record and timestamped guardian attestation; no independent child login.
- tutor_application_reviews and bpt_tutor_accounts: admin review notes/decisions and explicit approved-applicant to verified-user link.
- bpt_billing_settings, payment_destinations, bpt_payment_requests, bpt_payment_review_events, bpt_subscriptions: billing policy/config, private proof metadata, reasoned review and plan snapshot/entitlement.
- bpt_classes, bpt_class_attendance, bpt_class_progress_notes, bpt_class_events: private one-time class records, meeting links, attendance/progress and audit history. Session allowance and overlap checks run through a database trigger.
- bpt_telegram_link_tokens, bpt_telegram_account_links, bpt_telegram_link_events: hashed single-use chat link tokens, verified account links and revocation history; database functions provide role-scoped bot reads without relying on legacy Telegram admin flags.
- bpt_telegram_notification_outbox: deduplicated bilingual notices, claim/lease, retry count/backoff and delivery status; a disconnected chat cancels its pending queue.
- bpt_testimonials and bpt_testimonial_reviews: parent/student submissions, consent time, private pending/rejected records, publicly rendered approved records and moderator decision history.

Account IDs are generated in application code via crypto.randomUUID. Trigger creates a parent role and profile when a user is inserted; no admin automatic assignment. Family acceptance consumes invite and creates relationship in one CTE. Account HTTP adapter does not support interactive transactions; use single-statement operations or DB triggers for atomic changes.

## Two database histories
`database/` SQL is the external Neon deployment path. `drizzle/schema.ts` plus `drizzle/migrations/` represent Lovable Cloud fallback history, including old profiles/roles/testimonials from the former auth implementation. These are not interchangeable migrations: review before applying anything to Neon. Do not replace Better Auth permissions with old fallback user_roles or first-user-admin behavior. Never alter managed neon_auth or auth/storage schemas.

Application tables should remain server-only; no browser/service-owner credentials. On Lovable Cloud, additive changes need explicit RLS/grants with policies only for justified access. On Neon, the owner transport is privileged: server checks are mandatory because ownership can bypass row-level restrictions. Audit runtime DB privileges before real launch; do not claim owner connection is least-privileged.

## Planned additive models (design proposal, not migrations)
Managed-child records, tutor review history, student age fields, disabled-by-default billing, manual payments, tutor account linking, classes/calendar, verified Telegram linking/notifications and testimonial moderation are versioned in `database/006`–`015`. Broader immutable cross-domain audit events and a scheduled retry runner remain future work. Define ownership/roles, unique constraints and safe state transitions before exposing each model.

## Backup obligations
ZIP is not a database export. Owner must back up Neon and restore-test in an isolated branch before pilot. Do not copy real child, payment, session or tutor-file records into Codex prompts/tests. Use synthetic fixtures. Review cascading deletes against retention/legal needs before extending account lifecycle.
