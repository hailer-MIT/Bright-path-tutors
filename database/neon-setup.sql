-- Raey Tutors: one-time Neon setup. Paste into Neon -> SQL Editor -> Run.
-- Safe to run again (skips anything that already exists).

create table if not exists telegram_chats (
  chat_id bigint primary key,
  first_name text,
  username text,
  is_admin boolean not null default false, -- legacy, untrusted; never used for permissions
  pending_action text,
  linked_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table if not exists telegram_messages (
  update_id bigint primary key,
  chat_id bigint not null,
  text text,
  raw_update jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_telegram_messages_chat_id on telegram_messages (chat_id);

create table if not exists tutor_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text,
  telegram text,
  subjects text[] not null default '{}',
  years_experience int,
  bio text,
  references_text text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists bot_requests (
  id uuid primary key default gen_random_uuid(),
  chat_id bigint not null,
  kind text not null,
  body text,
  status text not null default 'open',
  created_at timestamptz not null default now()
);
create index if not exists idx_bot_requests_open on bot_requests (status, created_at);

-- Also run database/005-applications-plans.sql (application details + subscription plans).
-- Also run database/006-application-review-history.sql (private admin review notes/history).
-- Also run database/007-student-age-gate.sql (self-declared 13+ independent student accounts).
-- Then run database/028-tutor-applicant-accounts.sql before enabling tutor applicant sign-up.
-- Also run database/008-managed-children.sql (parent-owned under-13 child records).
-- Also run database/009-manual-billing-setup.sql before setting payment destinations/terms.
-- Also run database/010-manual-payments.sql before accepting payment submissions.
-- Also run database/011-tutor-account-linking.sql before linking tutor accounts.
-- Also run database/012-classes-calendar.sql before scheduling classes.
-- Also run database/013-verified-telegram-linking.sql before account-to-chat linking.
-- Also run database/014-telegram-notification-outbox.sql before linked-account notifications.
-- Also run database/015-testimonial-moderation.sql before enabling account testimonials.
-- Also run database/016-tutor-resource-library.sql before enabling tutor course PDFs.
-- Also run database/017-telegram-webhook-retries.sql before enabling retry-safe Telegram requests.
-- Also run database/018-tutor-resource-access.sql before enabling public/private tutor resource access.
-- Also run database/019-support-and-notification-outbox.sql before enabling the contact form and admin alerts.
-- Also run database/020-lesson-requests.sql before enabling the public booking flow.
-- Also run database/021-admin-notification-emails.sql before using /admin?section=email-alerts.
-- Also run database/022-tutor-profiles.sql before enabling the tutor showcase and review workflow.
-- Also run database/023-telegram-payment-proofs.sql before enabling Telegram payment proofs.
-- Also run database/024-policy-content.sql before using /admin?section=policies.
-- Also run database/025-audit-log.sql before using /admin?section=audit-log.
-- Also run database/026-telegram-request-replies.sql before enabling private Telegram request replies.
-- Also run database/027-versioned-policy-acceptance.sql before enabling versioned parent policy acceptance.
