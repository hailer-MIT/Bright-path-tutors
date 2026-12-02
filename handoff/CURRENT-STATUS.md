# Current implementation and verification status

Status labels: **code exists**, **owner-confirmed live**, **unverified**, **planned**. A checked legacy roadmap item may mean implementation complete, not live acceptance complete.

| Area | Current state | Evidence / limitation |
| --- | --- | --- |
| Public site | Code exists | Home, tutors, process, pricing, about, contact, apply |
| Role demos | Code exists | `/demo` and admin/teacher/parent/student/Telegram children use samples only |
| Better Auth | Owner-confirmed live | Owner reported account creation, sign-in and reset-email delivery |
| Administrator access | Owner-confirmed live | `hailomrct@gmail.com` opens `/admin` and sees account admin action |
| Production domain | Owner-confirmed live | Root domain and health worked; historical auth health checked successfully |
| Account schema | Owner-confirmed present | Owner reported all nine bpt_* tables; no fresh schema audit in this export |
| Email sender | Owner-confirmed live | AgentCourier purchased domain verified and reset delivery reported working |
| Telegram webhook | Owner-confirmed live | `/start` working on Worker after manual secret alignment; current root-domain migration unverified |
| Rebrand/profile/language | Code exists | Prior desktop/mobile checks; English remains on several pages |
| R2 bucket | Owner-confirmed created | Bucket named as above; binding added in repository |
| Tutor application details | Code exists | Expanded multipart application; requires Neon 005 + deployed R2 |
| Private file downloads | Code exists | Verified admin-only route, restricted application-key pattern |
| Application approve/reject | Code exists | New private-admin handlers; a fresh signed-in production flow not verified |
| Mark handled | Code exists, reported problem unresolved | Handler changes status to resolved; errors now visible; exact live error still needed |
| Plan cards/editor | Code exists | Pricing reads stored plans or defaults; admin saves plans; production save/readback not verified |
| Full Amharic | Partial | Header/footer and public home/pricing/process/about/contact translated; remaining screens pending |
| Tutor publication | Planned | Approval does not create a public tutor profile or tutor role |
| Student age gate | Planned | Generic signup has no student-specific age gate yet |
| Under-13 managed children | Planned | Existing email invitations only link accounts; no managed-child model |
| Real role dashboards | Planned | `/demo` is still the sample tour, not real enrollment/teaching views |
| Manual payments | Planned | Bot has sample payment claim; no screenshot verification/subscription entitlement flow |
| Calendars/classes/attendance/progress | Planned | Visible samples are not live operational records |
| Telegram role linking/notifications | Planned | No verified website↔chat linking or private role-specific menus |
| Audit history | Planned | Incoming Telegram updates/requests stored; no comprehensive action/outgoing-message log |
| Testimonials | Samples only in current UI | Old fallback migration exists; portable submit/moderation feature not ported |

## Tutor application: exact implementation
Fields: name, gender (female/male choices currently), email, phone, optional Telegram username; kebele, woreda, zone/subcity, region/city; subjects, years of experience, optional bio and references. Three steps: identity/location, teaching, documents/references.

CV and degree/diploma certificate are required. Experience letter and conduct certificate/award are optional. Allowed declared MIME types: PDF, JPEG, PNG. Limit: 5 × 1024 × 1024 bytes per file. Objects stored as `applications/<random UUID>/<kind>.<extension>`, with metadata in tutor_applications.documents. Admin view currently exposes selected details and links, not full bio/references/Telegram/document metadata. Expand full review deliberately if needed.

When no bot/application database is configured, submission returns `{ok:true,demo:true}` without saving; the page currently still displays success. This must not be mistaken for live registration. With a database but no R2 binding it errors. Uploaded files are written before the database row; failed insert or partially failed uploads can leave orphan objects. No byte-signature validation, malware scanning, uploader rate limiting, total-request cap, lifecycle cleanup or durable moderation/audit record is implemented. Do not describe current uploads as complete safeguarding.

## Plans: exact implementation
Three fixed IDs: basic, standard, pro. Names, integer price_etb, period, summary, feature lines, permission lines and featured flag can be edited on `/admin`. Missing table, empty table or query failure falls back to code defaults. Broad fallback can hide configuration failures; plan save errors surface to the admin.

Defaults are **AI-created placeholders**, not owner-approved pricing or enforced entitlements:
- Basic: 2,400 ETB/month, 4 × 60-minute sessions, 1 subject, reminders and monthly note; one 24h-notice reschedule/month.
- Standard: 4,400 ETB/month, 8 × 60-minute sessions, up to 2 subjects, weekly report and parent attendance sharing; preferred tutor, two 24h reschedules/month, priority support.
- Pro: 7,800 ETB/month, 12 × 60-minute sessions, up to 3 subjects, mock exams, weekly report and monthly parent call; dedicated tutor, tutor change, unlimited 24h rescheduling, fastest support.

Benefit/permission strings are display configuration only. There is no entitlement enforcement, accepted agreement, plan history, active subscription, receipt or payment activation yet.

## Open reported issues
1. Admin Mark handled: get the new deployment's exact visible error, reproduce with a verified admin and an actual bot_request, then confirm resolved status reads back. No confirmed root cause yet.
2. Missing emails for `hailomasegede@gmail.com`: other recipient delivery works; verify account existence/verification, spam, suppression and provider log for that recipient. Actual confirmed admin email is different. Do not claim a recipient-specific delivery issue is solved.
3. Reported demo video: none was found on `/apply`; exact location is unknown. Do not remove unrelated content speculatively.
4. Telegram handle remains old; owner must configure a suitable handle through BotFather before code links change. Do not assume creating a new bot is mandatory; check supported rename options and account ownership first.
5. Public support mailbox is displayed but not operationally confirmed.
