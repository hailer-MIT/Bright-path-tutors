# Architecture and source navigation

## Actual stack at export
React 19.2; TanStack Start v1 with Router/Query; **Vite 8.1.5 in package.json** (older descriptions said 7); Tailwind 4.2; shadcn/Radix; Better Auth 1.7.12 ranges; Kysely 0.29; Neon serverless 1.2; Zod 4.1 range; Nitro beta; Vitest 4. Versions are declarations, not a guarantee of every resolved installation. `bun.lock` is included; no package-lock.json exists at export. Do not reinstall with legacy-peer-deps.

## Request/data paths
Browser → TanStack server function / server route → server authorization → Neon or private R2. Production account functions use Better Auth cookies; do not replace with the old browser auth identity. Public `/api/public/*` handlers must perform their own caller verification when appropriate (Telegram uses its secret header).

- `src/router.tsx`, `src/routes/__root.tsx`: router/root shell; route head metadata and language provider.
- `src/start.ts`: error middleware, explicit serverFn CSRF middleware, existing generated auth-attacher compatibility middleware. Preserve CSRF. Auth-attacher is still imported; external portability must be validated, not assumed dependency-free.
- `src/server.ts`: SSR entry/error wrapper; Vite config points Start server entry here.
- `src/components/site-chrome.tsx`: public layout, profile menu, language switch, sample tour action.
- `src/styles.css`: semantic tokens, fonts/layout. Use semantic tokens and existing controls.
- `src/lib/i18n.tsx`, `i18n-am.ts`: no added translation dependency; English string keys; missing Amharic falls back to English. Client language persisted under raey-lang after hydration. Profile language preference is separately saved in the database; do not assume cross-device sync.
- `src/lib/demo-data.ts`: demo datasets. Never substitute private records into public `/demo` views.

## Accounts
- `account-client.ts`, `components/account-access.tsx`: browser account requests/sign-out.
- `accounts.server.ts`: request-scoped Better Auth factory; configured only with DB + valid canonical URL + secret + email transport. Email verification required; no auto sign-in on signup/verification; passwords 12–128 characters; reset revokes sessions; cookie cache disabled.
- `account-db.server.ts`: direct Neon HTTP via DATABASE_URL on external hosts; alternate gateway through LOVABLE_API_KEY + NEON_API_KEY. Supported Kysely adapter; interactive transactions explicitly rejected; Date/timestamp conversion.
- `account.functions.ts`: account/profile, parent invites, recipient acceptance/decline. Ten invitations/day, seven-day schema expiry. Generic signup creates parent role through SQL trigger. These invites require a recipient account and are not the managed under-13 feature.
- `account-policy.ts`: verified-user/admin assertions.
- `_member.tsx`: private layout gate; `_member.account.tsx` and `_member.admin.tsx`: actual /account and /admin. Every handler still authorizes independently.

## Recruitment and plans
- `applications.functions.ts`: public multipart validation, required docs, R2 then store insertion. Legacy list/status endpoints in this file remain closed by admin-access.
- `uploads.server.ts`: dynamic private Worker binding lookup; per-file limit/type helper. R2 is not available through ordinary local/preview storage.
- `api/admin/document.ts`: checks verified admin, validates restricted key, serves private object with no-store/nosniff. It does not verify the key belongs to an actual application row or add a document-access audit entry.
- `private-admin.functions.ts`: verifies Better Auth admin, queries applications/requests through accountSql; approve/reject and resolve use parameterized UPDATE ... RETURNING. Not paginated beyond latest 50, no history/reviewer notes.
- `plans.ts`: client-safe type and defaults. `plans.functions.ts`: public reads/fallback; verified administrator upsert. Display permissions are not capabilities.

## Telegram and storage
- `telegram.server.ts`: direct Bot API when TELEGRAM_BOT_TOKEN is set; gateway fallback otherwise. Manual TELEGRAM_WEBHOOK_SECRET takes priority, else key-derived hash. Sample screens still use a 450 ETB payment/ref BPT-3021.
- `api/public/telegram/webhook.ts`: header secret comparison, incoming update dedupe, support/reschedule/payment-claim requests; /admin cannot grant admin. Photos/documents are not implemented as payment evidence. Handler catches reply errors and returns 200, so zero Telegram pending updates does not prove replies succeeded.
- `store.server.ts`: DATABASE_URL → Neon; else server-side Lovable Cloud fallback when configured; none → demo. Handles bot/application records. Account and new private-admin/plan queries use accountSql instead, not store alone. Keep the two paths consistent in production.
- `telegram.functions.ts`, `admin-access.ts`: legacy endpoints deliberately fail closed. Do not reopen just to make demo controls look active.

## Known inherited-document conflicts
Existing root AGENTS.md is included unchanged as historical project guidance. Some statements need qualification:
1. Telegram is not gateway-only: production uses direct token and manual webhook secret.
2. New private-admin endpoints work through Better Auth; only the legacy endpoints remain closed.
3. Not all database access goes through store.server.ts; accounts, plans and private admin use accountSql.
4. Existing imports/middleware/fallbacks still reference generated Lovable integration files; do not simply delete that directory when exporting.
5. Target Node portability has not been proved. Vite wrapper defaults to Cloudflare; earlier build:node concern remains open.

## Coding invariants for Codex
Keep TanStack Start file routes; no Next.js/React Router migration, src/pages or App.tsx switcher. Do not edit generated routeTree.gen.ts. Every linked route must exist; parent layouts render Outlet. Keep SSR-safe imports; dynamically import server-only clients inside authorized handlers. Public paths are not authorization. Use request-scoped auth, parameterized SQL, atomic CTE/trigger lifecycle changes rather than fake HTTP transactions/retries. Never expose process.env in browser code. No TypeScript non-null assertions; obey strict indexed-access/optional-key compiler flags. Tailwind remote fonts belong in head links, not CSS URL imports; semantic color tokens only. Do not overwrite generated integration files casually. Preserve unique content-route title/description/Open Graph/Twitter metadata (content routes were inspected for head declarations during this export; no metadata edits made).
