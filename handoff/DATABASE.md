# Database schema and migration handoff

## Production setup order
For an existing deployment, inspect actual tables and back up the branch before additive changes. Do not rerun the whole bot setup to enable accounts.
1. `database/neon-setup.sql`: base telegram_chats, telegram_messages, tutor_applications, bot_requests.
2. `database/004-accounts.sql`: nine Better Auth/application account tables, indexes, parent/profile trigger and server-only RLS.
3. `database/005-applications-plans.sql`: adds application details/documents and subscription_plans with three provisional default rows.

Owner previously confirmed all nine account tables; application of 005 remains unconfirmed. A successful health SELECT 1 does not prove this schema is complete. 005 is repeatable and inserts plans ON CONFLICT DO NOTHING, preserving administrator edits.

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

Account IDs are generated in application code via crypto.randomUUID. Trigger creates a parent role and profile when a user is inserted; no admin automatic assignment. Family acceptance consumes invite and creates relationship in one CTE. Account HTTP adapter does not support interactive transactions; use single-statement operations or DB triggers for atomic changes.

## Two database histories
`database/` SQL is the external Neon deployment path. `drizzle/schema.ts` plus `drizzle/migrations/` represent Lovable Cloud fallback history, including old profiles/roles/testimonials from the former auth implementation. These are not interchangeable migrations: review before applying anything to Neon. Do not replace Better Auth permissions with old fallback user_roles or first-user-admin behavior. Never alter managed neon_auth or auth/storage schemas.

Application tables should remain server-only; no browser/service-owner credentials. On Lovable Cloud, additive changes need explicit RLS/grants with policies only for justified access. On Neon, the owner transport is privileged: server checks are mandatory because ownership can bypass row-level restrictions. Audit runtime DB privileges before real launch; do not claim owner connection is least-privileged.

## Planned additive models (design proposal, not migrations)
Managed children/consent and relationships; tutor review notes/status history/public profiles; agreement versions/enrollment/plan snapshots; payments/private proof/review/receipts; classes/assignments/calendar/attendance/progress; one-time Telegram link tokens + verified links; outgoing notification outbox/delivery attempts; immutable audit events. Define ownership/roles, unique constraints and safe state transitions before exposing each model. No new schema for these was created by this export.

## Backup obligations
ZIP is not a database export. Owner must back up Neon and restore-test in an isolated branch before pilot. Do not copy real child, payment, session or tutor-file records into Codex prompts/tests. Use synthetic fixtures. Review cascading deletes against retention/legal needs before extending account lifecycle.
