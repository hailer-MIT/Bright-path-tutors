-- Raey Tutors: tutor application details + admin-editable subscription plans.
-- Paste into Neon -> SQL Editor -> Run. Safe to run again.
alter table tutor_applications add column if not exists email text;
alter table tutor_applications add column if not exists gender text;
alter table tutor_applications add column if not exists kebele text;
alter table tutor_applications add column if not exists woreda text;
alter table tutor_applications add column if not exists zone text;
alter table tutor_applications add column if not exists region text;
alter table tutor_applications add column if not exists documents jsonb not null default '[]'::jsonb;

create table if not exists subscription_plans (
  id text primary key,
  name text not null,
  price_etb integer not null default 0,
  period text not null default 'month',
  summary text not null default '',
  features text[] not null default '{}',
  permissions text[] not null default '{}',
  featured boolean not null default false,
  sort integer not null default 0,
  updated_at timestamptz not null default now()
);
insert into subscription_plans (id,name,price_etb,period,summary,features,permissions,featured,sort) values
 ('basic','Basic',2400,'month','A steady weekly start for one subject.',
  array['4 sessions per month (60 min)','1 subject','Telegram class reminders','Monthly progress note'],
  array['Book with any approved tutor','Reschedule with 24h notice (1 per month)'],false,1),
 ('standard','Standard',4400,'month','Twice a week with regular progress reports.',
  array['8 sessions per month (60 min)','Up to 2 subjects','Weekly progress report','Attendance shared with parents'],
  array['Choose a preferred tutor','Reschedule with 24h notice (2 per month)','Priority support on Telegram'],true,2),
 ('pro','Pro',7800,'month','Exam-focused support for serious goals.',
  array['12 sessions per month (60 min)','Up to 3 subjects','Mock exams & grade 12 prep','Weekly report + monthly parent call'],
  array['Pick and keep a dedicated tutor','Free tutor change','Unlimited 24h rescheduling','Fastest support response'],false,3)
on conflict (id) do nothing;
