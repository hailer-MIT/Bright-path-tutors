-- Raey Tutors: class calendar, private meeting links, attendance and progress notes.
create table if not exists public.bpt_classes (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.bpt_subscriptions(id) on delete restrict,
  tutor_user_id uuid not null references public.bpt_user(id) on delete restrict,
  student_user_id uuid references public.bpt_user(id) on delete restrict,
  managed_child_id uuid references public.bpt_managed_children(id) on delete restrict,
  subject text not null check (length(trim(subject)) between 1 and 80),
  starts_at timestamptz not null,
  duration_minutes smallint not null check (duration_minutes in (45,60,90)),
  meeting_provider text not null check (meeting_provider in ('zoom','google_meet')),
  meeting_url text not null check (meeting_url like 'https://%'),
  status text not null default 'scheduled' check (status in ('scheduled','completed','cancelled')),
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((student_user_id is null) <> (managed_child_id is null))
);
create index if not exists bpt_classes_tutor_starts on public.bpt_classes(tutor_user_id,status,starts_at);
create index if not exists bpt_classes_student_starts on public.bpt_classes(student_user_id,status,starts_at);
create index if not exists bpt_classes_child_starts on public.bpt_classes(managed_child_id,status,starts_at);
create index if not exists bpt_classes_subscription_status on public.bpt_classes(subscription_id,status);

create table if not exists public.bpt_class_attendance (
  class_id uuid primary key references public.bpt_classes(id) on delete restrict,
  status text not null check (status in ('present','absent','late','excused')),
  note text not null default '',
  marked_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.bpt_class_progress_notes (
  class_id uuid primary key references public.bpt_classes(id) on delete restrict,
  content text not null check (length(trim(content)) between 1 and 3000),
  updated_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.bpt_class_events (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.bpt_classes(id) on delete restrict,
  actor_id text not null,
  action text not null check (action in ('created','rescheduled','attendance_saved','progress_note_saved')),
  created_at timestamptz not null default now()
);
create index if not exists bpt_class_events_class_created on public.bpt_class_events(class_id,created_at desc);

-- Serialize session allowance checks on the subscription row. Also reject tutor or learner overlaps.
create or replace function public.bpt_validate_class() returns trigger language plpgsql as $$
declare
  sub public.bpt_subscriptions%rowtype;
  allowance integer;
begin
  select * into sub from public.bpt_subscriptions where id=new.subscription_id for update;
  if not found or sub.status<>'active' or sub.starts_at>new.starts_at or sub.ends_at<=new.starts_at then
    raise exception 'An active subscription covering the class start is required.';
  end if;
  if new.status='scheduled' and new.starts_at<=now() then raise exception 'Scheduled classes must start in the future.'; end if;
  if (new.student_user_id is not null and sub.student_id is distinct from new.student_user_id)
     or (new.managed_child_id is not null and sub.managed_child_id is distinct from new.managed_child_id) then
    raise exception 'Class learner must match the subscription learner.';
  end if;
  if not exists(select 1 from public.bpt_tutor_accounts where user_id=new.tutor_user_id and active=true) then
    raise exception 'An actively linked tutor is required.';
  end if;
  allowance := nullif(sub.plan_snapshot->>'sessions_included','')::integer;
  if allowance is null or allowance<1 then raise exception 'The plan has no session allowance.'; end if;
  if (select count(*) from public.bpt_classes c where c.subscription_id=new.subscription_id and c.status<>'cancelled' and c.id<>new.id)>=allowance then
    raise exception 'The plan session allowance has been reached.';
  end if;
  if new.status='scheduled' and exists(select 1 from public.bpt_classes c where c.id<>new.id and c.status='scheduled'
    and (c.tutor_user_id=new.tutor_user_id or
      (new.student_user_id is not null and c.student_user_id=new.student_user_id) or
      (new.managed_child_id is not null and c.managed_child_id=new.managed_child_id))
    and c.starts_at < new.starts_at + (new.duration_minutes * interval '1 minute')
    and new.starts_at < c.starts_at + (c.duration_minutes * interval '1 minute')) then
    raise exception 'The tutor or learner already has a class at this time.';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists bpt_classes_validate on public.bpt_classes;
create trigger bpt_classes_validate before insert or update of subscription_id,tutor_user_id,student_user_id,managed_child_id,starts_at,duration_minutes,status
on public.bpt_classes for each row execute function public.bpt_validate_class();

alter table public.bpt_classes enable row level security;
alter table public.bpt_class_attendance enable row level security;
alter table public.bpt_class_progress_notes enable row level security;
alter table public.bpt_class_events enable row level security;
