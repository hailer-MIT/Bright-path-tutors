-- Account-submitted testimonials. Only server moderation publishes them.
create table if not exists public.bpt_testimonials (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.bpt_user(id) on delete restrict,
  author_name text not null check (length(trim(author_name)) between 2 and 120),
  body_en text,
  body_am text,
  publish_consent_at timestamptz not null default now(),
  publish_consent_version text not null default 'testimonial-public-v1',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewer_id uuid references public.bpt_user(id) on delete restrict,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((body_en is not null and length(trim(body_en)) between 1 and 800) or (body_am is not null and length(trim(body_am)) between 1 and 800)),
  check ((status='pending' and reviewer_id is null and reviewed_at is null) or (status<>'pending' and reviewer_id is not null and reviewed_at is not null))
);
create index if not exists bpt_testimonials_public on public.bpt_testimonials(status,created_at desc) where status='approved';
create index if not exists bpt_testimonials_admin on public.bpt_testimonials(status,created_at desc);
create table if not exists public.bpt_testimonial_reviews (
  id uuid primary key default gen_random_uuid(),
  testimonial_id uuid not null references public.bpt_testimonials(id) on delete restrict,
  reviewer_id uuid not null references public.bpt_user(id) on delete restrict,
  status text not null check (status in ('approved','rejected')),
  created_at timestamptz not null default now()
);
create index if not exists bpt_testimonial_reviews_record on public.bpt_testimonial_reviews(testimonial_id,created_at desc);
alter table public.bpt_testimonials enable row level security;
alter table public.bpt_testimonial_reviews enable row level security;
