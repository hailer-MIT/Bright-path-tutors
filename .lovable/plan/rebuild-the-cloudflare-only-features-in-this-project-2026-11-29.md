# Rebuild the Cloudflare-only features in this project

## Why the link alone is not enough
The deployed site was already fetched and its browser bundles inspected. A public site only ships minified browser code; the server code (auth handlers, database schema, admin actions) and the source repo/branch/commit are never served. So the features can be recreated from observed behaviour, not copied.

## Features to recreate (as seen on the deployment)
1. Sign up, sign in, email confirmation, password reset.
2. Account profile: display name, preferred language (English/Amharic).
3. Roles: admin, teacher, parent, student, stored in a protected roles table; first admin bootstrapped safely.
4. Tutor application wizard saves to the database; admin approves/rejects on a protected admin page.
5. Parent–family invitations (send, accept, decline).
6. Telegram admin: list linked chats and send notifications only for signed-in admins (closes the current unauthenticated server functions).
7. Bilingual (English + Amharic) testimonials.
8. Existing design, demo dashboards and Bright Path Tutors name stay unchanged.

## Build order
1. Auth + profiles + roles.
2. Protected admin layout.
3. Tutor applications table + wizard wiring + approve/reject.
4. Family invitations.
5. Telegram admin gating.
6. Bilingual testimonials.
7. Tests for role checks and invitation rules; push to GitHub automatically.

## Technical details
- Stack choice depends on the open Dependencies answer:
  - Default (works here end to end): Lovable Cloud auth + Postgres with RLS, `user_roles` + `has_role()` security-definer function, server functions with auth middleware.
  - If Better Auth + Neon is approved: add `better-auth`, `@neondatabase/serverless`, Drizzle schema and `wrangler.toml`; code is written here but Neon credentials and live testing happen in your local setup.
- Telegram server functions get admin-role checks.
- Cloudflare redeploy happens only after this is merged, so the current Worker is not overwritten with fewer features.

## Optional ideas
- Referral codes for parents.
