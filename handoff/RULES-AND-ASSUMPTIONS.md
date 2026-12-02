# Standing rules, agreed requirements and unresolved assumptions

## Approved project values
- Brand: Raey Tutors. English and Amharic. Ethiopian market, Addis first, grades 4–12; ETB, Telebirr/CBE Birr.
- Preserve deep green + gold, Fraunces headings, Plus Jakarta Sans body, existing visual identity and copy unless asked. All pages mobile-first and light on slow networks.
- Hybrid website/Telegram; live video uses manual Zoom/Meet links.
- Profile icon top-right for signed-in users; language switch beside it; every displayed text should eventually have Amharic.

## Delivery and scope rules
- Ask before a new service or dependency. Work one coherent task at a time, report what changed, what was tested and owner actions.
- Backend must be independently exportable and hostable. Do not introduce a new mandatory Lovable gateway dependency without discussing incompatibility.
- Preserve database/table names, Worker identifier, compatibility keys and repository name where renaming could break integrations. Rebrand public-facing text, not all identifiers mechanically.
- Never conflate public sample dashboards with private/live records. Keep `/demo` as a clearly labeled sample tour.
- Website fallback for essential workflows; Telegram must not be a required gate to family participation.

## Security and children
- Under 13: no self-registration or independent login; parent creates/manages the child. Age field must block under-13 student signup server-side as well as in the UI. This requirement is not implemented yet.
- Every private action independently verifies a valid, verified account cookie session and required role/record relationship server-side. A page guard is not sufficient.
- Roles live in protected bpt_roles, separate from editable profiles. No first-user-admin rule, shared admin password, client role trust or Telegram self-grant. Legacy telegram_chats.is_admin is untrusted.
- Parents only see/manage children with a verified authorized relationship; tutor access only assigned classes/students; student access only self; admins remain explicitly authorized. These detailed operational permissions still need implementation and tests.
- Minimize child data. Sensitive tutor documents and payment evidence remain private, accessed only through authorized server code. Public profiles must not expose recruitment documents.
- Never weaken password hashing to fit Workers Free; measure authentication CPU and protect attempts before expensive work. Move to suitable paid resources rather than reduce security.
- Do not store/log/share credentials, session cookies, reset/verification URLs or sensitive query parameters. Prior accidental credential exposure required rotation; never copy old chat credentials into Codex.
- Add permission/business-rule tests with concrete boundaries, and verify real signed-in flows. Administrator actions, outgoing notifications and payment decisions require durable audit history; it is still missing.

## Agreed workflow requirements
- Tutor recruitment fields: name, gender, email, phone, kebele/woreda/zone/region; CV and qualification certificate, optional experience and conduct/award files. No new video requirement was approved.
- Basic/Standard/Pro prices, benefits and permission wording are editable by admin. Families accept a plan agreement. Current defaults are provisional; do not treat them as approved policy.
- Family pays to a phone number displayed by the bot, uploads screenshot, administrator verifies manually. Website fallback too. Payment claim is not proof; receipt and entitlement only after authorized approval.
- Separate Telegram access by role, through verified account linking. Save all messages, notifications and actions. Protect admin/private recipient routing.
- Manually entered Zoom/Meet links, student/tutor calendars, attendance and parent progress access.

## Open business decisions — ask owner before enforcement
- Actual plan prices, benefits, allowances, agreement wording/version and subscription start/expiry rules.
- Payment destination phone/account(s), display label, reference format, who reconciles and who receives receipts.
- Tutor commission, payouts/timing, whether rates vary by subject, dispute/cancellation/refund/no-show rules.
- Safeguarding checklist, reference checks, reviewer responsibilities and tutor appeal/reapplication rules.
- Parent identity/consent, managed-child data fields, age evidence vs self-declaration, ownership/revocation process, tutoring visibility to both parents.
- Document/payment retention periods, deletion/export policy, consent wording and legal review for Ethiopia.
- Schedule time zone and recurrence; Nairobi owner location is not a scheduling policy. Store instants unambiguously and agree product display timezone.
- Whether family/tutor messaging requires operator review and appropriate child-contact boundaries.
- Notifications recipients, templates, batching, quiet hours, retries and admin privileges.
- Co-founder ownership/vesting/accountability, costs and operational staffing.

## Proposals, not agreed requirements
Pilot size 5–10 tutors/10–20 families; no automated payments, in-app video, native apps or complex LMS at first. Workers Paid before real-family launch is the target, but current account plan/payment status has not been checked. R2 cost and retention figures in old guidance must be rechecked against current provider terms before making promises.
