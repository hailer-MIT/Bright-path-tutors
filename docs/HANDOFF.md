# Bright Path Tutors — Handoff to Codex (2026-12-01)

## 1. Product summary
- Online tutoring platform for Ethiopia (Addis Ababa), grades 4–12, prices in ETB, payments via Telebirr/CBE Birr (manual first).
- Brand on site: **Bright Path Tutors**. Domain bought: **raeytutors.com** (Cloudflare). A "Raey Tutors" brief exists, but do NOT rebrand pages without an explicit request.
- Hybrid architecture: website (public marketing, admin, role dashboards) + Telegram bot (notifications, quick actions). Live classes via Google Meet/Zoom links (no in-app video).
- Languages: English + Amharic text.
- Design: deep green primary + gold accent, Fraunces headings, Plus Jakarta Sans body. Mobile-first, light pages for slow connections.
- Stage: working demo with sample dashboards; v1 MVP scope to be finalised with co-founder.

## 2. Stack
- React 19 + TanStack Start v1 (Vite, file routes in `src/routes`, `src/routeTree.gen.ts` is generated), Tailwind v4, shadcn/ui.
- Hosting: Cloudflare Workers (`npm run build:workers`, `npx wrangler deploy`, config `wrangler.jsonc`). Backup: `npm run build:node` (Render/Railway).
- Database: Neon PostgreSQL via `DATABASE_URL` (all storage through `src/lib/store.server.ts`). Schemas: `database/neon-setup.sql` (bot/applications), `database/004-accounts.sql` (9 `bpt_*` account tables).
- Auth: Better Auth (Kysely adapter), endpoint `src/routes/api/public/auth/$.ts`, factory `src/lib/accounts.server.ts`. Roles in protected `bpt_roles`.
- Email: AgentCourier (`src/lib/account-email.server.ts`), Resend kept as compatible option.
- Telegram: direct Bot API with `TELEGRAM_BOT_TOKEN`; webhook `src/routes/api/public/telegram/webhook.ts`, logic `src/lib/telegram.server.ts`; manual `TELEGRAM_WEBHOOK_SECRET`.
- Lovable Cloud (Supabase) was only a fallback inside Lovable. Outside Lovable, ignore `src/integrations/supabase/*`; it is not needed when `DATABASE_URL` is set.

## 3. What is built (done)
- Public site: home, tutors search, how it works, pricing (ETB), about, contact, tutor application wizard `/apply`.
- Demo dashboards under `/demo`: admin, teacher, parent, student, Telegram simulation (sample data only, `src/lib/demo-data.ts`).
- Telegram bot live on Cloudflare Worker: menu, sessions, report, pay, reschedule, support requests saved to `bot_requests`.
- Account foundation: `/auth` sign-up/sign-in, email verification, `/reset-password`, `/account` profile + language, `/admin` (server-checked role), family invitations, denial tests.
- Health endpoint `/api/public/health` (returns `database: ok` live).
- Fix 664af2e: app-generated UUIDs + `cf-connecting-ip` rate limiting (Better Auth 500 crash).
- Domain raeytutors.com attached to the Worker; `BETTER_AUTH_URL=https://raeytutors.com`.
- Tests: `src/test/*` (vitest) for account ids, origin, policy, email, admin access, store, routing.

## 4. Pending / next tasks (in order)
1. Confirm Cloudflare Worker Builds point at `hailer-MIT/Bright-path-tutors` `main`; deploy 664af2e; verify `/api/public/auth/ok` returns 200.
2. In Neon SQL editor confirm 9 `bpt_%` tables exist; else back up and run `database/004-accounts.sql`.
3. AgentCourier: verify raeytutors.com (MX, TXT, SPF, DKIM, DMARC), `send_enabled=true`, create `accounts@raeytutors.com`, then set `AUTH_EMAIL_FROM` and redeploy.
4. Create owner account, confirm email, assign admin by inserting a row in `bpt_roles` (no auto first-admin). Test reset, sign-out, non-admin denied `/admin`, Worker CPU for password hashing (upgrade to Workers Paid instead of weakening hashing).
5. Redirect www.raeytutors.com → root.
6. Move Telegram webhook to raeytutors.com with the SAME manual secret, `drop_pending_updates=false`. Never run `scripts/set-telegram-webhook.mjs` (derives a different secret).
7. Port admin approve/reject tutor applications and testimonial submit/moderation onto Better Auth (currently fail closed via `src/lib/admin-access.ts`).
8. Neon backup + restore test before real pilot.
9. Later: R2 private uploads + tutor vetting docs; booking, manual payments, attendance/progress; verified Telegram↔account linking; pilot with 5–10 tutors and 10–20 families.

## 5. Hard rules (keep)
- Never put secrets in code, chat or `vars`; only Cloudflare Secrets: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `AGENTCOURIER_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`.
- Non-secret `AUTH_EMAIL_PROVIDER`, `AUTH_EMAIL_FROM`, `BETTER_AUTH_URL` live in `wrangler.jsonc`.
- Telegram never grants admin; legacy `is_admin` is untrusted.
- Minimise children's data; every private server function verifies session + role server-side; audit admin actions; test permissions.
- Schema changes are additive, versioned files in `database/`.
- Preserve existing design/copy; ask before new services or dependencies; one task at a time.
- Owner previously exposed credentials in chat — make sure Neon password, AgentCourier key and Better Auth secret have been rotated.
