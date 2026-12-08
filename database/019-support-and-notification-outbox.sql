-- Raey Tutors: real support inbox + a generic, retryable delivery outbox.
-- Additive only. Safe to run twice.
--
-- Why a generic outbox instead of a second Telegram table: support alerts, booking
-- requests, payment proofs and cron dead-letter warnings all need the same
-- claim -> send -> retry-with-backoff loop. One table, one claim function, one runner.

create table if not exists public.bpt_support_tickets (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  name text not null check (length(name) between 1 and 120),
  email text not null check (length(email) between 3 and 254),
  phone text check (phone is null or length(phone) between 5 and 40),
  telegram_username text check (telegram_username is null or length(telegram_username) between 1 and 64),
  visitor_user_id uuid references public.bpt_user(id) on delete set null,
  subject text not null check (length(subject) between 1 and 200),
  source text not null check (source in ('contact','tutor','booking','bot')),
  locale text not null default 'en' check (locale in ('en','am')),
  status text not null default 'new' check (status in ('new','open','waiting','closed')),
  priority smallint not null default 0 check (priority between 0 and 3),
  assigned_to uuid references public.bpt_user(id) on delete set null,
  -- Hashed, never raw: used only to throttle public submissions.
  ip_hash text check (ip_hash is null or length(ip_hash) = 64),
  first_response_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists bpt_support_tickets_inbox on public.bpt_support_tickets(status, created_at desc);
create index if not exists bpt_support_tickets_email on public.bpt_support_tickets(lower(email), created_at desc);
create index if not exists bpt_support_tickets_throttle on public.bpt_support_tickets(ip_hash, created_at desc) where ip_hash is not null;

create table if not exists public.bpt_support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.bpt_support_tickets(id) on delete cascade,
  direction text not null check (direction in ('in','out')),
  author_kind text not null check (author_kind in ('visitor','admin','system')),
  author_id text,
  body text not null check (length(body) between 1 and 4000),
  -- Internal notes are visible in the admin inbox only and never emailed to the visitor.
  internal boolean not null default false,
  locale text not null default 'en' check (locale in ('en','am')),
  created_at timestamptz not null default now(),
  check ((direction = 'in') = (author_kind = 'visitor')),
  check (internal = false or author_kind = 'admin')
);
create index if not exists bpt_support_messages_ticket on public.bpt_support_messages(ticket_id, created_at);

create table if not exists public.bpt_notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('email','telegram')),
  -- Email address or Telegram chat id, as text so both fit one column.
  recipient text not null check (length(recipient) between 1 and 254),
  template text not null check (length(template) between 1 and 64),
  payload jsonb not null default '{}'::jsonb,
  dedupe_key text,
  status text not null default 'pending' check (status in ('pending','sent','failed','dead')),
  attempts smallint not null default 0 check (attempts between 0 and 8),
  next_attempt_at timestamptz not null default now(),
  locked_until timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists bpt_notification_deliveries_dedupe
  on public.bpt_notification_deliveries(dedupe_key) where dedupe_key is not null;
create index if not exists bpt_notification_deliveries_due
  on public.bpt_notification_deliveries(next_attempt_at, created_at)
  where status in ('pending','failed') and attempts < 8;
create index if not exists bpt_notification_deliveries_recent
  on public.bpt_notification_deliveries(created_at desc);

-- Global claim: the cron runner and any request-scoped flush take disjoint work.
-- SKIP LOCKED keeps two workers from sending the same message twice.
create or replace function public.claim_notification_deliveries(p_limit integer default 25)
returns setof public.bpt_notification_deliveries
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  return query
    with picked as (
      select d.id from public.bpt_notification_deliveries d
      where d.status in ('pending','failed')
        and d.next_attempt_at <= now()
        and (d.locked_until is null or d.locked_until < now())
        and d.attempts < 8
      order by d.next_attempt_at, d.created_at
      limit greatest(1, least(coalesce(p_limit, 25), 100))
      for update skip locked
    )
    update public.bpt_notification_deliveries d
      set locked_until = now() + interval '2 minutes',
          attempts = d.attempts + 1,
          updated_at = now()
      from picked
      where d.id = picked.id
      returning d.*;
end $$;

-- Attempts were already incremented by the claim. Bounded exponential backoff,
-- then dead-letter so a broken address cannot spin forever.
create or replace function public.finish_notification_delivery(p_id uuid, p_ok boolean, p_error text default null)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare v_status text;
begin
  if p_ok then
    update public.bpt_notification_deliveries
      set status='sent', sent_at=now(), locked_until=null, last_error=null, updated_at=now()
      where id=p_id and status<>'sent'
      returning status into v_status;
    return coalesce(v_status,'sent');
  end if;

  update public.bpt_notification_deliveries
    set status = case when attempts >= 6 then 'dead' else 'failed' end,
        next_attempt_at = case when attempts >= 6 then next_attempt_at
                               else now() + make_interval(secs => least(3600, 60 * power(2, attempts))) end,
        locked_until = null,
        last_error = left(coalesce(p_error,'delivery failed'), 500),
        updated_at = now()
    where id=p_id and status<>'sent'
    returning status into v_status;
  return coalesce(v_status,'failed');
end $$;

alter table public.bpt_support_tickets enable row level security;
alter table public.bpt_support_messages enable row level security;
alter table public.bpt_notification_deliveries enable row level security;

revoke all on public.bpt_support_tickets from public;
revoke all on public.bpt_support_messages from public;
revoke all on public.bpt_notification_deliveries from public;
revoke all on function public.claim_notification_deliveries(integer) from public;
revoke all on function public.finish_notification_delivery(uuid, boolean, text) from public;

-- Service-role only, exactly like the other bpt_* tables: the browser never touches them.
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    execute 'grant all on public.bpt_support_tickets, public.bpt_support_messages, public.bpt_notification_deliveries to service_role';
    execute 'grant execute on function public.claim_notification_deliveries(integer) to service_role';
    execute 'grant execute on function public.finish_notification_delivery(uuid, boolean, text) to service_role';
  end if;
  if exists(select 1 from pg_roles where rolname='anon') then
    execute 'revoke all on public.bpt_support_tickets, public.bpt_support_messages, public.bpt_notification_deliveries from anon';
  end if;
  if exists(select 1 from pg_roles where rolname='authenticated') then
    execute 'revoke all on public.bpt_support_tickets, public.bpt_support_messages, public.bpt_notification_deliveries from authenticated';
  end if;
end $$;

-- Keep updated_at honest without trusting the app.
create or replace function public.bpt_support_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;
drop trigger if exists bpt_support_tickets_touch on public.bpt_support_tickets;
create trigger bpt_support_tickets_touch before update on public.bpt_support_tickets
  for each row execute function public.bpt_support_touch_updated_at();
drop trigger if exists bpt_notification_deliveries_touch on public.bpt_notification_deliveries;
create trigger bpt_notification_deliveries_touch before update on public.bpt_notification_deliveries
  for each row execute function public.bpt_support_touch_updated_at();
