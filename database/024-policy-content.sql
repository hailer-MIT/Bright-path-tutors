-- Raey Tutors: editable policy documents (agreement + refund policy).
-- One row per (key, locale, version). Only one active version per key+locale.
-- Commercial terms stay as clearly marked placeholders ([AMOUNT], [X%]) until finalised.
create table if not exists public.bpt_policy_documents (
  id uuid primary key default gen_random_uuid(),
  doc_key text not null check (doc_key in ('agreement', 'refund_policy')),
  locale text not null check (locale in ('en', 'am')),
  version integer not null default 1 check (version >= 1),
  title text not null check (length(title) between 1 and 200),
  body_md text not null check (length(body_md) between 1 and 20000),
  is_active boolean not null default false,
  updated_by uuid references public.bpt_user(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique(doc_key, locale, version)
);

create index if not exists bpt_policy_documents_active on public.bpt_policy_documents(doc_key, locale, is_active)
  where is_active = true;
create index if not exists bpt_policy_documents_key_locale on public.bpt_policy_documents(doc_key, locale, version desc);

alter table public.bpt_policy_documents enable row level security;
revoke all on public.bpt_policy_documents from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    execute 'grant all on public.bpt_policy_documents to service_role';
  end if;
end $$;

-- Seed: English agreement (v1, active). Placeholders await your commercial terms.
insert into public.bpt_policy_documents(doc_key, locale, version, title, body_md, is_active, updated_by) values
  ('agreement', 'en', 1,
   'Raey Tutors Service Agreement',
   '# Raey Tutors Service Agreement

This agreement covers tutoring services provided by Raey Tutors (the "Service") to parents and students (the "Family").

## 1. Scope of tutoring
Tutors provide instruction in the subjects and grade bands listed on their public profile. Session length, frequency and schedule are agreed between the Family and the tutor through the Raey Tutors platform.

## 2. Scheduling and cancellation
Sessions are scheduled through the platform. The Family may cancel or reschedule a session with at least [X%] notice (minimum [AMOUNT] hours). The tutor may cancel with equivalent notice; cancelled sessions are rescheduled or refunded.

## 3. Payment terms and proof
Fees are [AMOUNT] ETB per session (or per plan as shown on the pricing page). Payment is made through the platform. Payment proof (photo or receipt) may be requested before a session is confirmed.

## 4. No-show policy
If the Family does not attend a scheduled session without notice, the session is charged in full. Repeated no-shows may result in suspension of the Family account.

## 5. Refund tiers
- Unused full sessions: refundable within [X%] days of purchase.
- Partially used plans: refundable for unused sessions at [X%] of the per-session rate.
- No-shows: non-refundable.
- Refunds are processed within [X%] business days.

## 6. Child safety
All tutors undergo identity, degree, experience, reference and background checks before their profile is published. Background checks expire after 12 months and must be re-verified for the tutor to remain published.

## 7. Data handling
Personal data is stored on servers in Ethiopia (Neon / Cloudflare) and is never sold. Families may request a copy or deletion of their data at support@raeytutors.com.

## 8. Disputes
Disputes are first raised with the tutor, then with Raey Tutors admin at support@raeytutors.com. Unresolved disputes may be referred to the appropriate consumer protection authority.

This agreement is version [X%]. It takes effect when you book your first session.

---
የአማርኛ ምርመራ ዝርዝር ለመገናኛ እንዲሁም የልዩ ሁኔታዎች አለ።',
   false, null),

  ('refund_policy', 'en', 1,
   'Raey Tutors Refund Policy',
   '# Raey Tutors Refund Policy

## Eligible refunds
- Unused full sessions paid but not taken: refundable.
- Sessions cancelled by the tutor: refundable or rescheduled at the Family option.
- Sessions cancelled by the Family with [X%] notice: refundable or rescheduled.

## Non-refundable
- No-shows (Family did not attend without notice).
- Sessions partially consumed beyond the refund window.

## How to request
Email support@raeytutors.com with your payment reference (RT-XXXXXXXX) and the reason. Refunds are processed within [X%] business days to the original payment method.

## Placeholders
Amounts, percentages and day counts ([AMOUNT], [X%]) are draft values and will be replaced before launch.

---
የመለዋዋት ፕዲሲ ለመገናኛ እንዲሁም የልዩ ሁኔታዎች አለ።',
   false, null),

  ('agreement', 'am', 1,
   'የRaey Tutors አገልግሎቶች ሥርዓት',
   '# የRaey Tutors አገልግሎቶች ሥርዓት

ይህ ሥርዓት የRaey Tutors (ማኅበረሰብ) በተጠቃሚ የትምህርት አገልግሎቶችን የቤተ ሰብ (Family) አጠቃላይ ነው።

## 1. የትምህርት መረጃ
የጥቅሶች የትምህርትና የጋዜጣዎች የትምህርትዎች በጥቅሶች ፕሮፋይል በላይ ይጎዳናሉ። የአገልግሎት ወርቅ, የሁኔታ እና የጊዜ ሰሌዳ በወደፊት የቤተ ሰብ እና የጥቅሶች ጋብዝዎ በRaey Tutors ላይ ይዘናንሳሉ።

## 2. የቀናት እና የማድረግ መቆጣጠሪያ
የቀናቶች በRaey Tutors ላይ ይዘናንሳሉ። ቤተ ሰብ በ[AMOUNT] ደቂቃ ወይም ያለፈጻሪ ልጅ አደጋ አለ፡ የጥቅሶች ደቂቃ ይለዋል።

## 3. የክፍያ መተግበሪያ እና የመለዋዋት ሁኔታ
የአገልግሎት ክፍያ [AMOUNT] ETB ነው (ወይም የዋጋ ገጽ በተቀየረ እንደሆኑ)። ክፍያ በRaey Tutors ላይ ይከፈራል።

## 4. የልዩ ሁኔቱ (No-show)
ቤተ ሰብ በትምህርት ተመረመረ አላገኘም፣ ትምህርቱ ያስቀምጣል። የልዩ ሁኔቶች ቤተ ሰብ መለዋዋት ይቆይታል።

## 5. የመለዋዋት ክፍያዎች
- የተጠበቀ ሙሉ አገልግሎቶች: በ[X%] ቀናት ውስጥ ይመለዋዋትላል።
- የሁሉትን አገልግሎት የተጠበቀ ክፍያ: [X%] በምንም ይመለዋዋትላል።
- የልዩ ሁኔቱ: ይመለዋዋትላል።

## 6. የወደፊት አደጋ
የRaey Tutors ማኅበረሰብ በጥቅሶች ፕሮፋይል በላይ ይገኛሉ በማድረግ የተለወጠ የጥቅሶች የትምህርትዎች ይጠቀሙላል።

## 7. የውሂብ ስራ
የፕርሶናል ውሂብ በወደፊት ሳርቆ (Neon / Cloudflare) እና ለአንድነት አይደለም። ቤተ ሰቦች የውሂብ መረጃ ይፈልጋሉ ወይም አጋልጋለት ይችላሉ በsupport@raeytutors.com።

## 8. የትምህርት ተቀኝዎች
ተቀኝዎች በጥቅሶች ጋብዝው ውስጥ ይዘናንሳሉ። በRaey Tutors ማኅበረሰብ (admin) ውስጥ የተቀኝውን በsupport@raeytutors.com ይዘናንሳሉ።',
   false, null),

  ('refund_policy', 'am', 1,
   'የRaey Tutors መለዋዋት ፕዲሲ',
   '# የRaey Tutors መለዋዋት ፕዲሲ

## የመለዋዋት ይችሉት
- ተከፈተ ሙሉ አገልግሎቶች ተቆጣጠሩ ናቸው እና አልተጠበቁም: ይመለዋዋትላሉ።
- በጥቅሶች ውስጥ የተጠበቀ አገልግሎቶች: ይመለዋዋትላሉ ወይም ይዘረዋሉ።
- በ[X%] የሚያስታወስ የቤተ ሰብ በትምህርት ተጠበቀና: ይመለዋዋትላሉ ወይም ይዘረዋሉ።

## ይመለዋዋትላል ክፍያዎች
- የልዩ ሁኔቱ (No-show).
- የሁለት ሁኔቱ የተጠበቀና: ይመለዋዋትላል።

## እንዴት ይጠቅሳል?
support@raeytutors.com አድራሻ ይዘው ከመለዋዋት ረፍራኝ (RT-XXXXXXXX) እና የሚፈልጉትን ዝርዝር ለማግኘት።

## የቅርጥት መረጃ
ዋጋ, ስልጣናዎች እና ቀናቶች ([AMOUNT], [X%]) የተፈጥሯቸው መሪ መረጃ ናቸው እና በጦርነት በላይ ይለዋዋትላሉ።',
   false, null);

-- Also run database/023-telegram-payment-proofs.sql and all earlier migrations before this one.
