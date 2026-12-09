-- Raey Tutors: tutor profiles with option-A publishing (verification checklist +
-- expiry + audit + tutor-written profile drafts, not raw PDF review).
-- Tutor writes their own public profile; an admin verifies against a checklist;
-- the profile expires and must be re-verified.
create table if not exists public.bpt_tutor_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.bpt_user(id) on delete cascade,
  application_id uuid references public.tutor_applications(id) on delete set null,
  status text not null default 'draft' check (status in ('draft','pending_review','approved','expired','rejected','suspended')),
  -- Tutor-written public profile (what families see). Not a raw PDF review.
  profile_text text check (profile_text is null or length(profile_text) between 1 and 3000),
  subjects text[] not null default '{}',
  grade_band text check (grade_band is null or grade_band in ('4–8','9–12')),
  price_etb integer check (price_etb is null or price_etb between 0 and 100000),
  bio text check (bio is null or length(bio) <= 500),
  -- Option A verification checklist
  degree_verified boolean not null default false,
  experience_verified boolean not null default false,
  references_verified boolean not null default false,
  background_verified boolean not null default false,
  verified_by uuid references public.bpt_user(id) on delete set null,
  verified_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bpt_tutor_profiles_status on public.bpt_tutor_profiles(status, expires_at);
create index if not exists bpt_tutor_profiles_user on public.bpt_tutor_profiles(user_id);

create table if not exists public.bpt_tutor_profile_audit (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.bpt_tutor_profiles(id) on delete cascade,
  actor_id uuid references public.bpt_user(id) on delete set null,
  event_type text not null check (event_type in ('draft_created','submitted_for_review','approved','rejected','expired','suspended','reactivated')),
  note text check (note is null or length(note) <= 2000),
  created_at timestamptz not null default now()
);

create index if not exists bpt_tutor_profile_audit_profile on public.bpt_tutor_profile_audit(profile_id, created_at desc);

alter table public.bpt_tutor_profiles enable row level security;
alter table public.bpt_tutor_profile_audit enable row level security;
revoke all on public.bpt_tutor_profiles from public;
revoke all on public.bpt_tutor_profile_audit from public;

do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    execute 'grant all on public.bpt_tutor_profiles, public.bpt_tutor_profile_audit to service_role';
  end if;
  if exists(select 1 from pg_roles where rolname='anon') then
    execute 'revoke all on public.bpt_tutor_profiles, public.bpt_tutor_profile_audit from anon';
  end if;
  if exists(select 1 from pg_roles where rolname='authenticated') then
    execute 'revoke all on public.bpt_tutor_profiles, public.bpt_tutor_profile_audit from authenticated';
  end if;
end $$;

create or replace function public.bpt_tutor_profile_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists bpt_tutor_profiles_touch on public.bpt_tutor_profiles;
create trigger bpt_tutor_profiles_touch before update on public.bpt_tutor_profiles
  for each row execute function public.bpt_tutor_profile_touch_updated_at();
