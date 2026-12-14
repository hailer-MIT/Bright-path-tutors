# Website and Admin Dashboard Enhancements

Status: implementation plan only. No application behavior or database rows are changed by this plan.
Prepared: 2026-12-14
Repository: Bright-path-tutors

## Delivery rules

- Each module is a reviewable slice with a narrow file set. Separate agents can work on non-dependent modules on separate branches, then merge through normal commits/PRs. Do not rewrite published history because this repo syncs with Lovable.
- Keep private/admin data behind verified server functions. Do not expose Telegram phone numbers, emails, chat identifiers, payment proofs, or child information on public routes.
- Keep `database/neon-setup.sql` in sync with any new additive migration. Do not modify managed `neon_auth` tables.
- For an agent handoff, assign one module at a time and include its dependencies and acceptance checks. Modules marked parallel may be developed independently; integrate in the priority order below.
- This plan does not authorize deployment, production database changes, or publishing commits.

## Priority and dependencies

| Priority | Module | Depends on | Can be developed in parallel? |
|---|---|---|---|
| P0 | A. Baseline verification and workflow inventory | None | First; informs other modules |
| P1 | B. Navigation stability, sidebar spacing, dark-mode flash | A | Yes, independent UI slice |
| P1 | C. Tutor card actions and subject catalog | A | Yes; catalog schema should precede admin course management |
| P1 | D. Telegram request history, table, user directory, tutor link identity | A | Yes, but share one Telegram data/API owner to avoid overlapping query edits |
| P1 | E. Time labels and timezone consistency | A | Yes, independent display slice |
| P2 | F. Dashboard overview cards and pending-count badges | C, D and existing server data functions | Start after APIs/count definitions are agreed; UI can be separate |
| P2 | G. Parent class/progress dashboard and scheduler access review | A | Yes, but user-role requirements should be settled before UI changes |
| P2 | H. Admin course/subject management | C | After subject catalog is normalized; new courses are a separate future feature |
| P3 | I. Demo/draft records and guided payment/lesson flows | Existing protected workflows and safe demo mode | Yes; use clearly marked demo records, never live payment evidence |
| P3 | J. Telegram AI assistant (future) | Telegram hardening, privacy and provider configuration | Separate later module |
| P3 | K. Phone signup and verification (future) | Account/security and a real SMS/phone provider | Separate later module |

P1 modules B–E can be assigned to separate agents/branches after baseline inventory. F and G can overlap after their data contracts are agreed. H depends on the subject catalog choice. I should not seed fake live financial records. J and K are explicitly future work, not launch blockers for the requested UI fixes.

---

## Module A — Baseline verification and inventory (P0)

**Goal:** Confirm current behavior, migrations, tests and route ownership before changing code; identify which existing workflows are live-data-only versus demo-only.

**Files to inspect/update:** `PLAN.md`, `DEPLOY.md`, `database/neon-setup.sql`, `database/016*`–`database/025*`, `src/routes/_member.admin.tsx`, `src/components/member-shell.tsx`, `src/lib/private-admin.functions.ts`, `src/lib/admin-access.ts`. Update `PLAN.md` only after the actual work is accepted.

**Enhancements:** Record the migration state required by the current code, verify build/test commands from `package.json`, and map each requested feature to the current route/API. Keep production credentials and private `.env` values out of the report.

**Acceptance:** A concise checklist records the current commit, clean/dirty tree, applicable migration numbers, existing blockers, and how to preview each workflow. No secrets or production writes.

## Module B — Sidebar stability, compact language switch, dark-mode flash (P1)

**Goal:** Keep the clicked navigation item visible after route changes, reduce excess bottom spacing around the desktop language switch, and prevent a white flash before dark theme applies.

**Files:** `src/components/member-shell.tsx`, `src/lib/theme.tsx`, `src/components/theme-toggle.tsx`, `src/routes/__root.tsx`, `src/styles.css` (inspect before editing; touch only where required).

**Enhancements:** Preserve/restore the sidebar scroll position around navigation; ensure the active item is scrolled into view when necessary; tighten the language-switch footer padding; initialize the chosen theme before first paint using a safe, CSP-compatible approach that agrees with the existing theme provider.

**Acceptance:** Test long admin navigation on desktop and mobile; click an item below the fold and confirm it remains reachable/visible; verify language control has compact spacing; reload and navigate several routes in dark mode without a light flash; verify light mode and system preference still work.

## Module C — Tutor card actions and subject catalog (P1)

**Goal:** Make “Book” and “View profile” perform real navigation/actions and add the requested subjects consistently wherever subjects are selected or displayed.

**Files:** `src/routes/tutors.tsx`, `src/components/tutor-profile-card.tsx`, `src/components/booking-sheet.tsx`, `src/lib/booking.functions.ts`, `src/lib/demo-data.ts`, `src/lib/tutor-profiles.functions.ts`, tutor/resource/application forms under `src/components/` and `src/routes/`, `src/lib/i18n.tsx`, `src/lib/i18n-am.ts`.

**Enhancements:** Replace toast-only card actions with the booking sheet and a real profile route. Audit all subject lists and provide canonical English/Amharic labels for General Science, Social Studies, Geography, History, Economics, Citizenship, Mathematics/ሒሳብ, Environmental Science/አካባቢ ሳይንስ, Civics/ግብረ ገብ, English, and Amharic/አማርኛ. Preserve existing values/data; normalize aliases only through an explicit, backward-compatible mapping.

**Acceptance:** Each card action has a meaningful destination; booking retains the selected tutor; all requested subjects appear consistently and translate; existing profile/resource/application data remains readable.

## Module D — Telegram request workflow and linked-user directory (P1)

**Goal:** Make admin Telegram requests searchable, filterable and auditable; retain the sent answer on the request; make bot replies clearly quote the original request; add a private directory of linked bot users; display safe identity details on a tutor’s Telegram link page.

**Files:** `src/routes/_member.admin.tsx`, preferably new `src/components/telegram-request-table.tsx`, `src/lib/private-admin.functions.ts`, `src/lib/telegram.server.ts`, `src/lib/telegram.functions.ts`, `src/components/telegram-link-card.tsx`, account route(s), `database/` additive migration and `database/neon-setup.sql` only if reply history or user directory needs storage.

**Enhancements:**

1. Use a table with search, status/kind filters, responsive row details, and an action column. Keep actions accessible on small screens.
2. Save reply text and timestamp with the request (or append to a reply-history table); show the latest reply below the original request even after resolution. Avoid erasing a draft until the server confirms success.
3. Format outbound Telegram response as a reply to the source message where Telegram supports it; otherwise use a short introduction and quote the original request with safe escaping/length limits.
4. Add an admin-only page listing bot-linked users and only fields actually collected/consented to: Telegram username, first name, linked account email, and phone only if a verified phone exists. Do not infer or fabricate phone numbers. Use pagination/search and least-privilege fields.
5. On the tutor Telegram link page show the linked Telegram username plus the linked account’s own email/verified phone, clearly distinguishing account contact from Telegram-provided data.

**Acceptance:** Reply persists and survives reload; a second reply does not overwrite prior history; resolution disables further reply while retaining text; Telegram message references the request; non-admin cannot query the directory; unlinked/unknown data is shown as unavailable, not guessed.

## Module E — Human-readable time labels (P1)

**Goal:** Replace IANA zone text such as “Africa/Addis_Ababa” with clear GMT/UTC offset wording and make class time rendering consistent.

**Files:** `src/routes/_member.admin.tsx`, `src/components/lesson-request-queue.tsx`, `src/components/class-list.tsx`, `src/routes/_member.tutor.tsx`, `src/lib/booking.functions.ts`, `src/lib/classes.functions.ts`, relevant i18n dictionaries.

**Enhancements:** Present the Addis Ababa scheduling zone as “GMT+3 (Addis Ababa time)” and use explicit `UTC±X`/`GMT±X` labels for other zones. Store instants as UTC and format in the selected display zone; avoid hand-appending offsets to dates in more than one place. Make displayed times accessible and unambiguous.

**Acceptance:** Booking, admin scheduler, tutor/parent/student class lists show the same instant and clear offset; DST/non-Addis zones are not mislabeled; Amharic labels are present.

## Module F — Role overview cards and notification badges (P2)

**Goal:** Turn role overview pages into useful count summaries and show pending counts on relevant sidebar links.

**Files:** `src/components/member-shell.tsx`, `src/routes/_member.admin.tsx`, `src/routes/_member.student.tsx`, `src/routes/_member.tutor.tsx`, `src/routes/_member.account.tsx`, `src/lib/private-admin.functions.ts`, role-specific server functions, optionally new `src/components/dashboard-stat-card.tsx`; additive migration only if an efficient indexed count is needed.

**Enhancements:** Add cards for totals and statuses that each role is allowed to see. Admin counts include pending/approved tutor applications, lesson requests, support, payment review, Telegram requests, testimonials and email alerts. Parent/student/tutor cards show only their own classes, progress, resources and payments as authorized. Add count badges for actionable sidebar destinations, with zero states and a refresh strategy.

**Acceptance:** Counts match corresponding filtered lists; role scoping is enforced server-side; stale/failed requests show an error or unavailable state rather than a false zero; badges are announced accessibly and do not overflow mobile navigation.

## Module G — Parent classes/progress and scheduler visibility (P2)

**Goal:** Clarify that scheduling currently lives in the admin class calendar and give parents a useful read-only classes/progress view; consider controlled scheduling for other roles only after approval.

**Files:** `src/routes/_member.account.tsx`, `src/routes/_member.student.tsx`, `src/components/class-list.tsx`, `src/lib/classes.functions.ts`, `src/components/member-shell.tsx`.

**Enhancements:** Show a parent’s managed children and each child’s assigned classes, tutor, subject, scheduled time, attendance and progress notes, with privacy-safe empty states. Confirm student/tutor access remains scoped to self/assigned classes. Document in UI that the admin currently creates/reschedules classes; do not expose admin scheduling actions to parents by accident.

**Acceptance:** Parent sees only their own children’s classes; student sees only their own; tutor sees assigned learners; no meeting URL leaks to unrelated accounts; empty/demo and live states are distinct.

## Module H — Admin-managed course catalog (P2, future enhancement)

**Goal:** Allow admins to add/retire courses later rather than hard-coding every course; the requested subject set ships in Module C first.

**Files:** new `database/026-course-catalog.sql` (confirm next migration number at implementation), `database/neon-setup.sql`, new `src/lib/courses.functions.ts`, new `src/components/course-catalog-admin.tsx`, `src/routes/_member.admin.tsx`, all subject selectors identified in Module C, i18n dictionaries.

**Enhancements:** Admin CRUD for active courses, localized names, aliases and optional grade bands; safe deactivation that preserves historic lesson/resource records; server-side validation and audit logging; selector migration from constants to catalog with graceful fallback.

**Acceptance:** Admin can add/edit/deactivate a course; inactive courses cannot be newly selected but remain legible on historical records; unauthorized users cannot mutate catalog; migration is additive and synced.

## Module I — Demonstration data and workflow guides (P3)

**Goal:** Make it easy to try lesson requests and billing/payment flows without confusing examples with real financial activity.

**Files:** `src/lib/demo-data.ts`, `src/routes/demo.admin.tsx` or explicit demo routes, `src/components/lesson-request-queue.tsx`, `src/components/class-list.tsx`, `src/test/` relevant tests, `GUIDE-ADMIN-WORKFLOWS.md`.

**Enhancements:** Add visibly labeled sample lesson requests/classes only to public demo mode. For payment review, prefer a documented test procedure using an owner-controlled test account and a clearly marked test proof; never seed a request that could be mistaken for a real transfer or approve a real subscription as a demo. Keep live admin views live-only and fail closed.

**Acceptance:** Demo data cannot trigger real email/Telegram payments or alter live plans; each demo is labeled; guide tells the reviewer which route is demo and which requires verified admin/database setup.

## Module J — Telegram AI assistant (future)

**Goal:** Answer simple educational/navigation questions in Amharic and English through Gemini, with safe boundaries and a human handoff.

**Files (expected):** `src/lib/telegram.server.ts`, new `src/lib/telegram-ai.server.ts`, webhook route, Worker config/secret documentation, tests, and optional usage/rate-limit migration.

**Enhancements:** Owner-configured Gemini key in Worker secret only; rate limits and cost cap; no child/payment/private-account context in prompts; explain uncertainty, refuse sensitive advice, offer human contact; log minimal metadata, not full child conversations by default.

**Dependency/acceptance:** Product scope and provider/key configuration confirmed; Amharic reviewed by a fluent speaker; secrets never committed; latency, cost and abuse limits verified before enabling.

## Module K — Phone signup and phone verification (future)

**Goal:** Add phone-based account creation only when a real verification provider and privacy/abuse controls are selected.

**Files (expected):** account routes/functions, server-only phone-provider helper, `database/` additive migration if schema requires it, deployment docs, tests.

**Enhancements:** Verified E.164 number, OTP expiry/attempt limits, resend cooldown, rate limits, secure recovery, consent and retention rules. Keep email login available. Do not treat a submitted number as verified until the provider confirms the OTP.

**Dependency/acceptance:** Owner chooses provider, cost and sender coverage in Ethiopia; credentials are configured privately; account recovery/security and data retention are reviewed before launch.

## Suggested merge order

1. Module A inventory/checkpoint.
2. Parallel branches for B, C, D and E; integrate each with its own acceptance checks.
3. F after count APIs/data ownership are reviewed; G can proceed in parallel with F if query scopes are coordinated.
4. H after C's canonical subject names are settled.
5. I after the intended demo/live boundaries are reviewed.
6. J and K remain later projects with separate provider/configuration decisions.

Do not merge simultaneous edits to the same files blindly. D owns `private-admin.functions.ts` and Telegram reply storage/API; F should add a separate dashboard-count function if possible rather than editing that file at the same time. C owns the subject constant/catalog contract; H consumes it.
