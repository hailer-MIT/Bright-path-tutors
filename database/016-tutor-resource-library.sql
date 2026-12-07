-- Private course resources uploaded by approved tutors and released by admin review.
create table if not exists public.bpt_tutor_resources (
  id uuid primary key default gen_random_uuid(),
  tutor_user_id uuid not null references public.bpt_user(id) on delete restrict,
  title text not null check (length(trim(title)) between 2 and 120),
  subject text not null check (length(trim(subject)) between 1 and 80),
  grade text not null check (length(trim(grade)) between 1 and 40),
  resource_type text not null check (resource_type in ('notes','practice','answer_key')),
  language text not null check (language in ('en','am')),
  original_name text not null check (length(trim(original_name)) between 1 and 180),
  object_key text not null unique,
  file_size integer not null check (file_size between 1 and 20971520),
  status text not null default 'pending' check (status in ('pending','published','rejected','archived')),
  reviewer_id uuid references public.bpt_user(id) on delete restrict,
  reviewed_at timestamptz,
  review_note text not null default '' check (length(review_note)<=1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status='pending' and reviewer_id is null and reviewed_at is null) or (status<>'pending' and reviewer_id is not null and reviewed_at is not null))
);
create index if not exists bpt_tutor_resources_owner on public.bpt_tutor_resources(tutor_user_id,status,created_at desc);
create index if not exists bpt_tutor_resources_review on public.bpt_tutor_resources(status,created_at) where status='pending';
alter table public.bpt_tutor_resources enable row level security;
revoke all on public.bpt_tutor_resources from public;

create table if not exists public.bpt_tutor_resource_events (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.bpt_tutor_resources(id) on delete restrict,
  actor_id uuid not null references public.bpt_user(id) on delete restrict,
  action text not null check (action in ('uploaded','published','rejected','archived')),
  note text not null default '' check (length(note)<=1000),
  created_at timestamptz not null default now()
);
create index if not exists bpt_tutor_resource_events_history on public.bpt_tutor_resource_events(resource_id,created_at desc);
alter table public.bpt_tutor_resource_events enable row level security;
revoke all on public.bpt_tutor_resource_events from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    execute 'grant all on public.bpt_tutor_resources,public.bpt_tutor_resource_events to service_role';
  end if;
  if exists(select 1 from pg_roles where rolname='anon') then execute 'revoke all on public.bpt_tutor_resources,public.bpt_tutor_resource_events from anon'; end if;
  if exists(select 1 from pg_roles where rolname='authenticated') then execute 'revoke all on public.bpt_tutor_resources,public.bpt_tutor_resource_events from authenticated'; end if;
end $$;

