import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

type SqlRow = Record<string, unknown>;

/**
 * Maps bot_requests rows with their appended reply history. Replies are never overwritten and the
 * resolution metadata stays visible after the request is closed.
 */
function mapBotRequests(rows: SqlRow[], replyRows: SqlRow[]) {
  return rows.map((r) => {
    const id = String(r["id"]);
    return {
      id,
      kind: String(r["kind"]),
      body: String(r["body"] ?? ""),
      status: String(r["status"]),
      name: String(r["first_name"] ?? "Unknown"),
      date: String(r["created_at"]),
      chatId: r["chat_id"] ? Number(r["chat_id"]) : null,
      messageId: r["telegram_message_id"] != null ? Number(r["telegram_message_id"]) : null,
      resolvedAt: r["resolved_at"] ? String(r["resolved_at"]) : null,
      resolvedByName: r["resolved_by_name"] ? String(r["resolved_by_name"]) : null,
      replies: replyRows
        .filter((x) => String(x["request_id"]) === id)
        .map((x) => {
          const delivery: "sent" | "pending" | "failed" = x["telegram_sent"] === true ? "sent" : String(x["telegram_error"] ?? "") === "Delivery pending" ? "pending" : "failed";
          return {
            id: String(x["id"]),
            body: String(x["body"] ?? ""),
            sent: x["telegram_sent"] === true,
            delivery,
            createdAt: String(x["created_at"]),
            adminName: x["admin_name"] ? String(x["admin_name"]) : null,
          };
        }),
    };
  });
}

export const getPrivateAdmin = createServerFn({ method: "GET" }).handler(async () => {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  const { accountSql } = await import("./account-db.server");
  await requireAccount(getRequest().headers, true);
  setResponseHeader("Cache-Control", "private, no-store");
  const [apps, requests, reviews, payments, testimonials, testimonialReviews] = await Promise.all([
    accountSql("select a.id,a.full_name,a.subjects,a.years_experience,a.status,a.created_at,a.email,a.phone,a.telegram,a.gender,a.kebele,a.woreda,a.zone,a.region,a.bio,a.references_text,a.documents,exists(select 1 from public.bpt_tutor_accounts t where t.application_id=a.id and t.active=true) as account_linked from public.tutor_applications a order by a.created_at desc,a.id desc limit 50"),
    accountSql("select r.id,r.kind,r.body,r.status,r.created_at,c.first_name,r.chat_id,r.telegram_message_id,r.resolved_at,resolver.name as resolved_by_name from public.bot_requests r left join public.telegram_chats c on c.chat_id=r.chat_id left join public.bpt_user resolver on resolver.id=r.resolved_by order by r.created_at desc,r.id desc limit 50"),
    accountSql("select v.id,v.application_id,v.reviewer_id,v.event_type,v.to_status,v.note,v.created_at from public.tutor_application_reviews v join (select id from public.tutor_applications order by created_at desc,id desc limit 50) a on a.id=v.application_id order by v.created_at desc,v.id desc"),
    accountSql("select p.id,p.reference,p.amount_etb,p.status,p.created_at,p.proof_name,p.proof_size,p.proof_type,p.plan_snapshot,p.destination_snapshot,coalesce(u.name,c.name,'Unknown') as learner_name,owner.name as payer_name,owner.email as payer_email from public.bpt_payment_requests p join public.bpt_user owner on owner.id=p.payer_id left join public.bpt_user u on u.id=p.student_id left join public.bpt_managed_children c on c.id=p.managed_child_id order by (p.status='pending') desc,p.created_at desc limit 50"),
    accountSql("select id,author_name,body_en,body_am,status,created_at from public.bpt_testimonials order by (status='pending') desc,created_at desc,id desc limit 50"),
    accountSql("select v.id,v.testimonial_id,v.reviewer_id,v.status,v.created_at from public.bpt_testimonial_reviews v join (select id from public.bpt_testimonials order by created_at desc,id desc limit 50) t on t.id=v.testimonial_id order by v.created_at desc,v.id desc"),
  ]);
  // Reply history is appended, not overwritten; fetch it for the requests on this page.
  const requestIds = requests.rows.map((r) => String(r["id"]));
  const replyRows = requestIds.length
    ? (await accountSql(
        "select x.id,x.request_id,x.body,x.telegram_sent,x.created_at,u.name as admin_name from public.bpt_bot_request_replies x left join public.bpt_user u on u.id=x.admin_user_id where x.request_id = any($1::uuid[]) order by x.created_at asc,x.id asc",
        [requestIds],
      )).rows
    : [];
  return { applications: apps.rows.map((r) => ({ id: String(r["id"]), name: String(r["full_name"]), subjects: Array.isArray(r["subjects"]) ? r["subjects"].map(String) : [], experience: Number(r["years_experience"] ?? 0), status: String(r["status"]), date: String(r["created_at"]), email: String(r["email"] ?? ""), phone: String(r["phone"] ?? ""), telegram: String(r["telegram"] ?? ""), gender: String(r["gender"] ?? ""), location: [r["kebele"], r["woreda"], r["zone"], r["region"]].filter(Boolean).map(String).join(", "), bio: String(r["bio"] ?? ""), references: String(r["references_text"] ?? ""), accountLinked: Boolean(r["account_linked"]), documents: (Array.isArray(r["documents"]) ? r["documents"] : []).map((x) => { const o = x as Record<string, unknown>; return { kind: String(o["kind"] ?? ""), key: String(o["key"] ?? ""), name: String(o["name"] ?? ""), size: Number(o["size"] ?? 0), type: String(o["type"] ?? "") }; }) })), reviews: reviews.rows.map((r) => ({ id: String(r["id"]), applicationId: String(r["application_id"]), reviewerId: String(r["reviewer_id"]), type: String(r["event_type"]), status: String(r["to_status"] ?? ""), note: String(r["note"] ?? ""), date: String(r["created_at"]) })), requests: mapBotRequests(requests.rows, replyRows), payments: payments.rows.map((r) => ({ id: String(r["id"]), reference: String(r["reference"]), amount: Number(r["amount_etb"]), status: String(r["status"]), createdAt: String(r["created_at"]), proofName: String(r["proof_name"]), proofSize: Number(r["proof_size"]), proofType: String(r["proof_type"]), learner: String(r["learner_name"]), payer: String(r["payer_name"]), payerEmail: String(r["payer_email"]), plan: String((r["plan_snapshot"] as Record<string, unknown>)?.["name"] ?? "Plan"), destination: String((r["destination_snapshot"] as Record<string, unknown>)?.["accountLabel"] ?? "") })), testimonials: testimonials.rows.map((r) => ({ id: String(r["id"]), name: String(r["author_name"]), english: String(r["body_en"] ?? ""), amharic: String(r["body_am"] ?? ""), status: String(r["status"]), createdAt: String(r["created_at"]) })), testimonialReviews: testimonialReviews.rows.map((r) => ({ id: String(r["id"]), testimonialId: String(r["testimonial_id"]), reviewerId: String(r["reviewer_id"]), status: String(r["status"]), date: String(r["created_at"]) })) };
});
export const changePrivateApplication = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid(), status: z.enum(["approved", "rejected"]) }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server"); const { requireAccount } = await import("./accounts.server"); const { accountSql } = await import("./account-db.server");
    const account = await requireAccount(getRequest().headers, true);
    const r = await accountSql("with changed as (update public.tutor_applications set status=$2 where id=$1 returning id,status), logged as (insert into public.tutor_application_reviews (application_id,reviewer_id,event_type,to_status) select id,$3,'status_changed',status from changed returning id) select changed.id from changed join logged on true", [data.id, data.status, account.user.id]); if (!r.rows.length) throw new Error("Application not found. Refresh the page.");

    // Audit log: admin reviewed tutor application.
    try {
      await accountSql(
        "select public.audit_log($1,$2,$3,$4,'tutor_application',$5,null,'status_changed',$6,$7)",
        [account.user.id, account.user.name, account.user.email, "admin",
         String(data.id),
         `Reviewed tutor application: ${data.status}`,
         JSON.stringify({ applicationId: data.id, newStatus: data.status, reviewerId: account.user.id })],
      );
    } catch {
      // Audit log failure must not break the review.
    }

    return { ok: true };
  });
export const linkApprovedTutorAccount = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server"); const { requireAccount } = await import("./accounts.server"); const { accountSql } = await import("./account-db.server");
    const admin = await requireAccount(getRequest().headers, true);
    const result = await accountSql("with candidate as (select a.id as application_id,u.id as user_id from public.tutor_applications a join public.bpt_user u on lower(u.email)=lower(a.email) where a.id=$1 and a.status='approved' and u.\"emailVerified\"=true), linked as (insert into public.bpt_tutor_accounts(user_id,application_id,active,linked_by,linked_at) select user_id,application_id,true,$2,now() from candidate on conflict(application_id) do update set active=true,linked_by=excluded.linked_by,linked_at=now() returning user_id), assigned as (insert into public.bpt_roles(user_id,role) select user_id,'tutor' from linked on conflict(user_id,role) do update set role=excluded.role returning user_id) select linked.user_id from linked join assigned using(user_id)", [data.id, admin.user.id]);
    if (!result.rows.length) throw new Error("To link a tutor, approve the application and require a verified account with the same email address.");

    // Audit log: admin linked tutor account.
    try {
      await accountSql(
        "select public.audit_log($1,$2,$3,$4,'tutor_account',$5,null,'linked',$6,$7)",
        [admin.user.id, admin.user.name, admin.user.email, "admin",
         String(data.id),
         `Linked tutor account to application ${data.id}`,
         JSON.stringify({ applicationId: data.id, tutorUserId: String((result.rows[0] as Record<string, unknown>)?.["user_id"]) })],
      );
    } catch {
      // Audit log failure must not break the link.
    }

    return { ok: true };
  });
export const addPrivateApplicationNote = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid(), note: z.string().trim().min(1).max(2000) }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server"); const { requireAccount } = await import("./accounts.server"); const { accountSql } = await import("./account-db.server");
    const account = await requireAccount(getRequest().headers, true);
    const r = await accountSql("insert into public.tutor_application_reviews (application_id,reviewer_id,event_type,note) select id,$2,'note',$3 from public.tutor_applications where id=$1 returning id", [data.id, account.user.id, data.note]); if (!r.rows.length) throw new Error("Application not found. Refresh the page.");

    // Audit log: admin added application note.
    try {
      await accountSql(
        "select public.audit_log($1,$2,$3,$4,'tutor_application',$5,null,'note',$6,$7)",
        [account.user.id, account.user.name, account.user.email, "admin",
         String(data.id),
         `Added note to tutor application`,
         JSON.stringify({ applicationId: data.id, note: data.note })],
      );
    } catch {
      // Audit log failure must not break the note.
    }

    return { ok: true };
  });
export const resolvePrivateRequest = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server"); const { requireAccount } = await import("./accounts.server"); const { accountSql } = await import("./account-db.server");
    const admin = await requireAccount(getRequest().headers, true);
    const r = await accountSql("update public.bot_requests set status='resolved',resolved_at=now(),resolved_by=$2 where id=$1 and status<>'resolved' returning id", [data.id, admin.user.id]);
    if (!r.rows.length) throw new Error("Request not found or already resolved. Refresh the page.");

    // Audit log: admin resolved Telegram request.
    try {
      await accountSql(
        "select public.audit_log($1,$2,$3,$4,'bot_request',$5,null,'resolved',$6,$7)",
        [admin.user.id, admin.user.name, admin.user.email, "admin",
         String(data.id),
         `Resolved Telegram bot request`,
         JSON.stringify({ requestId: data.id })],
      );
    } catch {
      // Audit log failure must not break the resolution.
    }

    return { ok: true };
  });

/** Admin replies to a Telegram bot request. Replies are appended and threaded when possible. */
export const replyToBotRequest = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid(), body: z.string().trim().min(1).max(4000) }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true; sent: boolean }> => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    const { tg } = await import("./telegram.server");
    setResponseHeader("Cache-Control", "private, no-store");
    const admin = await requireAccount(getRequest().headers, true);

    const request = await accountSql(
      "select r.chat_id,r.kind,r.body,r.status,r.telegram_message_id from public.bot_requests r where id=$1 for update",
      [data.id],
    );
    const row = request.rows[0];
    if (!row) throw new Error("Request not found.");
    if (String(row["status"]) === "resolved") throw new Error("This request has already been resolved.");

    const chatId = row["chat_id"] ? Number(row["chat_id"]) : null;
    if (!chatId || !Number.isSafeInteger(chatId)) throw new Error("This request has no linked Telegram chat.");

    const kindLabel: Record<string, string> = { support: "Support", schedule: "Schedule request", reschedule: "Reschedule request" };
    const label = kindLabel[String(row["kind"])] ?? String(row["kind"]);
    const messageId = row["telegram_message_id"] != null ? Number(row["telegram_message_id"]) : null;
    // Plain text only (no parse_mode), so user text is never interpreted as markup.
    const original = String(row["body"] ?? "").replace(/\s+/g, " ").trim().slice(0, 300);

    const lines = [
      `Raey Tutors reply — ${label}`,
      "",
      data.body,
      "",
      "— Raey Tutors team",
      "",
      "የRaey Tutors መልዕክት፦",
      "",
      data.body,
      "",
      "— የRaey Tutors ቡድን",
    ];
    // Thread the answer under the source message when Telegram gave us its id; otherwise quote a
    // short, length-limited copy of the request so the context is never lost.
    if (messageId == null && original) lines.push("", `> ${label}: ${original}`);

    const payload: Record<string, unknown> = { chat_id: chatId, text: lines.join("\n").slice(0, 3800) };
    if (messageId != null) {
      payload["reply_to_message_id"] = messageId;
      payload["allow_sending_without_reply"] = true;
    }

    // Persist the outbound reply before contacting Telegram. If Telegram is unavailable, the
    // pending/failed reply remains visible. If the follow-up status write fails, the record still
    // exists for an admin to reconcile rather than losing a message that may have been delivered.
    const savedReply = await accountSql(
      "insert into public.bpt_bot_request_replies(request_id,admin_user_id,body,telegram_sent,telegram_error) values($1,$2,$3,false,'Delivery pending') returning id",
      [data.id, admin.user.id, data.body],
    );
    const replyId = savedReply.rows[0]?.["id"];
    if (!replyId) throw new Error("Reply could not be saved, so it was not sent.");
    let sent = false;
    let failure: string | null = null;
    try {
      await tg("sendMessage", payload);
      sent = true;
    } catch (error) {
      failure = (error instanceof Error ? error.message : "Telegram delivery failed").slice(0, 500);
    }
    try {
      await accountSql(
        "update public.bpt_bot_request_replies set telegram_sent=$2,telegram_error=$3 where id=$1",
        [String(replyId), sent, failure],
      );
    } catch {
      throw new Error("Reply was saved, but its Telegram delivery status could not be recorded. Check the Telegram chat before retrying.");
    }

    // Audit log: admin replied to Telegram bot request.
    try {
      await accountSql(
        "select public.audit_log($1,$2,$3,$4,'bot_request',$5,null,'sent',$6,$7)",
        [admin.user.id, admin.user.name, admin.user.email, "admin",
         String(data.id),
         `Replied to Telegram bot request: ${label}${sent ? "" : " (delivery failed)"}`,
         JSON.stringify({ requestId: data.id, chatId, kind: String(row["kind"]), bodyLength: data.body.length, threaded: messageId != null, sent })],
      );
    } catch {
      // Audit log failure must not break the reply.
    }

    if (!sent) throw new Error("Telegram could not deliver the reply. It is saved in the request history so you can review it.");

    return { ok: true, sent };
  });

export const reviewPrivateTestimonial = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid(), status: z.enum(["approved", "rejected"]) }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    const admin = await requireAccount(getRequest().headers, true);
    const result = await accountSql("with changed as (update public.bpt_testimonials set status=$2,reviewer_id=$3,reviewed_at=now(),updated_at=now() where id=$1 and status='pending' returning id,status), logged as (insert into public.bpt_testimonial_reviews(testimonial_id,reviewer_id,status) select id,$3,status from changed returning testimonial_id) select changed.id from changed join logged on logged.testimonial_id=changed.id", [data.id, data.status, admin.user.id]);
    if (!result.rows.length) throw new Error("This testimonial was already reviewed or could not be found.");

    // Audit log: admin reviewed testimonial.
    try {
      await accountSql(
        "select public.audit_log($1,$2,$3,$4,'testimonial',$5,null,'status_changed',$6,$7)",
        [admin.user.id, admin.user.name, admin.user.email, "admin",
         String(data.id),
         `Reviewed testimonial: ${data.status}`,
         JSON.stringify({ testimonialId: data.id, newStatus: data.status, reviewerId: admin.user.id })],
      );
    } catch {
      // Audit log failure must not break the review.
    }

    return { ok: true };
  });

const DIRECTORY_PAGE_SIZE = 25;

/**
 * Admin-only directory of linked Telegram accounts. Returns only fields that were actually
 * collected (Telegram username/first name, linked account name/email). No phone column is
 * verified anywhere, so phone is always null rather than guessed.
 */
export const listTelegramDirectory = createServerFn({ method: "POST" })
  .validator((d) => z.object({
    search: z.string().trim().max(120).optional().default(""),
    page: z.coerce.number().int().min(0).max(1000).optional().default(0),
  }).parse(d ?? {}))
  .handler(async ({ data }): Promise<{
    page: number; pageSize: number; total: number;
    rows: Array<{
      name: string; email: string; emailVerified: boolean;
      telegramUsername: string | null; firstName: string | null; linkedAt: string; phone: string | null;
    }>;
  }> => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    setResponseHeader("Cache-Control", "private, no-store");
    await requireAccount(getRequest().headers, true);

    const term = data.search ? `%${data.search.toLowerCase()}%` : "";
    const result = await accountSql(
      `select l.chat_id,l.telegram_username,l.linked_at,u.name,u.email,u."emailVerified",c.first_name,
              count(*) over() as total
         from public.bpt_telegram_account_links l
         join public.bpt_user u on u.id=l.user_id
         left join public.telegram_chats c on c.chat_id=l.chat_id
        where l.revoked_at is null
          and ($1 = '' or lower(coalesce(u.name,'')) like $1 or lower(coalesce(u.email,'')) like $1
               or lower(coalesce(l.telegram_username,'')) like $1 or lower(coalesce(c.first_name,'')) like $1)
        order by l.linked_at desc,l.chat_id desc
        limit $2 offset $3`,
      [term, DIRECTORY_PAGE_SIZE, data.page * DIRECTORY_PAGE_SIZE],
    );
    const total = result.rows[0] ? Number(result.rows[0]["total"] ?? 0) : 0;
    return {
      page: data.page,
      pageSize: DIRECTORY_PAGE_SIZE,
      total,
      rows: result.rows.map((r) => ({
        name: String(r["name"] ?? ""),
        email: String(r["email"] ?? ""),
        emailVerified: r["emailVerified"] === true,
        telegramUsername: r["telegram_username"] ? String(r["telegram_username"]) : null,
        firstName: r["first_name"] ? String(r["first_name"]) : null,
        linkedAt: String(r["linked_at"]),
        phone: null,
      })),
    };
  });
