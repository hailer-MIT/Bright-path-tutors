-- Tutor applicants can create a verified account without gaining Tutor access.
-- Their account receives no platform role until an administrator approves and
-- links the matching application through linkApprovedTutorAccount.
-- Additive and rerunnable; no existing roles or account records are changed.

alter table public.bpt_user drop constraint if exists bpt_user_account_type_check;
alter table public.bpt_user add constraint bpt_user_account_type_check
  check ("accountType" in ('parent', 'student', 'tutor_applicant'));

create or replace function public.bpt_initialize_profile()
returns trigger language plpgsql set search_path=public as $$
declare declared_birth_date date;
begin
  if new."accountType" not in ('parent', 'student', 'tutor_applicant') then
    raise exception 'Unsupported account type.';
  end if;
  if new."dateOfBirth" is null or new."dateOfBirth" !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'A valid date of birth is required.';
  end if;
  begin
    declared_birth_date := new."dateOfBirth"::date;
  exception when others then
    raise exception 'A valid date of birth is required.';
  end;
  if declared_birth_date > ((now() at time zone 'Africa/Addis_Ababa')::date - interval '13 years')::date then
    raise exception 'Independent accounts require age 13 or older.';
  end if;
  insert into public.bpt_profiles(user_id, display_name) values(new.id, new.name);
  if new."accountType" in ('parent', 'student') then
    insert into public.bpt_roles(user_id, role) values(new.id, new."accountType");
  end if;
  return new;
end;
$$;
