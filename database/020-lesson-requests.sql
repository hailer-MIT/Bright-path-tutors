-- Raey Tutors: real lesson requests from the public tutor pages.
-- A request is a lead, not an enrolment. It becomes an enrolment only after a verified
-- account buys a plan (manual payments stay disabled until bilingual terms, plan
-- durations and an active destination exist), so conversion is recorded here and the
-- subscription itself is still created by the payment-review flow.
create table if not exists public.bpt_lesson_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  -- Phase 3 adds tutor_profiles and backfills tutor_profile_id; slugs are stable already.
  tutor_profile_id uuid,
  tutor_slug text check (tutor_slug is null or length(tutor_slug) between 1 and 80),
  tutor_name text check (tutor_name is null or length(tutor_name) between 1 and 120),
  requester_name text not null check (length(requester_name) between 1 and 120),
  email text not null check (length(email) between 3 and 254),
  phone text check (phone is null or length(phone) between 5 and 40),
  telegram_username text check (telegram_username is null or length(telegram_username) between 1 and 64),
  student_name text check (student_name is null or length(student_name) between 1 and 120),
  student_age_band text check (student_age_band is null or student_age_band in ('under_8','age_8_12','age_13_17','adult')),
  subject text not null check (length(subject) between 1 and 80),
  level text check (level is null or length(level) between 1 and 80),
  preferred_days text[] not null default '{}',
  preferred_time_band text check (preferred_time_band is null or preferred_time_band in ('morning','afternoon','evening','weekend','flexible')),
  timezone text not null default 'Africa/Addis_Ababa' check (length(timezone) between 3 and 64),
  notes text check (notes is null or length(notes) <= 2000),
  locale text not null default 'en' check (locale in ('en','am')),
  source text not null default 'site' check (source in ('site','bot')),
  status text not null default 'new' check (status in ('new','contacted','scheduled','declined','converted')),
  status_note text check (status_note is null or length(status_note) <= 2000),
  handled_by uuid references public.bpt_user(id) on delete set null,
  handled_at timestamptz,
  converted_at timestamptz,
  ip_hash text check (ip_hash is null or length(ip_hash) = 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists bpt_lesson_requests_queue on public.bpt_lesson_requests(status, created_at desc);
create index if not exists bpt_lesson_requests_email on public.bpt_lesson_requests(lower(email), created_at desc);
create index if not exists bpt_lesson_requests_throttle on public.bpt_lesson_requests(ip_hash, created_at desc) where ip_hash is not null;

create table if not exists public.bpt_lesson_request_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.bpt_lesson_requests(id) on delete cascade,
  actor_kind text not null check (actor_kind in ('visitor','admin','system')),
  actor_id text,
  from_status text,
  to_status text,
  note text check (note is null or length(note) <= 2000),
  created_at timestamptz not null default now(),
  check ((actor_kind = 'visitor') = (from_status is null))
);
create index if not exists bpt_lesson_request_events_request on public.bpt_lesson_request_events(request_id, created_at);

alter table public.bpt_lesson_requests enable row level security;
alter table public.bpt_lesson_request_events enable row level security;
revoke all on public.bpt_lesson_requests from public;
revoke all on public.bpt_lesson_request_events from public;

do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    execute 'grant all on public.bpt_lesson_requests, public.bpt_lesson_request_events to service_role';
  end if;
  if exists(select 1 from pg_roles where rolname='anon') then
    execute 'revoke all on public.bpt_lesson_requests, public.bpt_lesson_request_events from anon';
  end if;
  if exists(select 1 from pg_roles where rolname='authenticated') then
    execute 'revoke all on public.bpt_lesson_requests, public.bpt_lesson_request_events from authenticated';
  end if;
end $$;

create or replace function public.bpt_lesson_request_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;
drop trigger if exists bpt_lesson_requests_touch on public.bpt_lesson_requests;
create trigger bpt_lesson_requests_touch before update on public.bpt_lesson_requests
  for each row execute function public.bpt_lesson_request_touch_updated_at();
