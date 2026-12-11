import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const bookingSchema = z.object({
  tutorSlug: z.string().trim().max(80).optional().default(""),
  tutorName: z.string().trim().max(120).optional().default(""),
  requesterName: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().max(254).regex(EMAIL_RE, "Enter a valid email address."),
  phone: z.string().trim().max(40).optional().default(""),
  studentName: z.string().trim().max(120).optional().default(""),
  ageBand: z.enum(["under_8", "age_8_12", "age_13_17", "adult"]).optional(),
  subject: z.string().trim().min(1).max(80),
  level: z.string().trim().max(80).optional().default(""),
  days: z.array(z.enum(DAYS)).max(7).optional().default([]),
  timeBand: z.enum(["morning", "afternoon", "evening", "weekend", "flexible"]).optional().default("flexible"),
  timezone: z.string().trim().min(3).max(64).optional().default("Africa/Addis_Ababa"),
  notes: z.string().trim().max(2000).optional().default(""),
  locale: z.enum(["en", "am"]).optional().default("en"),
  source: z.enum(["site", "bot"]).optional().default("site"),
  company: z.string().max(0).optional().default(""),
});

type BookingStatus = "new" | "contacted" | "scheduled" | "declined" | "converted";

/** Exported so the public form contract can be tested without a database. */
export const lessonRequestSchema = bookingSchema;

function reference(): string {
  return `LR-${crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

const AGE_LABEL: Record<string, string> = { under_8: "under 8", age_8_12: "8–12", age_13_17: "13–17", adult: "adult" };

export const createLessonRequest = createServerFn({ method: "POST" })
  .validator((d) => bookingSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; reference: string; duplicate: boolean }> => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { accountSql } = await import("./account-db.server");
    const { clientIp, hashIp, recentSubmissions, THROTTLE_LIMIT, THROTTLE_MESSAGE } = await import("./request-guard.server");
    setResponseHeader("Cache-Control", "private, no-store");

    const ip = clientIp(getRequest().headers);
    const ipHash = ip ? await hashIp(ip) : null;
    if (ipHash && (await recentSubmissions("bpt_lesson_requests", ipHash)) >= THROTTLE_LIMIT) throw new Error(THROTTLE_MESSAGE);

    // Double-clicks and refreshes must not create twin leads for the same family.
    const existing = await accountSql(
      `select reference from public.bpt_lesson_requests
        where lower(email)=lower($1) and coalesce(tutor_slug,'')=$2 and lower(subject)=lower($3)
          and created_at > now() - interval '15 minutes'
        order by created_at desc limit 1`,
      [data.email, data.tutorSlug, data.subject],
    );
    const duplicate = existing.rows[0];
    if (duplicate) return { ok: true, reference: String(duplicate["reference"]), duplicate: true };

    const ref = reference();
    const saved = await accountSql(
      `with r as (
         insert into public.bpt_lesson_requests(reference,tutor_slug,tutor_name,requester_name,email,phone,student_name,
           student_age_band,subject,level,preferred_days,preferred_time_band,timezone,notes,locale,source,ip_hash)
         values($1,nullif($2,''),nullif($3,''),$4,$5,nullif($6,''),nullif($7,''),$8,$9,nullif($10,''),$11::text[],$12,$13,nullif($14,''),$15,$16,$17)
         returning id, reference
       ), e as (
         insert into public.bpt_lesson_request_events(request_id,actor_kind,to_status,note)
         select r.id,'visitor','new','Request submitted from the website.' from r
         returning request_id
       )
       select r.id, r.reference from r`,
      [ref, data.tutorSlug, data.tutorName, data.requesterName, data.email, data.phone, data.studentName,
        data.ageBand ?? null, data.subject, data.level, data.days, data.timeBand, data.timezone, data.notes,
        data.locale, data.source, ipHash],
    );
    const row = saved.rows[0];
    if (!row) throw new Error("Your request could not be saved. Please try again, or message us on Telegram.");

    // Audit log: visitor submitted a lesson request.
    try {
      const { accountSql } = await import("./account-db.server");
      await accountSql(
        "select public.audit_log(null,$1,$2,null,'lesson_request',$3,$4,'created',$5,$6)",
        [data.requesterName, data.email, String(row["id"]), String(row["reference"]),
         `New lesson request for ${data.subject}${data.level ? ` (${data.level})` : ""}`,
         JSON.stringify({ tutorName: data.tutorName, days: data.days, timeBand: data.timeBand, source: data.source, ipHash })],
      );
    } catch {
      // Audit log failure must not break the request submission.
    }

    const requestId = String(row["id"]);
    const savedReference = String(row["reference"]);
    const payload = {
      reference: savedReference,
      tutorName: data.tutorName,
      subject: data.subject,
      level: data.level,
      days: data.days.join(", "),
      timeBand: data.timeBand,
      timezone: data.timezone,
      requesterName: data.requesterName,
      studentName: data.studentName,
      ageBand: data.ageBand ? AGE_LABEL[data.ageBand] ?? data.ageBand : "",
      email: data.email,
      phone: data.phone,
      notes: data.notes,
      locale: data.locale,
    };

    // Alerts queue after the row is stored: a mail outage must not lose the lead.
    try {
      const { adminEmailRecipients, adminTelegramChats, queueNotification } = await import("./notify.server");
      await Promise.all([
        ...(await adminEmailRecipients()).map((recipient) => queueNotification({ channel: "email", recipient, template: "booking_request_admin", payload, dedupeKey: `booking:${requestId}:admin-email:${recipient}` })),
        ...adminTelegramChats().map((recipient) => queueNotification({ channel: "telegram", recipient, template: "booking_request_admin", payload, dedupeKey: `booking:${requestId}:admin-telegram:${recipient}` })),
        queueNotification({ channel: "email", recipient: data.email, template: "booking_received_visitor", payload, dedupeKey: `booking:${requestId}:confirm` }),
      ]);
    } catch (error) {
      console.error("Lesson request saved but notifications could not be queued.", error instanceof Error ? error.message : error);
    }

    return { ok: true, reference: savedReference, duplicate: false };
  });

async function requireAdmin() {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  setResponseHeader("Cache-Control", "private, no-store");
  return requireAccount(getRequest().headers, true);
}

export const listLessonRequests = createServerFn({ method: "GET" })
  .handler(async (): Promise<Array<{
    id: string; reference: string; tutorName: string; tutorSlug: string; requesterName: string; email: string;
    phone: string; studentName: string; ageBand: string; subject: string; level: string; days: string[];
    timeBand: string; timezone: string; notes: string; locale: string; status: BookingStatus;
    statusNote: string; createdAt: string; handledAt: string | null;
  }>> => {
    await requireAdmin();
    const { accountSql } = await import("./account-db.server");
    const result = await accountSql(
      `select id,reference,tutor_name,tutor_slug,requester_name,email,phone,student_name,student_age_band,subject,level,
              preferred_days,preferred_time_band,timezone,notes,locale,status,status_note,created_at,handled_at
         from public.bpt_lesson_requests
        order by case status when 'new' then 0 when 'contacted' then 1 when 'scheduled' then 2 when 'converted' then 3 else 4 end,
                 created_at desc
        limit 200`,
    );
    return result.rows.map((r) => ({
      id: String(r["id"]), reference: String(r["reference"]), tutorName: String(r["tutor_name"] ?? ""), tutorSlug: String(r["tutor_slug"] ?? ""),
      requesterName: String(r["requester_name"]), email: String(r["email"]), phone: String(r["phone"] ?? ""),
      studentName: String(r["student_name"] ?? ""), ageBand: String(r["student_age_band"] ?? ""), subject: String(r["subject"]),
      level: String(r["level"] ?? ""), days: (r["preferred_days"] as string[] | null) ?? [], timeBand: String(r["preferred_time_band"] ?? ""),
      timezone: String(r["timezone"]), notes: String(r["notes"] ?? ""), locale: String(r["locale"]), status: String(r["status"]) as BookingStatus,
      statusNote: String(r["status_note"] ?? ""), createdAt: String(r["created_at"]), handledAt: r["handled_at"] ? String(r["handled_at"]) : null,
    }));
  });

export const updateLessonRequest = createServerFn({ method: "POST" })
  .validator((d) => z.object({
    id: z.string().uuid(),
    status: z.enum(["new", "contacted", "scheduled", "declined", "converted"]),
    note: z.string().trim().max(2000).optional().default(""),
  }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const admin = await requireAdmin();
    const { accountSql } = await import("./account-db.server");
    const result = await accountSql(
      `with prev as (
         select id, status from public.bpt_lesson_requests where id=$1 for update
       ), r as (
         update public.bpt_lesson_requests
            set status=$2,
                status_note=nullif($3,''),
                handled_by=$4,
                handled_at=now(),
                converted_at=case when $2='converted' then coalesce(converted_at, now()) else null end
          where id=(select id from prev)
          returning id
       ), e as (
         insert into public.bpt_lesson_request_events(request_id,actor_kind,actor_id,from_status,to_status,note)
         select r.id,'admin',$4,prev.status,$2,nullif($3,'') from r, prev
         returning request_id
       )
       select id from r`,
      [data.id, data.status, data.note, admin.user.id],
    );
    if (!result.rows.length) throw new Error("This request was not found.");

    // Audit log: admin changed lesson request status.
    try {
      const { accountSql } = await import("./account-db.server");
      await accountSql(
        "select public.audit_log($1,$2,$3,$4,'lesson_request',$5,null,'status_changed',$6,$7)",
        [admin.user.id, admin.user.name, admin.user.email, "admin",
         String(data.id),
         `Changed lesson request status to ${data.status}`,
         JSON.stringify({ newStatus: data.status, note: data.note })],
      );
    } catch {
      // Audit log failure must not break the status change.
    }

    return { ok: true };
  });
