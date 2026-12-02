-- Verified account-to-Telegram linking. Do not use telegram_chats.is_admin for authorization.
create table if not exists public.bpt_telegram_link_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.bpt_user(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists bpt_telegram_link_tokens_user_created on public.bpt_telegram_link_tokens(user_id,created_at desc);
create table if not exists public.bpt_telegram_account_links (
  id uuid primary key default gen_random_uuid(),
  chat_id bigint not null,
  telegram_username text,
  user_id uuid not null references public.bpt_user(id) on delete restrict,
  linked_at timestamptz not null default now(),
  revoked_at timestamptz
);
create unique index if not exists bpt_telegram_active_chat_unique on public.bpt_telegram_account_links(chat_id) where revoked_at is null;
create unique index if not exists bpt_telegram_active_user_unique on public.bpt_telegram_account_links(user_id) where revoked_at is null;
create table if not exists public.bpt_telegram_link_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.bpt_user(id) on delete restrict,
  chat_id bigint not null,
  action text not null check (action in ('linked','revoked')),
  actor_kind text not null check (actor_kind in ('account','telegram')),
  created_at timestamptz not null default now()
);
create index if not exists bpt_telegram_link_events_user_created on public.bpt_telegram_link_events(user_id,created_at desc);
alter table public.bpt_telegram_link_tokens enable row level security;
alter table public.bpt_telegram_account_links enable row level security;
alter table public.bpt_telegram_link_events enable row level security;

create or replace function public.consume_telegram_link(p_token_hash text,p_chat_id bigint,p_first_name text,p_username text)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare link_user uuid;
begin
  if p_token_hash !~ '^[0-9a-f]{64}$' then return false; end if;
  select user_id into link_user from public.bpt_telegram_link_tokens
    where token_hash=p_token_hash and consumed_at is null and expires_at>now() for update;
  if link_user is null then return false; end if;
  if exists(select 1 from public.bpt_telegram_account_links where revoked_at is null and (user_id=link_user or chat_id=p_chat_id)) then return false; end if;
  update public.bpt_telegram_link_tokens set consumed_at=now() where token_hash=p_token_hash;
  begin
    insert into public.bpt_telegram_account_links(chat_id,telegram_username,user_id) values(p_chat_id,p_username,link_user);
    insert into public.bpt_telegram_link_events(user_id,chat_id,action,actor_kind) values(link_user,p_chat_id,'linked','telegram');
  exception when unique_violation then
    return false;
  end;
  return true;
end $$;

create or replace function public.telegram_account_for_chat(p_chat_id bigint)
returns table(user_id uuid,name text,roles text[],language text)
language sql stable security definer set search_path=public,pg_temp as $$
  select u.id,u.name,array_agg(r.role order by r.role),
    case when p.preferences->>'language'='am' then 'am' else 'en' end
  from public.bpt_telegram_account_links l join public.bpt_user u on u.id=l.user_id
  join public.bpt_roles r on r.user_id=u.id left join public.bpt_profiles p on p.user_id=u.id
  where l.chat_id=p_chat_id and l.revoked_at is null group by u.id,p.preferences
$$;

create or replace function public.telegram_classes_for_chat(p_chat_id bigint,p_kind text)
returns table(subject text,starts_at timestamptz,duration_minutes smallint,meeting_provider text,meeting_url text,status text,attendance_status text,progress_note text)
language sql stable security definer set search_path=public,pg_temp as $$
  select c.subject,c.starts_at,c.duration_minutes,c.meeting_provider,c.meeting_url,c.status,a.status,p.content
  from public.bpt_telegram_account_links l join public.bpt_classes c on l.revoked_at is null and l.chat_id=p_chat_id
  left join public.bpt_class_attendance a on a.class_id=c.id left join public.bpt_class_progress_notes p on p.class_id=c.id
  where ((p_kind='sessions' and c.starts_at>=now()-interval '1 day' and c.status='scheduled')
      or (p_kind='report' and c.starts_at>=now()-interval '14 days' and p.content is not null))
    and (c.tutor_user_id=l.user_id or c.student_user_id=l.user_id
      or exists(select 1 from public.bpt_family_relationships f where f.parent_id=l.user_id and f.student_id=c.student_user_id and f.status='accepted')
      or exists(select 1 from public.bpt_managed_children mc where mc.parent_id=l.user_id and mc.id=c.managed_child_id))
  order by c.starts_at limit 20
$$;

create or replace function public.telegram_link_status_for_user(p_user_id uuid)
returns table(linked_at timestamptz,username text)
language sql stable security definer set search_path=public,pg_temp as $$
  select l.linked_at,l.telegram_username from public.bpt_telegram_account_links l
  where l.user_id=p_user_id and l.revoked_at is null limit 1
$$;

create or replace function public.revoke_telegram_account_link(p_user_id uuid)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare old_chat bigint;
begin
  update public.bpt_telegram_account_links set revoked_at=now() where user_id=p_user_id and revoked_at is null returning chat_id into old_chat;
  if old_chat is null then return false; end if;
  insert into public.bpt_telegram_link_events(user_id,chat_id,action,actor_kind) values(p_user_id,old_chat,'revoked','account');
  return true;
end $$;

revoke all on function public.consume_telegram_link(text,bigint,text,text) from public;
revoke all on function public.telegram_account_for_chat(bigint) from public;
revoke all on function public.telegram_classes_for_chat(bigint,text) from public;
revoke all on function public.telegram_link_status_for_user(uuid) from public;
revoke all on function public.revoke_telegram_account_link(uuid) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='anon') then
    execute 'revoke all on function public.consume_telegram_link(text,bigint,text,text) from anon';
    execute 'revoke all on function public.telegram_account_for_chat(bigint) from anon';
    execute 'revoke all on function public.telegram_classes_for_chat(bigint,text) from anon';
    execute 'revoke all on function public.telegram_link_status_for_user(uuid) from anon';
    execute 'revoke all on function public.revoke_telegram_account_link(uuid) from anon';
  end if;
  if exists(select 1 from pg_roles where rolname='authenticated') then
    execute 'revoke all on function public.consume_telegram_link(text,bigint,text,text) from authenticated';
    execute 'revoke all on function public.telegram_account_for_chat(bigint) from authenticated';
    execute 'revoke all on function public.telegram_classes_for_chat(bigint,text) from authenticated';
    execute 'revoke all on function public.telegram_link_status_for_user(uuid) from authenticated';
    execute 'revoke all on function public.revoke_telegram_account_link(uuid) from authenticated';
  end if;
  if exists(select 1 from pg_roles where rolname='service_role') then
    execute 'grant execute on function public.consume_telegram_link(text,bigint,text,text) to service_role';
    execute 'grant execute on function public.telegram_account_for_chat(bigint) to service_role';
    execute 'grant execute on function public.telegram_classes_for_chat(bigint,text) to service_role';
    execute 'grant execute on function public.telegram_link_status_for_user(uuid) to service_role';
    execute 'grant execute on function public.revoke_telegram_account_link(uuid) to service_role';
    execute 'grant all on public.bpt_telegram_link_tokens,public.bpt_telegram_account_links,public.bpt_telegram_link_events to service_role';
  end if;
end $$;
