# Prompt to start Codex

Paste the following into Codex after opening the repository or clean source/ folder:

---
You are continuing Raey Tutors, not starting a new app. Read the handoff documents in the supplied ZIP, especially READ-ME-FIRST, HANDOFF, CURRENT-STATUS, RULES-AND-ASSUMPTIONS, ARCHITECTURE, DATABASE, DEPLOYMENT, IMPLEMENTATION-PLAN and VERIFICATION, then inspect actual source and root AGENTS.md. Do not treat superseded historical plans/DEPLOY text as current facts.

Canonical repository: hailer-MIT/Bright-path-tutors/main. Canonical site https://raeytutors.com. Latest feature snapshot 7c7cc9d; handoff dated 2 December 2026. Preserve the existing React/TanStack Start/Tailwind architecture, Raey branding and deep-green/gold design. Do not introduce services/dependencies without asking. No wholesale rewrite or duplicate router. Keep existing git history; never force-push/rebase published history.

Start by summarizing implemented versus owner-confirmed-live versus unverified versus planned. Check status/logs/tests safely before changing anything. Account sign-in/email/admin were owner-confirmed; tutor R2 upload and plan persistence still require deployed end-to-end acceptance plus database/005-applications-plans.sql. The Mark handled issue has no confirmed root cause; reproduce with an authorized test request and capture safe error text. Do not report it fixed just because the button now shows errors.

Build only the next coherent agreed task, not all phases. Essential rules: under-13 no independent login (not built yet); parent-only managed children; role assignments protected; every private handler independently checks verified session/role/ownership; Telegram never grants admin; legacy is_admin untrusted; files private; messages/actions/notifications need durable audit (not complete yet); placeholder plans are not approved prices or enforced entitlements; Zoom/Meet links manually entered; website fallback for essential bot workflows.

Never paste/log secrets, cookies, reset tokens, production child/payment/tutor records. Secrets stay in owner settings. Do not run the old Telegram webhook script on the manual-secret live bot or drop pending messages. Do not weaken hashing or use legacy-peer-deps. Ask for owner-only business/provider actions when necessary, naming the smallest required action. No production mutations without clear owner authorization.

Run affected tests with capped workers, add business/permission boundary tests, and verify the central flow signed in with synthetic data in the real deployment state when possible. Distinguish unit tests from live proof. Update roadmap and technical rules as needed, commit focused changes without rewriting history, and report what changed, what passed, what remains unverified, and owner actions.

First recommendation: finish acceptance/safety of existing recruitment/plan features, then complete language coverage and family/student role routing/age gate in the phased plan; let owner choose the immediate coherent task if deployment dependencies are unavailable.
---
