-- Raey Tutors: authenticated manual payment submissions and post-approval subscriptions.
-- Payments cannot be submitted unless migration 009 is configured and billing is enabled.
create table if not exists public.bpt_payment_requests (
  id uuid primary key default gen_random_uuid(),
  payer_id uuid not null references public.bpt_user(id) on delete restrict,
  student_id uuid references public.bpt_user(id) on delete restrict,
  managed_child_id uuid references public.bpt_managed_children(id) on delete restrict,
  plan_id text not null,
  plan_snapshot jsonb not null,
  amount_etb integer not null check (amount_etb > 0),
  agreement_version text not null,
  agreement_snapshot text not null,
  agreement_language text not null check (agreement_language in ('en','am')),
  refund_snapshot text not null,
  destination_snapshot jsonb not null,
  reference text not null unique,
  proof_key text not null unique,
  proof_name text not null,
  proof_size integer not null check (proof_size between 1 and 5242880),
  proof_type text not null check (proof_type in ('application/pdf','image/jpeg','image/png')),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewer_id text,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  check ((student_id is null) <> (managed_child_id is null))
);
create index if not exists bpt_payment_requests_payer_created on public.bpt_payment_requests(payer_id,created_at desc);
create index if not exists bpt_payment_requests_student_created on public.bpt_payment_requests(student_id,created_at desc);
create index if not exists bpt_payment_requests_pending on public.bpt_payment_requests(status,created_at) where status='pending';

create table if not exists public.bpt_payment_review_events (
  id uuid primary key default gen_random_uuid(),
  payment_request_id uuid not null references public.bpt_payment_requests(id) on delete restrict,
  reviewer_id text not null,
  status text not null check (status in ('approved','rejected')),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists bpt_payment_review_events_request on public.bpt_payment_review_events(payment_request_id,created_at desc);

create table if not exists public.bpt_subscriptions (
  id uuid primary key default gen_random_uuid(),
  payment_request_id uuid not null unique references public.bpt_payment_requests(id) on delete restrict,
  payer_id uuid not null references public.bpt_user(id) on delete restrict,
  student_id uuid references public.bpt_user(id) on delete restrict,
  managed_child_id uuid references public.bpt_managed_children(id) on delete restrict,
  plan_id text not null,
  plan_snapshot jsonb not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'active' check (status in ('active','ended')),
  created_at timestamptz not null default now(),
  check ((student_id is null) <> (managed_child_id is null)),
  check (ends_at > starts_at)
);
create index if not exists bpt_subscriptions_student_ends on public.bpt_subscriptions(student_id,status,ends_at desc);
create index if not exists bpt_subscriptions_child_ends on public.bpt_subscriptions(managed_child_id,status,ends_at desc);
alter table public.bpt_payment_requests enable row level security;
alter table public.bpt_payment_review_events enable row level security;
alter table public.bpt_subscriptions enable row level security;
