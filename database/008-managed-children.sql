-- Raey Tutors: parent-controlled records for children without independent accounts.
-- Paste into Neon -> SQL Editor -> Run. Safe to run again.
create table if not exists public.bpt_managed_children (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.bpt_user(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 120),
  grade smallint not null check (grade between 4 and 12),
  guardian_attested_at timestamptz not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists bpt_managed_children_parent_active_created
  on public.bpt_managed_children(parent_id,active,created_at desc);
alter table public.bpt_managed_children enable row level security;
