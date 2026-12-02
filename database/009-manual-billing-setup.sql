-- Raey Tutors: owner-configurable manual billing policy, durations and payment destinations.
-- This creates setup only; payments stay disabled until complete approved values are entered.
-- Paste into Neon -> SQL Editor -> Run. Safe to run again.
alter table public.subscription_plans add column if not exists duration_days integer;
alter table public.subscription_plans add column if not exists sessions_included integer;
alter table public.subscription_plans drop constraint if exists subscription_plans_sessions_included_check;
alter table public.subscription_plans add constraint subscription_plans_sessions_included_check check (sessions_included is null or sessions_included between 1 and 200);
alter table public.subscription_plans drop constraint if exists subscription_plans_duration_days_check;
alter table public.subscription_plans add constraint subscription_plans_duration_days_check check (duration_days is null or duration_days between 1 and 366);

create table if not exists public.payment_destinations (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('telebirr','cbe_birr')),
  account_label text not null check (length(trim(account_label)) between 2 and 100),
  account_number text not null check (length(trim(account_number)) between 5 and 40),
  active boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bpt_billing_settings (
  id smallint primary key default 1 check (id=1),
  agreement_version text not null default '',
  agreement_text text not null default '',
  agreement_text_am text not null default '',
  refund_policy text not null default '',
  refund_policy_am text not null default '',
  activation_after_approval boolean not null default false,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.bpt_billing_settings (id) values (1) on conflict (id) do nothing;
alter table public.payment_destinations enable row level security;
alter table public.bpt_billing_settings enable row level security;
