<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Project rules
- Demo data lives in `src/lib/demo-data.ts`; real data (Telegram chats/messages, tutor applications) lives in Lovable Cloud tables that are service-role only — browser reaches them via server functions in src/lib/*.functions.ts.
- Public marketing pages wrap content in `PublicPage` (src/components/site-chrome.tsx); role dashboards live under the `/demo` layout route so the sidebar is shared.
- Telegram bot: webhook at src/routes/api/public/telegram/webhook.ts (calls Telegram through the Lovable connector gateway with LOVABLE_API_KEY + TELEGRAM_API_KEY; webhook secret derived from TELEGRAM_API_KEY), bot logic in src/lib/telegram.server.ts; tables are service-role only — browser goes through server functions.
- Live admin server functions fail closed through `src/lib/admin-access.ts` until verified sessions and separately protected roles are implemented; public `/demo` dashboards must show sample data only.
- Legacy Telegram `is_admin` flags are untrusted because they were self-assigned; never use them for private notifications or permissions. Restore alerts only through verified account linking.
- Target production is Cloudflare Workers Paid before public launch, managed Neon PostgreSQL and Better Auth, adding private R2 storage when uploads begin; keep `build:node` (NITRO_PRESET=node-server) as the portable backup. Revisit self-managed Hetzner only when measured costs and an available maintainer justify it. Without database settings the server keeps static demo mode; see DEPLOY.md.
- All bot/application storage goes through src/lib/store.server.ts: Neon via DATABASE_URL when set (external hosts), else Lovable Cloud; Neon schema is database/neon-setup.sql (keep in sync with drizzle migrations) — keeps the app portable between databases.
- Portable accounts use request-scoped Better Auth, the supported Kysely adapter and server-only Neon transport (direct DATABASE_URL on external hosts, else the Lovable gateway); HTTP interactive transactions are rejected, and cross-table lifecycle writes use SQL triggers or single-statement CTEs for atomicity.
- Better Auth roles are in protected bpt_roles, separate from profiles; every private account/admin function validates a verified cookie session and authorizes the action independently of the _member UI gate. Existing legacy admin functions remain closed.
- Better Auth ids are generated in app code (crypto.randomUUID) and client IP comes from cf-connecting-ip, because bpt_* id columns have no DB default and Better Auth 1.7 validates the schema at startup.
- Account schema changes are additive and versioned in database/; do not alter managed neon_auth tables. Account secrets, email delivery and external-host credential wiring must be verified before enabling registration.
- Account email transport lives in a server-only helper with explicit provider selection and fixed documented endpoints; missing credentials or provider rejection never fall back to another sender, preserving security and hosting portability.
- Keep Better Auth's canonical origin in Worker configuration; alternate website hostnames redirect to that origin, and sender changes wait for provider verification to avoid cross-origin login failures or undeliverable recovery emails.
- Codebase of record is project-companion's code, imported into this project (Bright-path-tutors repo) on 2026-11-29; Cloudflare Worker builds should point at Bright-path-tutors. Lovable Cloud fallback tables mirror database/neon-setup.sql (tutor_applications.telegram, bot_requests).
- App uses zod 4 because better-auth/better-call require it; never force-install with legacy-peer-deps, which builds but leaves Better Auth email validation undefined at runtime.
- UI text is translated with src/lib/i18n.tsx (`<T>`/`useLang().t`), keyed by the English string in src/lib/i18n-am.ts; no i18n dependency, and missing keys fall back to English so pages never break.
- Private files live in R2 bucket raey-private-uploads via Worker binding PRIVATE_UPLOADS (public access off); serve them only through access-checked server code, since they include child and payment data.
