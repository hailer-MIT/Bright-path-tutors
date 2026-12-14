# Raey Tutors — Master Implementation Plan (2026-12-08)

Status: **awaiting your approval**. Nothing in this plan has been implemented yet.
Owner: agent (OpenCode) — one phase at a time, each phase ends with tests + build + a demo you can click.
Supersedes: `handoff/IMPLEMENTATION-PLAN.md`, `roadmap.md` (planning content only; their backlog items are folded in below).

## Next up (reviewed 2026-12-14)
1. Release gate: apply migrations 016–025 to Neon in order, deploy, run the live acceptance checklist (contact, lesson request, tutor profile publish, payment proof via site and bot, cron delivery, uploads/access denial, policy editing, audit log entries).
2. Finish Phase 5 hardening (www redirect, error visibility, backup/restore test).
3. Class reminders + reschedule/cancel policy; recurring classes.
4. Native Amharic review; then the rest of Phase 7 (agent integrations).
5. Owner checks still open: the "Mark handled" error message, and email delivery to hailomasegede@gmail.com.

## Progress

- [x] **Phase 0 — local toolchain + safe config** (done 2026-12-08: Node 26.14.0 + Bun 1.4.5 installed, `bun install --frozen-lockfile`, `typecheck`/`verify` scripts added, 38 pre-existing type errors fixed, 9 duplicate Amharic i18n keys resolved, `.env` untracked with `.env.example` added, dead Supabase middleware removed, Workers + Node builds green, all pages smoke-tested)
- [ ] Phase 1 — real contact + `support@` + notifications — **code complete, awaiting migration `019` on Neon + `DATABASE_URL` for end-to-end proof**: `database/019-support-and-notification-outbox.sql`, `src/lib/{notify,support.functions,support-email.server}.ts`, real `/contact` form with reference numbers, admin support inbox at `/admin?section=support`, signed inbound-reply endpoint, 11 new unit tests
- [ ] Phase 2 — real booking flow — **code complete, awaiting migration `020` on Neon + `DATABASE_URL` for end-to-end proof**: `database/020-lesson-requests.sql`, three-step request sheet on `/tutors` (subject/level → days+time → contact), `LR-` references, 15-minute duplicate suppression, admin queue at `/admin?section=lesson-requests` with status transitions + audit events, bilingual admin and visitor notifications, 10 new unit tests
- [ ] Phase 3 — tutor showcase + publishing workflow — **code complete (066d3e3), awaiting migrations `021`/`022` on Neon + live acceptance**
- [ ] Phase 4 — Telegram completion — **code complete (a427122): 15-min cron outbox sender, photo payment proofs to R2, admin replies to bot requests; awaiting migration `023`, cron deploy and live bot test**
- [ ] Phase 5 — deployment hardening — **partial (fbfd7c1): admin email settings, DB-backed notification recipients; remaining: www redirect, origin lock, error visibility, Neon backup/restore test**
- [ ] Phase 6 — agreement + refund policy text — **code complete (d568984): `database/024-policy-content.sql`, `src/lib/policy.functions.ts`, admin editor at `/admin?section=policies` with version history, publish/archive; EN + AM seeded with `[AMOUNT]`/`[X%]` placeholders. Awaiting migration `024` on Neon + live acceptance and cofounder-agreed terms.**
- [ ] Phase 7 — agent integrations — **7a code complete (644c8de): system-wide audit log (`database/025-audit-log.sql`, `src/lib/audit-log.functions.ts`, admin page `/admin?section=audit-log`) wired into support tickets, lesson requests, tutor profiles, applications, payments, bot requests, testimonials and email alerts. Awaiting migration `025` on Neon + live acceptance. Remaining: agent tool integrations.**

Approved decisions: phase order 0→7 · tutor publishing option **A** (checklist + expiry + audit + tutor drafts) · phone removed from the site now, Telegram + email published instead.

---

## 0. Guiding principles

1. **Nothing fake stays on the live site.** If a visitor can click it, it must do a real thing or not exist.
2. **No new cost without asking.** Every phase below is built on what you already pay for (Cloudflare Workers + Neon + free mailbox tier). Paid items are flagged.
3. **Additive database only.** Migrations `019+` follow the existing `database/0xx-name.sql` pattern and stay in sync with `neon-setup.sql`. We never alter `neon_auth` tables.
4. **Fail closed.** Anything that touches children's data, payments, or admin powers stays server-side, session-verified, and refuses to act when misconfigured.
5. **One phase = one reviewable slice.** No phase is "done" until `npm run test`, typecheck and `npm run build:workers` pass and the flow is exercised in a browser.

---

## 1. Priority order at a glance

Ordered biggest / most consequential first. Phase 4 is your Telegram work — it lands after the money-and-credibility flows because it depends on the cron + outbox plumbing that Phase 1 introduces.

| # | Phase | Why it is in this position | Your-visible outcome | If skipped | Est. |
|---|-------|---------------------------|----------------------|-----------|------|
| **0** | Local toolchain + safe config | Nothing can be tested or shipped without it | `npm test`, typecheck, builds run locally | Every later phase is blind | 0.5 d |
| **1** | Real contact + `support@` inbox + notifications | The contact form currently **discards messages**; you are losing real leads daily | Contact form writes a ticket → emails the 2–3 admins → Telegram alert; you reply from admin | Silent lead loss, zero credibility | 2 d |
| **2** | Real booking / enrolment flow | "Book" on `/tutors` is a fake toast; this is the actual revenue path | Visitor picks a tutor + subject + time → request lands in admin, parent gets confirmation | Every visitor bounces | 3 d |
| **3** | Tutor showcase + safe publishing workflow | You need tutors visible *now* and a repeatable approval process later | 3–4 showcase profiles live; verification checklist + approval gate for real tutors | Site looks empty, or you publish unvetted strangers | 4 d |
| **4** | Telegram completion (4 slices) | Your approved order; needs Phase 1's cron/outbox base | Reminders fire unattended, admins reply from Telegram, reschedules/cancels work, payment photos arrive | Bot stays half-manual | 5 d |
| **5** | Deployment hardening | Before real traffic: secrets, www redirect, origin lock, error visibility | Deploys are reproducible, nothing secret in git, auth works on `www` | One bad deploy = broken logins | 2 d |
| **6** | Agreement + refund policy text (editable) | Commercial terms deferred, but the *text* is needed for enrolment | Bilingual draft agreement + refund policy in admin, editable | Enrolment has no terms | 1 d |
| **7** | Account/tool integrations for the agent | Fastest debugging loop, but only safe after Phase 5's secrets work | I can read Cloudflare/Neon/GitHub state and verification links | Slower debugging (not a launch blocker) | 1 d + your setup |

Total: ~18 working days of agent time. Phases 1 → 2 → 3 are the launch-critical spine.

---

## Phase 0 — Local toolchain and safe config (0.5 day)

**Outcome:** the repo actually builds and tests on your machine, so every later phase is verified instead of hoped-for.

Steps:
1. Install Node 22 LTS (`winget install OpenJS.NodeJS.LTS`), then `npm ci` in the project root.
2. Add missing scripts: `typecheck` (`tsc --noEmit`) and `verify` (`npm run typecheck && npm run test && npm run build:workers`).
3. Run the existing suite (`src/test/*`) and fix anything red before touching features.
4. Stop tracking `.env`: add to `.gitignore`, `git rm --cached .env`, ship `.env.example` instead. Replace the Supabase middleware shim so the site no longer needs a browser-side Supabase key (`attachSupabaseAuth` currently initialises a client on every server-fn call).
5. Confirm `wrangler.jsonc` name `bright-path-tutors-normal` matches the actually-deployed Worker.

**Acceptance:** `npm run verify` green on Windows; `git grep -l "SERVICE_ROLE\|SECRET"` finds no committed secrets; site runs at `localhost:3000` against Neon.

**Cost:** zero.

---

## Phase 1 — Real contact, real support inbox, real notifications (2 days)

**Outcome:** no message from a parent is ever lost again, and `support@raeytutors.com` becomes a working shared inbox that 2–3 admins see.

### 1a. Database — `database/019-leads-and-support.sql`
- `support_tickets`: `id, name, email, phone, telegram_username, subject, message, locale, source ('contact'|'tutor'|'booking'|'bot'), status ('new'|'open'|'waiting'|'closed'), priority, assigned_to, created_at, updated_at, first_response_at`
- `support_ticket_messages`: thread per ticket (`ticket_id, direction ('in'|'out'), body, author_kind ('visitor'|'admin'|'system'), author_id, created_at`) so replies are a real conversation, not a mailto.
- `notification_deliveries`: one row per (event → recipient → channel) with `status, attempts, last_error, next_attempt_at` — a **generic** outbox. Phase 4's Telegram cron reuses this table instead of growing another one.
- Indexes on `status`, `created_at`, `next_attempt_at`; `claim_deliveries(batch int)` SQL function doing `FOR UPDATE SKIP LOCKED` — this is the "global outbox claim" you approved, and it is free.
- Mirror the same DDL into `database/neon-setup.sql`.

### 1b. Server functions — `src/lib/support.functions.ts`
- `submitSupportMessage` (public, rate-limited by IP + honeypot, zod-validated, max lengths) → inserts visitor message (never a silent success), queues `email:admins` + `telegram:admins`.
- `listTickets` / `getTicket` / `replyToTicket` / `setTicketStatus` (admin, `requireRole('admin')` via verified cookie session — the closed `admin-access.ts` path stays untouched).
- `GET /api/public/email/inbound` — signed webhook so a reply sent to `support@` (forwarded by the mailbox provider) appends to the same ticket thread.

### 1c. Email — `src/lib/admin-notify.server.ts`
- Reuses `account-email.server.ts` transport (AgentCourier) so there is still exactly one sender path.
- Sends to an `ADMIN_NOTIFY_EMAILS` list (comma-separated, set as a Worker secret): `support@raeytutors.com` plus the 2–3 admin addresses.
- Fixed subject/body templates, bilingual, no user HTML echoed, reply-to = `support@raeytutors.com`.

### 1d. UI
- `/contact`: real form (name, email, phone optional, subject, message, language toggle) with success state that shows the ticket reference and the Telegram fallback link. Removes `"Demo: message sent"`.
- `/demo/admin/support` (new): inbox list + thread view + reply box + status chips. Uses the shared `/demo` sidebar.

**Acceptance tests:** submitting the form creates exactly one ticket and one delivery per admin; killing the AgentCourier key makes the send fail loudly (no fake success) and leaves it queued for retry; a non-admin session calling `replyToTicket` gets 403; Amharic and English entries both render.

### 1e. Your setup work (I will walk you through it live)
- **Mailbox** — see §4.1. Until it exists, notifications go to whatever addresses you put in `ADMIN_NOTIFY_EMAILS`.

**Cost:** zero (Zoho Mail free tier, AgentCourier already configured).

---

## Phase 2 — Real booking / enrolment flow (3 days)

**Outcome:** the fake `Book` toast becomes a request that actually reaches a human, with a confirming email to the parent.

Steps:
- `database/020-lesson-requests.sql`: `lesson_requests(id, tutor_user_id|null, tutor_profile_id, requester_name, email, phone, telegram_username, student_name, student_age_band, subject, level, preferred_days, preferred_time_band, timezone, notes, locale, status ('new'|'contacted'|'scheduled'|'declined'|'converted'), source ('site'|'bot'), created_at)` + `lesson_request_events` for audit.
- `src/lib/booking.functions.ts`: `createLessonRequest`, `listLessonRequests`, `updateLessonRequest` (admin), `convertToEnrolment` (creates the plan/enrolment + class placeholder through the existing plans/classes helpers).
- Reuse the Phase-1 outbox: parent gets a confirmation email + optional Telegram message; admins get the Phase-1 alert.
- `/tutors` → tutor card → `Book` opens a 3-step sheet (subject/level → preferred times → contact) prefilled from the visitor's choice. No dead ends, no fake success.
- `/demo/admin/requests`: triage table with status transitions and one-click "convert to enrolment".
- Cross-checks: duplicate-submission guard (same email + tutor + subject within 15 min), past-time rejection, and `getPublicTutors` only returns bookable tutors.

**Acceptance:** a parent books from `/tutors` and receives mail within seconds; admin sees it, converts to enrolment, and the student appears in `/demo/admin/classes`; double-click on Book creates one request.

**Cost:** zero.

---

## Phase 3 — Tutor showcase + publishing workflow (4 days)

**Outcome:** 3–4 attractive profiles are live today, and real tutors get published through an audit trail instead of by eyeballing PDFs.

### 3a. Data — `database/021-tutor-public-profiles.sql`
- `tutor_profiles`: `user_id, slug, headline, bio_en, bio_am, subjects[], levels[], languages[], hourly_rate_display, city, photo_key (R2), intro_video_key, years_experience, is_published, published_at, unpublished_reason, profile_origin ('showcase'|'real'), created_at, updated_at`
- `tutor_verifications`: one row per evidence item — `tutor_user_id, kind ('id'|'degree'|'transcript'|'background_check'|'reference'|'subject_test'|'interview'), status ('pending'|'verified'|'rejected'|'expired'), file_key, reviewer_id, reviewed_at, expires_at, notes`
- `tutor_publication_events`: append-only audit (`who, action, from_state, to_state, reason, at`).
- `tutor_profile_views`: coarse counters only (no per-visitor tracking of minors).

### 3b. Rule engine — `src/lib/tutor-publication.server.ts`
- Publishable **only** when the required set is `verified` and unexpired: `id` + `background_check` + at least one of `degree`/`transcript`/`subject_test` + `interview`.
- `background_check` auto-expires after 12 months → a nightly cron (Phase-4 cron, same trigger) unpublishes and notifies the admin. This is the part that raw document review can never give you.
- `setPublished` is admin-only, writes an audit row, and refuses with an explicit reason list if the checklist is incomplete.
- Public read path: `getPublicTutors` / `getTutorProfile(slug)` return **only** `is_published` rows, and never return `file_key`s.

### 3c. UI
- `/tutors`: real cards from the DB, filter by subject/level/language, empty state that offers "request a tutor" (Phase 2) instead of an empty grid.
- `/tutors/$slug`: public profile with photo, bio (EN/AM), subjects, availability teaser, and the Book button.
- `/demo/admin/tutors`: verification checklist per applicant with evidence viewer (private R2 through an access-checked route), "verify / reject / expire" buttons, publish toggle, and a "profile completeness" meter.
- `/demo/tutor/profile`: the tutor's own draft editor (bio, subjects, photo upload to `PRIVATE_UPLOADS`), clearly labelled "pending review" until an admin publishes.
- **Showcase seeding**: 4 profiles with `profile_origin='showcase'`, clearly separate from real ones in admin, `noindex` meta, and a single "Delete all showcase profiles" admin action so cleanup is one click when your real tutors are approved.

### 3d. Recommendation on your "review uploaded documents" idea
Document review alone is a **manual, unprovable, non-expiring** gate. Better, and cheaper to run:

1. **Structured checklist instead of a folder of PDFs.** Each document becomes a verification row with a reviewer, a verdict and an expiry. You stop re-reading files and start reading a status board.
2. **The tutor writes their own profile; you approve it.** Copies, subjects, rates and availability come from the tutor, so your admin work is a yes/no on a draft, not content authoring.
3. **Publish is a state transition, not a checkbox.** Gated by the rule engine, logged, instantly reversible, auto-expiring.
4. **Evidence lives privately.** Files are never public; only the rendered profile is.
5. **Optional later:** replace the `subject_test` document with a 20-minute recorded micro-lesson, which is the single strongest quality signal and costs you one review per tutor.

Net effect: same trust level, ~70% less admin time, and you can prove *why* each tutor is visible.

**Acceptance:** a tutor with `background_check` pending cannot be published (attempt shows the missing items); publishing writes an audit row; expiring the check hides the profile automatically; showcase profiles render beautifully and are deletable in one action.

**Cost:** zero (R2 storage already provisioned).

---

## Phase 4 — Telegram completion, in your approved order (5 days)

### 4a. Scheduled reminders + cron + retry runner (1.5 d)
- `wrangler.jsonc`: `"triggers": { "crons": ["*/15 * * * *"] }` → a `scheduled` handler in `src/routes/api/public/cron.ts` (or the Nitro `scheduled` export) that calls `runOutbox()`.
- `runOutbox()` claims due rows from `notification_deliveries` via `claim_deliveries` (SKIP LOCKED, batch 25), dispatches email/Telegram, marks `sent` or reschedules with bounded exponential backoff (max 5 attempts, then `dead` + admin alert).
- Class reminders: T-24h and T-1h notices generated from `classes` by a daily + 15-min sweep, de-duplicated by a `(class_id, kind, user_id)` unique key so nobody is pinged twice.
- Fix the known bug where `/sessions` lists classes up to 24h in the past as "upcoming".
- Admin-visible health: "last cron run, queue depth, dead letters" on the admin dashboard, so silence is diagnosable.

**Cost:** Cloudflare Cron Triggers are included on Workers Free (3 triggers) and Paid (250). A 15-minute schedule is ~2,880 invocations/day — well inside the free 100k/day Worker request allowance. **No added cost.** If the free tier limit ever bites, moving to `*/30` halves it.

### 4b. Two-way requests: admin reply, reschedule, cancel (1.5 d)
- Bot commands/callbacks: `/requests` (open list), reply-to-request (bot maps the admin's replied message to a ticket/request id), `Reschedule` → day/time pickers → `classes` update, `Cancel` → status + notice to the family, all behind an **admin chat-id allowlist** stored server-side (`TELEGRAM_ADMIN_CHAT_IDS`), never the legacy self-assigned `is_admin` flag.
- Resulting changes write to the same audit tables as the web admin so Telegram and the dashboard never disagree.
- Solves the 24-hour session-window problem by preferring callbacks + explicit "open request" deep links over free-text expectations.

### 4c. Payment proof by Telegram photo (1.5 d)
- `/pay` in the bot → the family photographs the transfer receipt → stored in `PRIVATE_UPLOADS` (`payments/proof/<id>.<ext>`), row created in the existing payments flow with `status='submitted'`, admin gets the photo with inline **Approve / Reject (reason)** buttons.
- Guards: MIME/size limits, one open proof per payment, no public URL ever, and the manual-payments switch still refuses when billing settings/plan durations are missing.

### 4d. Admin alerts (0.5 d)
- One dispatcher: new support ticket, new booking request, new application, payment proof submitted, cron dead-letter, tutor docs expiring. Same messages to email + Telegram admins, respecting a per-admin preference flag.
- Fix: the webhook currently stores `telegram_username = null` — pass `from.username` through so linking shows the real handle.

**Acceptance:** a class 24h out produces exactly one reminder; a killed send retries and then dead-letters with an alert; an admin reschedules from Telegram and `/sessions` reflects it; a photo proof appears in admin with working approve/reject; a stranger's chat id cannot trigger admin actions.

---

## Phase 5 — Deployment hardening (2 days)

- Secrets audit: everything private moves to Worker secrets (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `TELEGRAM_API_KEY`, `AGENTCOURIER_API_KEY`, `ADMIN_NOTIFY_EMAILS`, `TELEGRAM_ADMIN_CHAT_IDS`); `keep_vars` stays, `.env` stops being tracked (Phase 0).
- `trustedOrigins`: add `https://www.raeytutors.com` **and** the workers.dev host, plus a 301 `www → apex` redirect at the Cloudflare level, so auth works before and after the redirect.
- A repeatable migration runner (`database/README` + `npm run db:migrate` using `postgres` + a `schema_migrations` table) so `019+` can't be half-applied.
- Error visibility: wire `error-capture.ts` to a free destination (Cloudflare Workers Logs / Tail) and a `/demo/admin/health` panel: DB reachable, cron last-run, outbox depth, email provider configured, R2 bound.
- Documented rollback: previous Worker version pin + migration notes.

**Acceptance:** a fresh clone + documented steps deploys to a preview Worker; auth login succeeds on `www`; health panel goes red when a secret is removed and green when restored.

---

## Phase 6 — Agreement + refund policy text, editable (1 day)

- `database/022-policy-content.sql`: `policy_documents(key, locale, version, title, body_md, is_active, updated_by, updated_at)` seeded with `agreement` and `refund_policy` in **EN + AM**.
- Draft content (written by me, plainly worded, Ethiopian-context appropriate): scope of tutoring, scheduling and cancellation windows, reschedule limits, payment terms and proof, no-show policy, refund tiers (e.g., unused full sessions refundable, partial after start, non-refundable for no-shows), child-safety expectations, data handling, dispute path.
- `/demo/admin/policies`: markdown editor with version history and "publish version"; parents see the active version at enrolment with an explicit accept checkbox recorded per enrolment.
- **Prices, durations and refund percentages stay as clearly marked placeholders** (`[AMOUNT]`, `[X%]`) until you finalise commercial terms.

**Acceptance:** editing a policy creates a new version without touching history; an enrolment records exactly which version was accepted.

---

## Phase 6b (parallel, no code) — Phone and email reality
Covered in §4.1–4.2. Answer: don't fake it — ship the Telegram + email channels now, and switch on the phone number when you have a real line.

---

## Phase 7 — Account/tool integrations for the agent (1 day + your setup)

Goal: I stop asking you to read screenshots, and you stop being the message bus. Security model first: **scoped tokens in `.env.local` / Worker secrets, never committed, never pasted into chat logs, revocable in one click.**

| Service | What I get | Token to create | Scope | Why it is safe |
|---------|-----------|-----------------|-------|----------------|
| GitHub | read/write repo, PRs, CI logs | Fine-grained PAT | this repo only: contents, PRs, actions read | repo-scoped, expires in 90 days |
| Cloudflare | deploy, tail logs, read cron/R2/DNS | API token | Workers Scripts:Edit (this account), R2:Edit, DNS:Edit on `raeytutors.com`, Zone:Read | you can revoke per-permission |
| Neon | run SQL, inspect schema, branches | Neon API key + connection string | project only | read/write DB you already own |
| AgentCourier | send + read mail events | API key | sending identity `accounts@`/`support@` | existing provider, key already used server-side |
| Email verification links | read the inbox to click links | **preferred: you paste the link**; fallback: IMAP app-password on a dedicated `agent@` mailbox | that mailbox only | keeps your personal mail out of scope |
| Lovable | avoid — history rewrite risk | none | — | we never force-push |

Rules I will follow: tokens go into `.env.local` (gitignored) or Cloudflare secrets; I never print a token in a message; I never attempt a destructive action (delete Worker, drop table, force-push) without asking; every integration gets a "revoke" note in `DEPLOY.md`.

What I will **not** do: log into a dashboard with your password, store your password anywhere, or drive your personal email.

---

## 4.1 How to make `support@raeytutors.com` real, with 2–3 admins notified (free)

Recommendation: **receive with Zoho Mail free tier, send with AgentCourier** (already wired as `AUTH_EMAIL_PROVIDER=agentcourier`, from `accounts@raeytutors.com`).

1. **DNS in Cloudflare (you already own the domain there).** Add: `MX → mx.zoho.com` (10), `mx2.zoho.com` (20), `mx3.zoho.com` (50); `TXT SPF` `v=spf1 include:zoho.com include:apimail.cc ~all`; `TXT _dmarc` `v=DMARC1; p=none; rua=mailto:dmarc@raeytutors.com`. Add Zoho's DKIM CNAMEs once the console shows them. **This SPF change is what makes both Zoho and AgentCourier deliverable — do it before Phase 1c goes live.**
2. **Zoho Mail free plan** (5 users, 5 GB each, custom domain) → create: `support@` (role mailbox), `accounts@` (already referenced in `wrangler.jsonc`), plus one personal mailbox per admin (`hailu@…`, etc.).
3. **The 2–3 admins**: if they must all *log into* `support@`, either (a) give each their own mailbox and add `support@` as a **shared/alias folder** — Zoho supports delegated access on paid plans, so on free use **group forwarding**: `support@` forwards to all three, and each admin replies "from" `support@` via a verified send-as alias in Zoho (free, per-user setting); or (b) run `support@` as one mailbox all three open — simplest, but no per-person audit.
   - My pick: **(a)** — each admin has a real identity, `support@` forwards to all, send-as alias keeps one public address. You get accountability plus a single brand address.
4. **App-level notifications**: `ADMIN_NOTIFY_EMAILS = support@raeytutors.com,admin1@…,admin2@…` as a Worker secret. Each ticket then hits all three inboxes **and** a Telegram admin chat (Phase 1c/4d).
5. **Do not** put `support@` behind a personal Gmail "send as" only — it breaks DMARC alignment and your mail starts landing in spam.

Costs: R$0 on free tier; Google Workspace (~$6/user/mo) only if you want Drive/Docs/Meet. Say the word and I'll plan the Workspace variant instead.

## 4.2 The phone number `+251 94 413 3668`

It is not a real line, so today it is a lie on a page that families trust. Two honest options:

- **Recommended now (0 cost, 1 hour):** remove the phone from the site chrome and the contact card; make **Telegram (`@BrightPathTutors_bot`) + `support@raeytutors.com`** the published channels. Both are real, both are asynchronous, both are logged. Keep the number out until it rings.
- **Then (when you buy a line):** an Ethio Telecom SIM dedicated to the business (~a few hundred birr/month, no API), used for calls + WhatsApp/Telegram Business. Publish it only after a 48-hour test where someone actually answers. VoIP numbers with Ethiopian DIDs are unreliable and often blocked on local networks — I would not build the site around one.

I'll wire the phone as a **single env-driven value** (`NEXT_PUBLIC_CONTACT_PHONE` style var, rendered only when set) so turning it on later is one dashboard edit, no code change.

## 4.3 Tutor publishing — the decision I need from you

Your idea (review uploaded documents, then publish) is sound but stops at "reviewed". My proposal adds the missing pieces: **checklist + expiry + audit + tutor-written profile + one-click unpublish**, and showcase profiles flagged so they can never be mistaken for vetted staff.

Pick one:
- **A (recommended):** full Phase 3 as described — checklist gate, expiry, audit, profile draft, showcase seed.
- **B:** leaner — checklist gate + publish toggle only, no expiry automation, no tutor self-editing (you type the profile). Ships ~1.5 days sooner; you re-review documents by hand every year.
- **C:** documents-only (your original) — fastest, weakest: no expiry, no audit, you re-read PDFs forever.

---

## 5. What I need from you before I start

**Approval**
1. Approve this plan (or tell me to reorder / drop a phase).
2. Pick 4.3 option **A / B / C**.
3. Confirm the phone decision in 4.2 (remove-now vs. keep-visible).

**Access (Phase 0, 1, 7)**
4. Node 22 installed (or let me run the `winget` command).
5. Zoho Mail account created + DNS records added (I'll give you the exact copy-paste set).
6. `ADMIN_NOTIFY_EMAILS` addresses (the 2–3 admins).
7. Tokens from the Phase-7 table, if you want me driving those dashboards now.
8. The Cloudflare account/zone ID and the *deployed* Worker name (confirm `bright-path-tutors-normal`).

**Answers**
9. Showcase tutors: real-looking names/photos you supply, or should I generate clearly-labelled sample profiles with illustrated avatars (no real people's photos — safer legally and ethically)?
10. For Phase 3: do tutors set their own displayed rate, or is rate "on request" for now?

---

## 6. Working agreement after approval

1. I execute **Phase 0 → 7 in order**, one phase per session-batch.
2. Each phase ends with: `npm run verify` green, a short demo (URLs + screenshots) for you to click, a `DEPLOY.md` note, and a single commit (or PR) — never a force-push, never rewriting pushed history (Lovable still syncs this branch).
3. Anything that needs a paid plan, a new vendor, or a destructive DB change stops and asks first.
4. If a phase reveals a security or data-loss issue outside its scope, I fix it immediately and tell you, rather than deferring it.
5. I keep `PLAN.md` updated with a live checklist so status is never in question.

---

### Appendix — folded-in backlog from `roadmap.md` / `handoff`

| Item | Lands in |
|---|---|
| `.env` tracked in git | Phase 0 |
| Supabase middleware on every server-fn call | Phase 0 |
| `www` / workers.dev auth origin failures | Phase 5 |
| No migration runner | Phase 5 |
| Homepage hard-coded "120+ / 4.8★" stats | Phase 3 (real counts) or removed |
| Testimonials depend on migration 015 with no fallback | Phase 5 (health panel) |
| Manual payments disabled until settings + bilingual terms exist | Phase 4c + Phase 6 |
| `telegram_username` always null | Phase 4d |
| `/sessions` shows past classes as upcoming | Phase 4a |
| No tutor public profile / booking / lead tables | Phases 1–3 |
| No cron trigger | Phase 4a |
| UI language (localStorage) ≠ DB profile language for the bot | Phase 4d |
| Legacy self-assigned `is_admin` flags untrusted | Phase 4b (allowlist only) |
| `createServerFn().inputValidator()` deprecation warnings from TanStack Start | Phase 5 (mechanical rename to `.validator()`) |
| Demo dashboards must stay sample-data-only | All phases (real flows get real routes) |
