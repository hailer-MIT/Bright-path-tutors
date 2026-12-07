-- Track Telegram webhook delivery separately so failed responses can be retried safely.
create table if not exists public.bpt_telegram_webhook_updates (
  update_id bigint primary key,
  attempts integer not null default 0 check (attempts >= 0),
  locked_until timestamptz,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.bpt_telegram_webhook_updates enable row level security;
revoke all on public.bpt_telegram_webhook_updates from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    execute 'grant all on public.bpt_telegram_webhook_updates to service_role';
  end if;
  if exists(select 1 from pg_roles where rolname='anon') then execute 'revoke all on public.bpt_telegram_webhook_updates from anon'; end if;
  if exists(select 1 from pg_roles where rolname='authenticated') then execute 'revoke all on public.bpt_telegram_webhook_updates from authenticated'; end if;
end $$;
create table if not exists public.bot_requests (id uuid primary key default gen_random_uuid(), chat_id bigint not null, kind text not null, body text, status text not null default 'open', created_at timestamptz not null default now());
alter table public.bot_requests add column if not exists telegram_update_id bigint;
create unique index if not exists bot_requests_telegram_update_unique on public.bot_requests(telegram_update_id) where telegram_update_id is not null;

