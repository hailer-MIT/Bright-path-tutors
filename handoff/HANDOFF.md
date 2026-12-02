# Product context and project history

## Purpose and audience
Raey Tutors is a tutoring service for Ethiopia, initially Addis Ababa, covering grades 4–12. The initial goal was a fast clickable demonstration for a co-founder meeting, then a small operational pilot that earns revenue through tutoring. The website must convey credibility and support recruitment, family registration and teaching oversight without pretending sample records are real.

The owner is a software engineer based in Nairobi (UTC+3). Use English for handoff/technical communication. The product supports English and Amharic. Prices are ETB; the intended manual payment channels are Telebirr/CBE Birr.

## Intended model
Hybrid website and Telegram: website for public information, recruitment, accounts, detailed administration and dashboards; Telegram for reminders, quick actions and manual-payment proof. Telegram is optional: equivalent essential functionality must remain possible on the website. Classes use externally hosted Zoom/Google Meet links entered manually. No in-app video platform is requested.

There are four intended roles: parent, student aged 13+, tutor and admin. Under-13 children are parent-managed and cannot self-register or have an independent login. Enrollment is intended to use Basic, Standard and Pro subscription choices with agreed terms and escalating benefits. Most of this operational model is still planned, not implemented.

## Identity and hosting
- Approved public brand: Raey Tutors, replacing Bright Path Tutors on 2 December.
- Canonical production site: https://raeytutors.com.
- GitHub repository of record: https://github.com/hailer-MIT/Bright-path-tutors, branch main.
- Worker identifier: `bright-path-tutors-normal` (do not rename just for branding).
- Existing Telegram handle: `@BrightPathTutors_Bot`; it still appears in code and is not a new Raey handle.
- Private R2 bucket: `raey-private-uploads`; binding: `PRIVATE_UPLOADS`.
- Account sender: `accounts@raeytutors.com`, AgentCourier.
- Public contact address now displayed: `support@raeytutors.com`; mailbox existence/receipt has not been confirmed.

## How the source evolved
The initial version was a clickable React demo with sample tutor lists, role dashboards and a simulated Telegram screen. A live bot and database storage were added. A separate repository (`project-companion`) contained newer portable account/hosting work. With the owner's approval its source was imported into Bright-path-tutors on 29 November, replacing the earlier sign-in implementation. Keep Bright-path-tutors as the continuing codebase; do not resume work in the obsolete parallel repository.

The earlier Lovable Cloud account/administrator did not transfer to Better Auth. Better Auth roles are separately protected, and there is no first-signup administrator bootstrap. An older fallback migration contains legacy account/role/testimonial objects; they do not define current Better Auth authorization.

## Recent milestones
- `664af2e`: account UUID generation and Cloudflare client-IP configuration fixed the reproduced Better Auth startup/sign-in issue.
- `7e8913a`: temporary legacy-peer-deps workaround; superseded, do not reintroduce.
- `f111929`: Zod 4 dependency correction and removal of the workaround.
- `1a61739`: verified purchased-domain sender configured.
- `309dbb7`: roadmap reflects working live sign-in and account email delivery.
- `cd3234f`: owner confirmed administrator access.
- `55c1542`: Raey branding, top-right profile menu, persistent EN/Amharic switch, translated public-page text.
- `b514bf0`: private R2 Worker binding configuration.
- `7c7cc9d`: expanded tutor application, private document uploads, administrator plan editing, clearer save errors and rebranded email bodies.

These are source history references, not proof that every commit is deployed live.

## Operating strategy and boundaries
Earlier guidance recommended manual validation with approximately 5–10 tutors and 10–20 families before broad rollout; these are suggested pilot sizes, not commitments. Tutor safeguarding, commercial terms, payouts/commission, cancellation/refund/no-show rules, data retention and role responsibilities need owner/co-founder approval. Do not silently invent binding policies. Do not add automated payments, automated meeting provisioning, native apps, in-app chat/video, LMS/quizzes or elaborate analytics to this phase.
