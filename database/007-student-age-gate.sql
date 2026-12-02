-- Raey Tutors: self-declared age gate for independent student accounts.
-- Paste into Neon -> SQL Editor -> Run. Safe to run again.
alter table public.bpt_user add column if not exists "accountType" text not null default 'parent';
alter table public.bpt_user add column if not exists "dateOfBirth" text;
alter table public.bpt_user drop constraint if exists bpt_user_account_type_check;
alter table public.bpt_user add constraint bpt_user_account_type_check check ("accountType" in ('parent', 'student'));
alter table public.bpt_user drop constraint if exists bpt_user_date_of_birth_format_check;
alter table public.bpt_user add constraint bpt_user_date_of_birth_format_check check ("dateOfBirth" is null or "dateOfBirth" ~ '^\d{4}-\d{2}-\d{2}$');

create or replace function public.bpt_initialize_profile() returns trigger language plpgsql set search_path=public as $$
declare declared_birth_date date;
begin
 if new."accountType" not in ('parent','student') then raise exception 'Unsupported account type.'; end if;
 if new."dateOfBirth" is null or new."dateOfBirth" !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'A valid date of birth is required.'; end if;
 begin declared_birth_date := new."dateOfBirth"::date; exception when others then raise exception 'A valid date of birth is required.'; end;
 if declared_birth_date > ((now() at time zone 'Africa/Addis_Ababa')::date - interval '13 years')::date then raise exception 'Independent accounts require age 13 or older.'; end if;
 insert into public.bpt_profiles(user_id,display_name) values(new.id,new.name);
 insert into public.bpt_roles(user_id,role) values(new.id,new."accountType");
 return new;
end; $$;

create or replace function public.bpt_guard_signup_identity() returns trigger language plpgsql set search_path=public as $$
begin
 if new."accountType" is distinct from old."accountType" or new."dateOfBirth" is distinct from old."dateOfBirth" then
   raise exception 'Account type and declared date of birth cannot be changed after registration.';
 end if;
 return new;
end; $$;
drop trigger if exists bpt_signup_identity_immutable on public.bpt_user;
create trigger bpt_signup_identity_immutable before update of "accountType", "dateOfBirth" on public.bpt_user for each row execute function public.bpt_guard_signup_identity();
