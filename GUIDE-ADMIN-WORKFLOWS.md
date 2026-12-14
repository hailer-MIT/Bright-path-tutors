# Admin and Dashboard Workflow Guide

Prepared: 2026-12-14

This guide describes the current code paths in this repository and gives safe ways to preview the workflows. It does not create database rows or claim that production setup is complete. Live admin functions require a verified admin session and the required database migrations/configuration. The public `/demo` area uses sample data only and is not the live admin console.

## Where to open the admin dashboard

1. Sign in with an account that has the verified `admin` role.
2. Open `/admin` (the route is protected; `/demo` is a sample dashboard).
3. Use the role sidebar links below. The section query names are included so you can open a page directly.

If the page reports that access or data is unavailable, check the verified account role, database connection and required migrations rather than entering sample information into production.

## Policy drafts

**Where:** `/admin?section=policies` (sidebar: **Policies**).

The policy editor stores editable, versioned English and Amharic drafts for **Terms of Service**, **Privacy Notice**, and **Payment and Refund Policy**. Select **Edit draft** to change an unpublished version; published versions remain immutable. Parents see the active versions for their selected language in the plan payment flow and must accept them. Each accepted document version and its text is saved with the payment request. Before publishing, replace placeholders, verify all operational claims, confirm English and Amharic agree, and have the business owner review the terms. The seeded Amharic drafts intentionally require a qualified translation and review.

### Starter draft: Service Agreement

> Raey Tutors connects learners with tutoring support for the subjects and grade levels shown in the learner’s plan. The plan includes [NUMBER] sessions of [DURATION] minutes during [PLAN PERIOD], at a total price of [AMOUNT ETB]. The tutor and parent agree on the schedule through the platform or its approved communication channels. A class is confirmed only after the schedule is recorded. Parents are responsible for providing accurate learner details and a safe learning environment. Tutors must keep learner information private and use it only to provide tutoring. The current cancellation, missed-session and refund rules are in the Refund Policy. For questions or complaints, contact [SUPPORT EMAIL/TELEGRAM]. This agreement version takes effect on [DATE] and applies when accepted by the parent.

### Starter draft: Cancellation and Refund Policy

> A parent may request a schedule change at least [NOTICE PERIOD] before a class. A late cancellation or missed class is handled as follows: [RULE]. If Raey Tutors or the assigned tutor cancels, the family may choose a replacement time or [REMEDY]. Refund eligibility for unused sessions is [RULE/PERCENTAGE]; sessions already delivered are [RULE]. Approved refunds are sent to [ORIGINAL PAYMENT METHOD/PROCESS] within [PROCESSING TIME]. Payment proof is reviewed by an administrator; submitting proof does not itself activate a plan. Questions or disputes can be sent to [SUPPORT CONTACT]. This draft is not ready to publish until all bracketed terms are agreed and the Amharic version has been reviewed.

The initial drafts are in the admin editor and include placeholders where business facts or approved terms are missing. They are operational starting points, not final legal advice or agreed commercial terms. The editor’s publish action makes a version active; the system blocks publication with placeholders and blocks payment enablement until all three policy types are published in both languages.

## Lesson requests: preview and full flow

**Admin queue:** `/admin?section=lesson-requests` (sidebar: **Lesson requests**).

**Create a request:** open `/tutors`, choose a tutor card and use **Book**. The intended flow collects subject/grade, preferred days/time and contact details, then submits a request for admin follow-up. The admin queue shows the request and its current status. Use its available status/action controls to record follow-up; this request is not an approved payment or an active subscription.

For a static preview, open `/demo/admin` and scroll to **Sample lesson requests**. Those labeled rows are fixed showcase data; they are not saved to Neon and cannot send email/Telegram notifications. Parent class and progress examples are available at `/demo/parent`. To exercise the live flow, use a test identity in a non-production environment. Do not submit a made-up request to the production admin inbox unless you intend it to be handled as a real lead.

## Class calendar and parent progress

**Admin scheduler:** `/admin?section=classes` (sidebar: **Class calendar**). Scheduling is currently an admin action. It offers active-plan learners, tutor, subject, date/time and meeting details; the page also lists classes.

**Parent view:** `/account?section=classes` (sidebar: **Classes and progress**). A parent should see their own family’s class/progress information when the live account and database are configured. Student and tutor views are under `/student?section=classes` and `/tutor?section=classes`.

Class times display an explicit GMT offset; the admin scheduler uses “GMT+3 (Addis Ababa time)” for its local datetime input. Do not assume parents can schedule or reschedule from their dashboard; the current scheduler is admin-side.

## Billing settings: what they control and where they appear

**Where:** `/admin?section=billing` (sidebar: **Billing settings**).

This page stores the manual-payment enable switch, activation behavior, and payment destinations such as Telebirr or CBE Birr. Edit the Terms of Service, Privacy Notice and Payment and Refund Policy under `/admin?section=policies`. Public pricing/plan details are managed separately at `/admin?section=plans`; the parent’s payment flow is under `/account?section=payments`.

Saving incomplete settings does not enable payment collection. The server requires valid plan prices/durations/session allowances, activation-on-approval configuration, at least one active destination, and reviewed active versions of all three policy documents in English and Amharic. Parent checkout displays the current policy texts and versions, requires acceptance, and snapshots the accepted versions with the payment request. Never put real account numbers into a public demo or share them in chat.

## Payment review: safe end-to-end test

**Admin review page:** `/admin?section=payments` (sidebar: **Payment review**).

**Parent payment page:** `/account?section=payments` (sidebar: **Payments and plans**).

1. Confirm this is a non-production environment or that you intend to make a real payment. Verify the plan, amount, destination and refund terms with the business owner.
2. In admin Billing settings, configure a test destination only in a test environment, complete all required plan durations/session counts, and keep payments disabled until the settings are reviewed.
3. Sign in as a test parent and choose an eligible plan. Submit a payment request and upload a clearly marked test receipt only in the non-production environment. The system should show a pending request.
4. Sign in as admin and open Payment review. Inspect the request and proof using the protected download link. Approve only if it is a legitimate transfer; rejection requires an explanatory note.
5. Confirm the request status and plan activation for that test learner, then record the result and clean up test data using an approved environment-specific method.

Do not create a false receipt or approve an unpaid production request. If no staging database exists, use the sample-only `/demo` experience instead of attempting a live payment test. The payment review page lists real pending requests; it may be empty until a parent submits one.

## Telegram requests and bot users

**Requests:** `/admin?section=requests` (sidebar: **Telegram requests**). The responsive searchable/filterable table keeps a timestamped reply history under each request after resolution. A reply is saved as pending before Telegram is contacted; if delivery or status recording fails, inspect the saved history and Telegram chat before retrying to avoid duplicate replies.

To exercise the current flow, message the configured production bot only if you intend to create a real request for the admin team. For a test, use a test bot/environment connected to a non-production database. The admin reply is sent to the linked Telegram chat when one is available. The improved reply will quote the original request and remain visible in the dashboard after resolution; that enhancement is not yet implemented.

The separate Telegram-user directory is available to verified admins. It shows available Telegram identity and linked account email; a phone is shown only when verified and stored. It never guesses a user’s phone number.

## Current status versus planned work

- The copied checkout contains the A–G work and these follow-up policy/payment and Telegram reply changes; apply `database/027-versioned-policy-acceptance.sql` before using versioned policy acceptance. `database/026-telegram-request-replies.sql` is required for Telegram reply history.
- TypeScript and the Cloudflare Worker build pass in the local checkout. The full Vitest suite passed on the final run (13 files, 59 tests).
- Live data availability depends on the verified session, migrations, database and deployment configuration.
- The Telegram request table/reply history, separate Telegram-user page, sidebar count badges, role overview metric cards, consistent GMT labels, and dark-mode flash fix are implementation items in `plan123.md`.
- Course catalog management and adding future courses are planned separately. The requested fixed subject list is Module C; admin-managed courses are Module H.
- Telegram AI and phone-number signup/verification are future modules J and K and require provider/configuration decisions.
