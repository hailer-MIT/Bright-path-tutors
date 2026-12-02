-- Raey Tutors: explicitly link an approved application to its verified account.
create table if not exists public.bpt_tutor_accounts (
  user_id uuid primary key references public.bpt_user(id) on delete restrict,
  application_id uuid not null unique references public.tutor_applications(id) on delete restrict,
  active boolean not null default true,
  linked_by text not null,
  linked_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.bpt_tutor_accounts enable row level security;
