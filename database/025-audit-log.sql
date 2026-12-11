-- Raey Tutors: system-wide audit log.
-- Records every significant action across the platform (support tickets, lesson
-- requests, tutor profiles, payments, applications, policies, email alerts,
-- classes, plans, testimonials, Telegram requests) in one table so admins can
-- review a chronological trail of who did what, when, and to which object.
create table if not exists public.bpt_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.bpt_user(id) on delete set null,
  actor_name text not null check (length(actor_name) between 1 and 120),
  actor_email text not null check (length(actor_email) between 3 and 254),
  actor_role text check (actor_role is null or actor_role in ('parent','student','tutor','admin')),
  object_type text not null check (length(object_type) between 1 and 60),
  object_id uuid,
  object_reference text check (object_reference is null or length(object_reference) between 1 and 40),
  action text not null check (length(action) between 1 and 40),
  action_detail text not null check (length(action_detail) between 1 and 500),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists bpt_audit_log_created_at on public.bpt_audit_log(created_at desc);
create index if not exists bpt_audit_log_actor on public.bpt_audit_log(actor_id, created_at desc);
create index if not exists bpt_audit_log_object on public.bpt_audit_log(object_type, object_id, created_at desc);
create index if not exists bpt_audit_log_action on public.bpt_audit_log(action, created_at desc);

alter table public.bpt_audit_log enable row level security;
revoke all on public.bpt_audit_log from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    execute 'grant all on public.bpt_audit_log to service_role';
  end if;
end $$;

-- Helper: insert an audit log entry. Safe to call from any server function.
create or replace function public.audit_log(
  p_actor_id uuid,
  p_actor_name text,
  p_actor_email text,
  p_actor_role text,
  p_object_type text,
  p_object_id uuid,
  p_object_reference text,
  p_action text,
  p_action_detail text,
  p_metadata jsonb
) returns void language plpgsql set search_path=public,pg_temp as $$
begin
  insert into public.bpt_audit_log(
    actor_id, actor_name, actor_email, actor_role,
    object_type, object_id, object_reference, action, action_detail, metadata
  ) values (
    p_actor_id, p_actor_name, p_actor_email, p_actor_role,
    p_object_type, p_object_id, p_object_reference, p_action, p_action_detail, p_metadata
  );
end $$;

revoke all on function public.audit_log(uuid,text,text,text,text,uuid,text,text,text,jsonb) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    execute 'grant execute on function public.audit_log(uuid,text,text,text,text,uuid,text,text,text,jsonb) to service_role';
  end if;
end $$;
