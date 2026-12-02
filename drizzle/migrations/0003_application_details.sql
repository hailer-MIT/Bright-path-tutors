alter table public.tutor_applications add column if not exists email text;
alter table public.tutor_applications add column if not exists gender text;
alter table public.tutor_applications add column if not exists kebele text;
alter table public.tutor_applications add column if not exists woreda text;
alter table public.tutor_applications add column if not exists zone text;
alter table public.tutor_applications add column if not exists region text;
alter table public.tutor_applications add column if not exists documents jsonb not null default '[]'::jsonb;