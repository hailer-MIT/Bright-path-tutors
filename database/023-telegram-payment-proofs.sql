-- Raey Tutors: payment proof photos submitted via Telegram.
-- Photos are stored in R2 (PRIVATE_UPLOADS bucket, public access off) and served
-- only through access-checked server code. A payment request can have at most one
-- proof photo; admin reviews it in the payment review page.
create table if not exists public.bpt_telegram_payment_proofs (
  id uuid primary key default gen_random_uuid(),
  payment_request_id uuid not null references public.bpt_payment_requests(id) on delete cascade,
  chat_id bigint not null,
  object_key text not null check (length(object_key) between 1 and 500),
  file_name text check (file_name is null or length(file_name) between 1 and 254),
  mime_type text check (mime_type is null or length(mime_type) between 1 and 100),
  size_bytes bigint check (size_bytes is null or size_bytes between 0 and 10 * 1024 * 1024),
  telegram_file_id text not null check (length(telegram_file_id) between 1 and 200),
  uploaded_at timestamptz not null default now(),
  unique (payment_request_id)
);

create index if not exists bpt_telegram_payment_proofs_payment on public.bpt_telegram_payment_proofs(payment_request_id);

alter table public.bpt_telegram_payment_proofs enable row level security;
revoke all on public.bpt_telegram_payment_proofs from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    execute 'grant all on public.bpt_telegram_payment_proofs to service_role';
  end if;
end $$;
