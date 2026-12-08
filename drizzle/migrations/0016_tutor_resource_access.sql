-- Add public and student-specific visibility for approved tutor course resources.
alter table public.bpt_tutor_resources
  add column if not exists visibility text not null default 'assigned'
    check (visibility in ('assigned','all_students','selected_students')),
  add column if not exists notes text not null default ''
    check (length(notes) <= 1200);

alter table public.bpt_tutor_resources
  drop constraint if exists bpt_tutor_resources_resource_type_check;
alter table public.bpt_tutor_resources
  add constraint bpt_tutor_resources_resource_type_check
  check (resource_type in ('notes','practice','answer_key','lesson','exam_exercise','exam_answer'));

create table if not exists public.bpt_tutor_resource_recipients (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.bpt_tutor_resources(id) on delete cascade,
  student_user_id uuid references public.bpt_user(id) on delete cascade,
  managed_child_id uuid references public.bpt_managed_children(id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((student_user_id is not null) <> (managed_child_id is not null))
);
create unique index if not exists bpt_tutor_resource_recipient_student
  on public.bpt_tutor_resource_recipients(resource_id,student_user_id) where student_user_id is not null;
create unique index if not exists bpt_tutor_resource_recipient_child
  on public.bpt_tutor_resource_recipients(resource_id,managed_child_id) where managed_child_id is not null;
create index if not exists bpt_tutor_resource_recipients_child
  on public.bpt_tutor_resource_recipients(managed_child_id) where managed_child_id is not null;
alter table public.bpt_tutor_resource_recipients enable row level security;
revoke all on public.bpt_tutor_resource_recipients from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    execute 'grant all on public.bpt_tutor_resource_recipients to service_role';
  end if;
  if exists(select 1 from pg_roles where rolname='anon') then execute 'revoke all on public.bpt_tutor_resource_recipients from anon'; end if;
  if exists(select 1 from pg_roles where rolname='authenticated') then execute 'revoke all on public.bpt_tutor_resource_recipients from authenticated'; end if;
end $$;
