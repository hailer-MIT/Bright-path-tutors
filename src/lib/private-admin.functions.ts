import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
export const getPrivateAdmin = createServerFn({ method: "GET" }).handler(async () => {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  const { accountSql } = await import("./account-db.server");
  await requireAccount(getRequest().headers, true);
  setResponseHeader("Cache-Control", "private, no-store");
  const [apps, requests, reviews, payments, testimonials, testimonialReviews] = await Promise.all([
    accountSql("select a.id,a.full_name,a.subjects,a.years_experience,a.status,a.created_at,a.email,a.phone,a.telegram,a.gender,a.kebele,a.woreda,a.zone,a.region,a.bio,a.references_text,a.documents,exists(select 1 from public.bpt_tutor_accounts t where t.application_id=a.id and t.active=true) as account_linked from public.tutor_applications a order by a.created_at desc,a.id desc limit 50"),
    accountSql("select r.id,r.kind,r.body,r.status,r.created_at,c.first_name,r.chat_id from public.bot_requests r left join public.telegram_chats c on c.chat_id=r.chat_id order by r.created_at desc,r.id desc limit 50"),
    accountSql("select v.id,v.application_id,v.reviewer_id,v.event_type,v.to_status,v.note,v.created_at from public.tutor_application_reviews v join (select id from public.tutor_applications order by created_at desc,id desc limit 50) a on a.id=v.application_id order by v.created_at desc,v.id desc"),
    accountSql("select p.id,p.reference,p.amount_etb,p.status,p.created_at,p.proof_name,p.proof_size,p.proof_type,p.plan_snapshot,p.destination_snapshot,coalesce(u.name,c.name,'Unknown') as learner_name,owner.name as payer_name,owner.email as payer_email from public.bpt_payment_requests p join public.bpt_user owner on owner.id=p.payer_id left join public.bpt_user u on u.id=p.student_id left join public.bpt_managed_children c on c.id=p.managed_child_id order by (p.status='pending') desc,p.created_at desc limit 50"),
    accountSql("select id,author_name,body_en,body_am,status,created_at from public.bpt_testimonials order by (status='pending') desc,created_at desc,id desc limit 50"),
    accountSql("select v.id,v.testimonial_id,v.reviewer_id,v.status,v.created_at from public.bpt_testimonial_reviews v join (select id from public.bpt_testimonials order by created_at desc,id desc limit 50) t on t.id=v.testimonial_id order by v.created_at desc,v.id desc"),
  ]);
  return { applications: apps.rows.map((r) => ({ id: String(r["id"]), name: String(r["full_name"]), subjects: Array.isArray(r["subjects"]) ? r["subjects"].map(String) : [], experience: Number(r["years_experience"] ?? 0), status: String(r["status"]), date: String(r["created_at"]), email: String(r["email"] ?? ""), phone: String(r["phone"] ?? ""), telegram: String(r["telegram"] ?? ""), gender: String(r["gender"] ?? ""), location: [r["kebele"], r["woreda"], r["zone"], r["region"]].filter(Boolean).map(String).join(", "), bio: String(r["bio"] ?? ""), references: String(r["references_text"] ?? ""), accountLinked: Boolean(r["account_linked"]), documents: (Array.isArray(r["documents"]) ? r["documents"] : []).map((x) => { const o = x as Record<string, unknown>; return { kind: String(o["kind"] ?? ""), key: String(o["key"] ?? ""), name: String(o["name"] ?? ""), size: Number(o["size"] ?? 0), type: String(o["type"] ?? "") }; }) })), reviews: reviews.rows.map((r) => ({ id: String(r["id"]), applicationId: String(r["application_id"]), reviewerId: String(r["reviewer_id"]), type: String(r["event_type"]), status: String(r["to_status"] ?? ""), note: String(r["note"] ?? ""), date: String(r["created_at"]) })), requests: requests.rows.map((r) => ({ id: String(r["id"]), kind: String(r["kind"]), body: String(r["body"] ?? ""), status: String(r["status"]), name: String(r["first_name"] ?? "Unknown"), date: String(r["created_at"]), chatId: r["chat_id"] ? Number(r["chat_id"]) : null })), payments: payments.rows.map((r) => ({ id: String(r["id"]), reference: String(r["reference"]), amount: Number(r["amount_etb"]), status: String(r["status"]), createdAt: String(r["created_at"]), proofName: String(r["proof_name"]), proofSize: Number(r["proof_size"]), proofType: String(r["proof_type"]), learner: String(r["learner_name"]), payer: String(r["payer_name"]), payerEmail: String(r["payer_email"]), plan: String((r["plan_snapshot"] as Record<string, unknown>)?.["name"] ?? "Plan"), destination: String((r["destination_snapshot"] as Record<string, unknown>)?.["accountLabel"] ?? "") })), testimonials: testimonials.rows.map((r) => ({ id: String(r["id"]), name: String(r["author_name"]), english: String(r["body_en"] ?? ""), amharic: String(r["body_am"] ?? ""), status: String(r["status"]), createdAt: String(r["created_at"]) })), testimonialReviews: testimonialReviews.rows.map((r) => ({ id: String(r["id"]), testimonialId: String(r["testimonial_id"]), reviewerId: String(r["reviewer_id"]), status: String(r["status"]), date: String(r["created_at"]) })) };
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
    const r = await accountSql("update public.bot_requests set status='resolved' where id=$1 returning id", [data.id]); if (!r.rows.length) throw new Error("Request not found. Refresh the page.");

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

/** Admin replies to a Telegram bot request. The reply is sent to the linked chat. */
export const replyToBotRequest = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid(), body: z.string().trim().min(1).max(4000) }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    const { tg } = await import("./telegram.server");
    setResponseHeader("Cache-Control", "private, no-store");
    const admin = await requireAccount(getRequest().headers, true);

    const request = await accountSql(
      "select r.chat_id,r.kind,r.body,r.status from public.bot_requests r where id=$1 for update",
      [data.id],
    );
    const row = request.rows[0];
    if (!row) throw new Error("Request not found.");
    if (String(row["status"]) === "resolved") throw new Error("This request has already been resolved.");

    const chatId = row["chat_id"] ? Number(row["chat_id"]) : null;
    if (!chatId || !Number.isSafeInteger(chatId)) throw new Error("This request has no linked Telegram chat.");

    const kindLabel: Record<string, string> = { support: "Support", schedule: "Schedule request", reschedule: "Reschedule request" };
    const label = kindLabel[String(row["kind"])] ?? String(row["kind"]);
    const amharic = true; // default to bilingual reply

    const replyText = [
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
    ].join("\n");

    await tg("sendMessage", { chat_id: chatId, text: replyText.slice(0, 3800) });

    await accountSql(
      "update public.bot_requests set status='resolved' where id=$1 returning id",
      [data.id],
    );

    // Audit log: admin replied to Telegram bot request.
    try {
      await accountSql(
        "select public.audit_log($1,$2,$3,$4,'bot_request',$5,null,'sent',$6,$7)",
        [admin.user.id, admin.user.name, admin.user.email, "admin",
         String(data.id),
         `Replied to Telegram bot request: ${label}`,
         JSON.stringify({ requestId: data.id, chatId, kind: String(row["kind"]), bodyLength: data.body.length })],
      );
    } catch {
      // Audit log failure must not break the reply.
    }

    return { ok: true };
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
