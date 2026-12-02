-- Raey Tutors: durable administrator notes and tutor application decision history.
-- Paste into Neon -> SQL Editor -> Run. Safe to run again.
create table if not exists public.tutor_application_reviews (
  id uuid primary key default gen_random_uuid(),
  -- Keep the audit record if the source application is removed under a future retention policy.
  application_id uuid not null,
  reviewer_id text not null,
  event_type text not null check (event_type in ('note', 'status_changed')),
  to_status text check (to_status is null or to_status in ('pending', 'approved', 'rejected')),
  note text,
  created_at timestamptz not null default now(),
  constraint tutor_application_reviews_payload_check check (
    (event_type = 'note' and note is not null and length(trim(note)) between 1 and 2000 and to_status is null)
    or (event_type = 'status_changed' and note is null and to_status is not null)
  )
);

create index if not exists idx_tutor_application_reviews_application_created
  on public.tutor_application_reviews (application_id, created_at desc, id desc);

-- This table is accessed only through verified-admin server functions; it has no browser policy/grant.
