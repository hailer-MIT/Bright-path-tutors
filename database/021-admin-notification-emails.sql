-- Raey Tutors: editable admin notification recipients with one locked default.
-- hailomrct@gmail.com is the default and cannot be changed or deleted from the UI.
-- hailomasegede@gmail.com (and any future addresses) can be added or removed.
create table if not exists public.bpt_admin_notification_emails (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (length(email) between 3 and 254),
  is_locked boolean not null default false,
  added_by uuid references public.bpt_user(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.bpt_admin_notification_emails(email, is_locked) values
  ('hailomrct@gmail.com', true),
  ('hailomasegede@gmail.com', false)
on conflict (email) do nothing;

create or replace function public.bpt_admin_email_protect_locked()
returns trigger language plpgsql as $$
begin
  if old.is_locked then
    raise exception 'Locked admin notification email cannot be modified or deleted.';
  end if;
  return new;
end $$;

drop trigger if exists bpt_admin_email_protect on public.bpt_admin_notification_emails;
create trigger bpt_admin_email_protect before update or delete on public.bpt_admin_notification_emails
  for each row execute function public.bpt_admin_email_protect_locked();

alter table public.bpt_admin_notification_emails enable row level security;
revoke all on public.bpt_admin_notification_emails from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    execute 'grant all on public.bpt_admin_notification_emails to service_role';
  end if;
end $$;

create or replace function public.bpt_admin_email_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists bpt_admin_email_touch on public.bpt_admin_notification_emails;
create trigger bpt_admin_email_touch before update on public.bpt_admin_notification_emails
  for each row execute function public.bpt_admin_email_touch_updated_at();

-- Also run database/019-...sql and database/020-...sql before enabling contact and booking flows.
