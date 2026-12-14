-- Versioned policy acceptance for parent/student payment enrolment.
-- Inactive drafts contain placeholders; payments stay disabled until reviewed versions are published.
alter table public.bpt_policy_documents drop constraint if exists bpt_policy_documents_doc_key_check;
alter table public.bpt_policy_documents add constraint bpt_policy_documents_doc_key_check check (doc_key in ('agreement', 'privacy_policy', 'refund_policy'));
alter table public.bpt_payment_requests add column if not exists accepted_policy_snapshots jsonb not null default '[]'::jsonb;

with required(doc_key, locale) as (values
  ('agreement','en'),('agreement','am'),('privacy_policy','en'),('privacy_policy','am'),('refund_policy','en'),('refund_policy','am')
), next_versions as (
  select r.doc_key, r.locale, coalesce(max(d.version),0)+1 as version
  from required r left join public.bpt_policy_documents d using (doc_key, locale)
  group by r.doc_key, r.locale
)
insert into public.bpt_policy_documents(doc_key,locale,version,title,body_md,is_active,updated_by)
select doc_key,locale,version,
  case doc_key when 'agreement' then case locale when 'en' then 'Draft Terms of Service' else 'የአገልግሎት ውሎች — ረቂቅ' end
    when 'privacy_policy' then case locale when 'en' then 'Draft Privacy Notice' else 'የግላዊነት ማስታወቂያ — ረቂቅ' end
    else case locale when 'en' then 'Draft Payment and Refund Policy' else 'የክፍያ እና ተመላሽ ፖሊሲ — ረቂቅ' end end,
  case when locale='am' then $am$# ረቂቅ ፖሊሲ
<!-- [DRAFT-SEED-027] -->

[ይህን ሰነድ በአማርኛ በባለሙያ ይተርጉሙ እና ይገምግሙ። እስኪጸድቅ ድረስ አያትሙት።]$am$
  when doc_key='agreement' then $en$# Draft Terms of Service
<!-- [DRAFT-SEED-027] -->

This draft describes tutoring services between Raey Tutors and the parent or adult student who books them. It is not final and requires review before publication.

## Service and scheduling
The selected plan, subjects, session length, schedule and tutor will be confirmed through the service. Scheduling is currently managed by Raey Tutors administrators. A booking is confirmed only after the service confirms it.

## Family and tutor responsibilities
Parents or guardians are responsible for a child’s account use and appropriate supervision. Tutors must deliver the agreed instruction and follow platform safety and conduct requirements. Report safety concerns to [SUPPORT CONTACT].

## Cancellations and disputes
Complete the notice period, missed-session treatment, rescheduling rules and dispute process here: [CANCELLATION AND DISPUTE TERMS].

## Fees and effective date
Prices, plan duration, included sessions, any other charges and effective date must match the published plan and be approved: [APPROVED COMMERCIAL TERMS].$en$
  when doc_key='privacy_policy' then $en$# Draft Privacy Notice
<!-- [DRAFT-SEED-027] -->

This draft explains proposed handling of personal information. Hosting locations, providers, retention periods and contact details must be verified before publication.

## Information used
The service may process account/contact details, student age and grade, tutor applications, lesson schedules, attendance and progress notes, support messages, Telegram link details and payment proof. Do not upload information that is not needed for tutoring or support.

## Children
A parent or authorized guardian manages information for a child under 13. Access to a child’s class details, progress notes and private files must be limited to authorized family members and assigned tutors.

## Use, sharing and storage
Information is used for tutoring, support, safety review, scheduling and payment review. Complete verified provider, hosting and sharing details here: [PROVIDERS, LOCATIONS AND SHARING DETAILS].

## Retention and rights
Finalize retention periods, access/correction/deletion request process and privacy contact here: [RETENTION, REQUEST PROCESS AND PRIVACY CONTACT]. Review against applicable law before publication.$en$
  else $en$# Draft Payment and Refund Policy
<!-- [DRAFT-SEED-027] -->

This draft applies to manual payment requests for tutoring plans. It must be completed and approved before payments are enabled.

## Payment submission
Submitted proof is pending review and is not confirmation of payment. A plan starts only after an administrator approves the payment and the service confirms activation.

## Refunds and cancellations
Finalize eligibility, cancellation deadlines, treatment of used sessions, missed sessions, calculation, destination and processing time here: [APPROVED REFUND AND CANCELLATION TERMS].

## Questions and errors
Add the approved payment support contact and process for mistaken transfers: [PAYMENT SUPPORT CONTACT AND PROCESS]. Published plan price, duration and included session count control. Do not publish while bracketed items remain.$en$ end,
  false, null
from next_versions
where not exists (select 1 from public.bpt_policy_documents existing where existing.doc_key=next_versions.doc_key and existing.locale=next_versions.locale and existing.body_md like '%[DRAFT-SEED-027]%')
on conflict (doc_key,locale,version) do nothing;
