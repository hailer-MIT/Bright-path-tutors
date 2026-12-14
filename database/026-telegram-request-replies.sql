-- Module D: Telegram bot request reply history and resolution tracking.
-- Additive only. Existing bot_requests rows keep their status; managed neon_auth tables are untouched.

-- Replies previously overwrote the request itself; now every reply is appended so history survives.
alter table public.bot_requests add column if not exists telegram_message_id bigint;
alter table public.bot_requests add column if not exists resolved_at timestamptz;
alter table public.bot_requests add column if not exists resolved_by uuid references public.bpt_user(id) on delete set null;

create table if not exists public.bpt_bot_request_replies (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.bot_requests(id) on delete cascade,
  admin_user_id uuid references public.bpt_user(id) on delete set null,
  body text not null check (length(body) between 1 and 4000),
  telegram_sent boolean not null default false,
  telegram_error text,
  created_at timestamptz not null default now()
);
create index if not exists bpt_bot_request_replies_request on public.bpt_bot_request_replies(request_id, created_at);

alter table public.bpt_bot_request_replies enable row level security;
revoke all on public.bpt_bot_request_replies from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    execute 'grant all on public.bpt_bot_request_replies to service_role';
  end if;
  if exists(select 1 from pg_roles where rolname='anon') then execute 'revoke all on public.bpt_bot_request_replies from anon'; end if;
  if exists(select 1 from pg_roles where rolname='authenticated') then execute 'revoke all on public.bpt_bot_request_replies from authenticated'; end if;
end $$;
