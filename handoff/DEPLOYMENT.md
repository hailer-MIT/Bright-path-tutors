# Current deployment and portability checklist

## Current configuration
Existing Worker, not a new host: bright-path-tutors-normal. Repo Bright-path-tutors/main. Intended build `npm run build:workers`, deploy `npx wrangler deploy` after dependency installation. Check Worker Builds repository/branch and latest deployment commit rather than infer deployment from GitHub sync.

wrangler.jsonc contains non-secret settings:
- AUTH_EMAIL_PROVIDER=agentcourier
- AUTH_EMAIL_FROM=accounts@raeytutors.com
- BETTER_AUTH_URL=https://raeytutors.com
- R2 binding PRIVATE_UPLOADS → raey-private-uploads
- nodejs_compat and keep_vars enabled

Secrets in owner-controlled Worker settings, never committed values:
- DATABASE_URL
- BETTER_AUTH_SECRET (at least 32 random characters)
- AGENTCOURIER_API_KEY
- TELEGRAM_BOT_TOKEN
- TELEGRAM_WEBHOOK_SECRET (existing manual value)

Source .env and all secret/local vars files are excluded. Optional Lovable preview paths use existing generated configuration and gateway keys. Resend compatibility branch requires both its connector key and Lovable gateway key; it is not a portable direct Resend transport. AgentCourier is the current direct sender. Do not switch sender/providers without verified permission and delivery tests.

## Fresh local source checkout
Prefer the real repository to retain history. Extract this ZIP into a separate directory, not over a live checkout's metadata. Open source/ if using snapshot. Runtime must meet installed Vite/Better Auth package requirements; verify current Node engine support instead of assuming old Node versions.

```sh
bun install --frozen-lockfile
bun run dev
bunx vitest run --maxWorkers=2
```

Existing npm scripts also support npm install / npm run dev; no npm lockfile is included, so npm resolution is not guaranteed identical to bun.lock. Do not use npm ci without a reviewed package-lock. Do not use legacy-peer-deps. Configure secrets privately; without database configuration, bot/application flows use samples and account registration is not available. Ordinary local Vite does not have the live R2 bucket. Do not point exploratory tests at production data without authorization.

## Required deployment acceptance for latest feature commit
1. Owner confirms Neon backup and applies 005 if absent.
2. Owner deploys latest feature/docs revision through the existing Worker build connection.
3. Check binding PRIVATE_UPLOADS matches private bucket; leave public access off, do not add public bucket domain/CORS/API token for this server-mediated flow.
4. Check root health and auth health separately; health DB reachability is not account readiness.
5. Sign in as verified admin on canonical root domain; /admin should list real applications/requests, not sample /demo/admin.
6. Submit synthetic tutor application with harmless test CV/certificate through real deployed app; confirm DB details, R2 objects, admin links, ordinary-user rejection and approve/reject status readback.
7. Save a provisional plan as admin; confirm pricing readback, then restore agreed placeholder/original. No real prices without owner approval.
8. Mark an actual test bot request handled; if error appears capture safe error text and investigate server trace without secret values.
9. Sign out and check private access/cache/back behavior.

## Domain/email/Telegram unfinished items
- www → root redirect requires owner Cloudflare DNS/rules access; preserve paths/query strings and email DNS. Verify using harmless query, never reset token.
- Domain SPF/DKIM/DMARC/MX verified by owner for AgentCourier; preserve exact existing records. Account reset email delivery confirmed, recipient-specific problem still open.
- Telegram webhook move to https://raeytutors.com/api/public/telegram/webhook remains unconfirmed. Keep functioning webhook until deployment stable. Register using SAME owner-held manual webhook secret and retain updates (drop_pending_updates=false). Never run old set-telegram-webhook.mjs against the live manual-secret bot: it derives a different secret. Test /start and getWebhookInfo afterward; only share safe summary/error, not token-bearing request URL.

## Costs and portability
Target Workers Paid before real-family launch; current billing plan is unknown. Workers Free can host a custom domain during setup, but homepage timing does not establish password hashing fits CPU limits. Recheck current allowances/prices with provider; no guarantee of zero costs beyond free tiers. R2 activation/free allowance is not a hard spend cap; keep bucket private and agree retention before lifecycle deletion. Neon free tier may suit a small pilot, but quota/backups must be checked.

Node backup is intended through build:node and npm start. Earlier testing raised concern that the Lovable Vite wrapper still produced Cloudflare-target output despite NITRO_PRESET=node-server. This export has not verified or fixed Node output; do not advertise Render/Railway production portability as finished. R2 bindings also need an explicit alternate-host adapter before uploads work outside Workers. Generated middleware/fallback imports need independent-host review. Do not remove them without testing.

## Historical DEPLOY.md warnings
Included source DEPLOY.md contains superseded free-host headers, old sender/setup-pending text, a webhook example that drops pending updates, and broad demo guidance. Follow this current checklist over those old instructions. No fresh production deployment, DNS change, secret rotation or webhook modification was performed to create this ZIP.
