# Deploying Raey Tutors (free hosting)

Main host: **Cloudflare Workers Free** ($0). Backup: **Render Free + keep-alive ping**.
Without database settings the site runs in **static demo mode**: all pages and dashboards show sample data, and the bot answers with its menu.

The Telegram integration is configured for **@BrightPathTutors_bot**. Its token remains a Cloudflare Secret; never put it in source, GitHub, or chat. A bot can only send updates to one webhook at a time.

## Purchased domain cutover (2026-11-30)

The owner connected `raeytutors.com` to the existing Worker; the public health endpoint was checked and returns `{"ok":true,"database":"ok"}`. This proves bot/database reachability, not account-table readiness or email delivery.

1. **Account origin:** `wrangler.jsonc` now sets `BETTER_AUTH_URL=https://raeytutors.com`. Deploy this repository revision using the existing Worker Builds connection. Do not create a new Worker or change existing secrets. A dashboard override for this non-secret setting must not keep the old origin. Use the new root domain for all account tests; existing cookies on workers.dev do not transfer.
2. **www:** use Cloudflare's redirect setup for `www.raeytutors.com` to `https://raeytutors.com`, preserving paths and query strings. Ensure the source hostname has proxied DNS so the redirect rule can execute; let Cloudflare's redirect template guide that record. Do not overwrite the root Worker's record or unrelated email records. Verify with a non-sensitive query, never an actual reset token.
3. **Email provider:** add the purchased domain in AgentCourier (check the plan's domain allowance before removing the old domain). Copy its exact verification records to Cloudflare DNS. SPF/DKIM/DMARC TXT records are not proxied; if a DKIM CNAME is requested, use DNS-only. Avoid duplicate SPF records and preserve existing mailbox MX records. Wait for all checks and `send_enabled=true`, then create `accounts@raeytutors.com` and confirm send permission.
4. **Sender cutover done (2026-12-02):** AgentCourier verified `raeytutors.com`; `AUTH_EMAIL_FROM` is now `accounts@raeytutors.com` in `wrangler.jsonc`. The `AGENTCOURIER_API_KEY` Secret was replaced with the new account's send key. Never place credentials in vars, source or chat.
5. **Account tables:** in the deployed database's Neon SQL Editor, list public `bpt_%` tables. Expect all nine from `database/004-accounts.sql`, including both family tables. If missing, first back up the branch, then apply that additive file. Do not rerun the entire bot setup just to enable accounts.
6. **Account checks:** create an owner account on the root domain, confirm the email, sign in, test reset and sign-out. Administrator assignment requires a verified owner-specific row in `bpt_roles`; there is no first-signup administrator bootstrap. Confirm ordinary accounts cannot open `/admin`. Check deployed password-hashing CPU/errors; upgrade Workers rather than weakening hashes before the real-family launch.
7. **Telegram bot switch:** in Cloudflare Worker → Settings → Variables and Secrets, set the `TELEGRAM_BOT_TOKEN` Secret to the token for `@BrightPathTutors_bot`; do not share the token in chat or commit it. The non-secret `TELEGRAM_BOT_USERNAME` is set to `BrightPathTutors_bot` in `wrangler.jsonc`. Register `https://raeytutors.com/api/public/telegram/webhook` using the exact `TELEGRAM_WEBHOOK_SECRET` configured on the Worker and `drop_pending_updates=false`. Do not run the old `set-telegram-webhook.mjs`, which derives a different secret. Check `getWebhookInfo`, then send `/start` in a private chat. Linking a Telegram account still requires a verified website account and does not grant admin access.

Owner dashboard access is required for deployment, redirects, provider verification, database changes and entering the manual webhook secret. Website branding remains unchanged.

## Local development (2026-12-08)

Prerequisites: **Node 22+** (for the portable `node-server` target and scripts) and **Bun 1.4+** (the committed lockfile is `bun.lock`).

```bash
bun install --frozen-lockfile          # exact locked versions
cp .env.example .env                   # then fill in local values
bun run dev                            # http://localhost:3000
bun run verify                         # typecheck + tests + Workers build (the gate)
```

- `.env` is **gitignored**. Only `.env.example` is committed. Production secrets live in Cloudflare Worker → Settings → Variables and Secrets (`wrangler secret put NAME`).
- Before the contact form and admin alerts work, run `database/019-support-and-notification-outbox.sql` once in the Neon SQL Editor (or the migration runner, once Phase 5 adds it). It creates `bpt_support_tickets`, `bpt_support_messages`, `bpt_notification_deliveries` and the two delivery functions. Until it runs, `/contact` shows an error instead of pretending to send.
- Before the public booking flow works, run `database/020-lesson-requests.sql` (`bpt_lesson_requests`, `bpt_lesson_request_events`). The `/tutors` request sheet and `/admin?section=lesson-requests` both fail closed with a clear message until it exists.
- Set `ADMIN_NOTIFY_EMAILS` (comma separated) so support alerts reach the admin team; without it alerts go to `AUTH_EMAIL_FROM`. `TELEGRAM_ADMIN_CHAT_IDS` adds Telegram copies. `AUTH_EMAIL_INBOUND_SECRET` enables signed email replies to `POST /api/public/email/inbound`.
- Build presets are set by `scripts/build.mjs`, so `npm run build:node`, `npm run build:workers` and `npm run build:vercel` work on Windows cmd/PowerShell and on Linux CI alike.
- `AUTH_SCHEMA_VALIDATION=off` exists for tests only. It disables Better Auth's startup schema check so unit tests never touch the network; leave it unset everywhere else.
- `npm run typecheck` must stay green. It is part of `npm run verify`, and the build alone does not fail on type errors.


1. neon.com → New project → name `bright-path-tutors`, region **AWS Europe Central (Frankfurt)**.
2. Left menu → **SQL Editor** → open the file `database/neon-setup.sql` from this project (on GitHub), copy all of it, paste, click **Run**. You should see "success".
3. Dashboard → **Connect** → copy the connection string (starts with `postgresql://`). Keep it private — you will paste it only into Cloudflare in step A3.
4. Before deploying the tutor resource and Telegram retry changes, run `database/016-tutor-resource-library.sql` and `database/017-telegram-webhook-retries.sql` once each in the SQL Editor. Do not paste these into the public site or expose the connection string. Confirm the new `bpt_tutor_resources`, `bpt_tutor_resource_events`, and `bpt_telegram_webhook_updates` tables exist. If earlier account/payment/class/Telegram migrations are not applied, complete their ordered migrations first.
5. Before deploying expanded tutor-resource sharing, also run `database/018-tutor-resource-access.sql` once. It preserves existing files as assigned-student-only, then enables all-active-plan or selected-learner access.

## A. Cloudflare Workers (main)
1. Put the code on GitHub (Lovable: Project settings → Git → Connect).
2. Cloudflare dashboard → Workers & Pages → Create → Import a repository → choose the repo.
   - Build command: `npm run build:workers`
   - Deploy command: `npx wrangler deploy`
3. Worker → Settings → Variables and Secrets → add as **Secret**:
   - `TELEGRAM_BOT_TOKEN` — test bot token
   - `TELEGRAM_WEBHOOK_SECRET` — any letters/numbers password you invent
   - `DATABASE_URL` — the Neon connection string
   Set `TELEGRAM_BOT_USERNAME` separately as a non-secret variable after confirming the real bot username; it is required to create account-link deep links.
4. Redeploy. You get a URL like `https://bright-path-tutors.<you>.workers.dev`.
5. Point the test bot at it — paste in your browser:
   ```
   https://api.telegram.org/bot<token>/setWebhook?url=<your workers URL>/api/public/telegram/webhook&secret_token=<your secret>&drop_pending_updates=true
   ```
   You should see `{"ok":true,...}`.
6. Check: open the URL, `/demo/admin`, and `/api/public/health` (should show `"database":"ok"`); send `/start` to the test bot.
7. Speed check (free plan allows 10 ms processing per request): Worker → Observability → look at "CPU time". If many requests exceed 10 ms or show "exceeded CPU" errors, use plan B.

## B. Render Free (backup)
1. render.com → New → Web Service → connect the repo.
   - Build: `npm install && npm run build:node` · Start: `npm start` · Plan: Free
2. Add the same two variables under Environment.
3. Free servers sleep after 15 min. At cron-job.org or UptimeRobot, add a check every 5 minutes on `https://<your app>.onrender.com/api/public/health`.
4. Set the bot webhook as in A5, using the Render URL.
Note: 750 free hours/month per account — enough for one always-on service only.

## Checklist after deploy
- [ ] Site opens; `/demo/admin` shows the sample dashboard
- [ ] `/api/public/health` shows `"database":"ok"`
- [ ] Test bot answers `/start`; tap 🆘 Support and send a question
- [ ] Submit a test tutor application on `/apply`
- [ ] Neon → Tables → `tutor_applications` and `bot_requests` show the new rows

## C. Account foundation — not activated yet

The `/auth`, `/account`, `/admin`, `/student`, `/tutor` and `/reset-password` pages use Better Auth.
The public `/demo/admin` page still shows samples, not private records.
Registration stays disabled until the required email/security settings are present.

1. **Sending domain:** AgentCourier Free is the selected replacement for Resend, with `brightpathtutors.de5.net` as the proposed sender domain. Its acceptance of this DNSHE subdomain is not yet verified. Follow section D below before enabling registration. Resend remains the compatibility default until `AUTH_EMAIL_PROVIDER=agentcourier` is explicitly set. Do not use a testing sender for public signups.
2. **Account tables:** in the same Neon project/database as Better Auth, apply `database/004-accounts.sql` and the required additive migrations listed in `raey-tutors-codex-handoff_v2/DATABASE.md` in order. Never alter managed `neon_auth` tables. Back up first.
3. **Host configuration:** non-secret `AUTH_EMAIL_PROVIDER`, `AUTH_EMAIL_FROM`, `BETTER_AUTH_URL` and `TELEGRAM_BOT_USERNAME` live in `wrangler.jsonc` `vars` (confirm the bot username before configuring it). In the dashboard add only **Secret** type: `DATABASE_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `AGENTCOURIER_API_KEY`, `BETTER_AUTH_SECRET` (≥32 random characters). The `wrangler.jsonc` name must match the live Worker name. Never paste secrets in chat.
4. **Account database:** on Cloudflare/Render accounts use the same `DATABASE_URL` Neon secret as the bot (no extra database secret). Inside Lovable they use the linked Neon connection. AgentCourier delivery uses its own `AGENTCOURIER_API_KEY`.
5. **Initial administrator:** after deployment/email are ready, register the owner's account and confirm email. Verify that account in Neon before an owner-controlled administrator assignment. There is deliberately no public "become admin" command or shared admin password. Obtain the exact account-specific assignment instructions at that point.
6. **Required checks:** verify signup confirmation, sign-in, reset link, sign-out (including Back), direct private access rejection, ordinary-account admin rejection, family acceptance/rejection and isolation, and deployed login CPU/errors. A homepage's 8 ms result does not establish login fits Workers Free. Keep strong password hashing; use Render if it does not fit.

Tutor and payment proofs use private R2 access-checked routes. The class calendar and verified Telegram account link features require their listed migrations before deployment. Configure the confirmed bot username as `TELEGRAM_BOT_USERNAME`; this change does not switch the production webhook or grant Telegram administrator permissions. No real-bot webhook change is included.

## D. AgentCourier Free account emails — setup pending

1. Create an account at https://dashboard.agentcourier.cc/sign-up and confirm the Free plan and outbound sending allowance. Published pricing advertises one custom domain and 5,000 emails/month; confirm the account's actual allowance before rollout.
2. Add **brightpathtutors.de5.net** under custom domains. `my.dnshe.com` is the DNS management site, not the sender domain. If AgentCourier refuses the hostname, stop; compatibility is not guaranteed merely because subdomains are supported.
3. Copy the exact DNS instructions AgentCourier gives into DNSHE for that registered hostname. AgentCourier checks MX, ownership TXT, SPF, DKIM and DMARC. Preserve unrelated website records; do not invent verification tokens, overwrite an existing SPF record with a second SPF record, or change MX without checking whether another mailbox already uses this domain.
4. Run domain verification. Confirm **send_enabled** is true, not merely domain status **active**; all five checks are required for outgoing emails.
5. Create a sender inbox such as `accounts@brightpathtutors.de5.net` on the verified domain (send-only if available). This is a proposed new account sender, not a change to the public contact address.
6. Create a key with **send** scope. Enter it privately in Cloudflare as `AGENTCOURIER_API_KEY`; set `AUTH_EMAIL_PROVIDER` to `agentcourier` and `AUTH_EMAIL_FROM` to the exact sender inbox. Never paste the key into chat or GitHub. GitHub sync does not transfer secrets.
7. Complete section C's account database/security setup and redeploy. Test actual confirmation and reset delivery to a real recipient, including Spam, and check delivery status in AgentCourier. A queued response is acceptance, not proof of inbox delivery. Registration must remain closed until domain verification and delivery are confirmed.

Official references: https://agentcourier.cc/pricing and https://api.apimail.cc/openapi.json. The documented send call is `POST /v1/messages/send` with `X-API-Key`, `from`, `to`, `subject` and `body_text`; no provider SDK or DNSHE credentials are needed in the app.
