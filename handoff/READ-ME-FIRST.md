# Raey Tutors — Codex handoff v2

Updated 2 December 2026 (UTC). This handoff supersedes the 1 December Bright Path handoff. The application source snapshot is based on commit `7c7cc9d`; subsequent changes in this request are documentation only.

## Start here
1. Read `HANDOFF.md` for product and status.
2. Read `RULES-AND-ASSUMPTIONS.md` before proposing changes.
3. Read `CURRENT-STATUS.md`, then `IMPLEMENTATION-PLAN.md` for work sequencing.
4. Use `ARCHITECTURE.md`, `DATABASE.md`, `DEPLOYMENT.md`, and `VERIFICATION.md` while implementing.
5. Paste `CODEX-START-PROMPT.md` into Codex after opening the actual repository.

## ZIP contents
- These updated handoff documents.
- `source/`: clean application source, configuration, lockfile, database SQL, database migration history, tests, existing AGENTS.md, DEPLOY.md and roadmap.md.
- `historical-plans/`: earlier saved plans, retained for rationale only; their old branding, hosting recommendations and completion status are not current instructions.
- `MANIFEST.json`: filenames, sizes and SHA-256 hashes for the package, excluding the manifest itself.

No repository metadata, node_modules, build output, .env, .dev.vars, credentials, account cookies, database dumps, private applicant files, production logs or full conversation transcripts are included. This is a source-and-context handoff, not a database or deployment backup. Secret values and production data must remain in their existing owner-controlled services.

The documents distinguish code that exists, owner-confirmed live behavior, and unverified work. Tests passing does not mean the latest Cloudflare deployment or R2 upload flow works. The source is the authoritative implementation; the current handoff overrides obsolete narrative in historical plans and deployment notes, not actual code.

## Most important corrections to the old ZIP
- The approved brand is now **Raey Tutors**; Bright Path remains only in compatibility identifiers and the existing Telegram handle.
- Sign-in and account email delivery were confirmed by the owner; administrator access was confirmed with `hailomrct@gmail.com`.
- Zod 4 replaced the unsafe legacy-peer-deps workaround.
- Private R2 binding and tutor-document upload code now exist, but a real deployed upload has not been verified.
- Application review and request resolution now use verified Better Auth administrator checks. Older admin endpoints remain closed deliberately.
- Basic/Standard/Pro plans are editable in `/admin`, with placeholder prices and benefits, not approved commercial terms.
- Student age gating, managed child accounts, real role dashboards, payment screenshot verification, teaching calendars, attendance/progress and verified Telegram linking remain future work.
- `database/005-applications-plans.sql` is required for the newest admin/application/plan functionality on Neon; its live application has not been confirmed.

Existing historical AGENTS.md and DEPLOY.md contain some obsolete statements. See the explicit conflict list in `ARCHITECTURE.md` and `DEPLOYMENT.md`; do not blindly execute every instruction in those files.
