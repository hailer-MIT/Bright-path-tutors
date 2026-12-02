-- Durable, retryable Telegram notices for linked verified accounts.
create table if not exists public.bpt_telegram_notification_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.bpt_user(id) on delete restrict,
  event_type text not null check (event_type in ('payment_reviewed','class_scheduled','attendance_saved','progress_note_saved')),
  message_en text not null check (length(message_en) between 1 and 2000),
  message_am text not null check (length(message_am) between 1 and 2000),
  dedupe_key text not null,
  attempts smallint not null default 0 check (attempts between 0 and 5),
  next_attempt_at timestamptz not null default now(),
  locked_until timestamptz,
  delivered_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique(user_id,dedupe_key)
);
create index if not exists bpt_telegram_outbox_due on public.bpt_telegram_notification_outbox(next_attempt_at,created_at)
  where delivered_at is null and attempts<5;
create index if not exists bpt_telegram_outbox_user_created on public.bpt_telegram_notification_outbox(user_id,created_at desc);
alter table public.bpt_telegram_notification_outbox enable row level security;

create or replace function public.revoke_telegram_account_link(p_user_id uuid)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare old_chat bigint;
begin
  update public.bpt_telegram_account_links set revoked_at=now() where user_id=p_user_id and revoked_at is null returning chat_id into old_chat;
  if old_chat is null then return false; end if;
  insert into public.bpt_telegram_link_events(user_id,chat_id,action,actor_kind) values(p_user_id,old_chat,'revoked','account');
  update public.bpt_telegram_notification_outbox set attempts=5,locked_until=null,last_error='Telegram link disconnected'
    where user_id=p_user_id and delivered_at is null and attempts<5;
  return true;
end $$;
