import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Same permissive-but-strict shape used elsewhere; avoids trusting browser input.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const submitSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().max(254).regex(EMAIL_RE, "Enter a valid email address."),
  phone: z.string().trim().max(40).optional().default(""),
  telegram: z.string().trim().max(64).optional().default(""),
  subject: z.string().trim().min(1).max(200),
  message: z.string().trim().min(1).max(4000),
  locale: z.enum(["en", "am"]).optional().default("en"),
  source: z.enum(["contact", "tutor", "booking", "bot"]).optional().default("contact"),
  // Honeypot: real visitors never fill this hidden field.
  company: z.string().max(0).optional().default(""),
});

const idSchema = z.object({ id: z.string().uuid() });

/** Bots get a generic refusal; humans never see a fake success. */
function reference(): string {
  return `RT-${crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

export const submitSupportMessage = createServerFn({ method: "POST" })
  .validator((d) => submitSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; reference: string }> => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { accountSql } = await import("./account-db.server");
    const { clientIp, hashIp, recentSubmissions, THROTTLE_LIMIT, THROTTLE_MESSAGE } = await import("./request-guard.server");
    setResponseHeader("Cache-Control", "private, no-store");

    const ip = clientIp(getRequest().headers);
    const ipHash = ip ? await hashIp(ip) : null;

    if (ipHash && (await recentSubmissions("bpt_support_tickets", ipHash)) >= THROTTLE_LIMIT) throw new Error(THROTTLE_MESSAGE);

    const ref = reference();
    // One statement: the ticket and its first message cannot diverge.
    const inserted = await accountSql(
      `with t as (
         insert into public.bpt_support_tickets(reference,name,email,phone,telegram_username,subject,source,locale,ip_hash)
         values($1,$2,$3,nullif($4,''),nullif($5,''),$6,$7,$8,$9)
         returning id, reference
       ), m as (
         insert into public.bpt_support_messages(ticket_id,direction,author_kind,body,locale)
         select t.id,'in','visitor',$10,$8 from t
         returning ticket_id
       )
       select t.id, t.reference from t`,
      [ref, data.name, data.email, data.phone, data.telegram, data.subject, data.source, data.locale, ipHash, data.message],
    );
    const ticket = inserted.rows[0];
    if (!ticket) throw new Error("Your message could not be saved. Please try again.");

    // Audit log: visitor submitted a support ticket.
    try {
      const { accountSql } = await import("./account-db.server");
      await accountSql(
        "select public.audit_log(null,$1,$2,null,'support_ticket',$3,$4,'created',$5,$6)",
        [data.name, data.email, String(ticket["id"]), String(ticket["reference"]),
         `New support ticket "${data.subject}" from contact form`,
         JSON.stringify({ source: data.source, locale: data.locale, ipHash })],
      );
    } catch {
      // Audit log failure must not break the ticket submission.
    }

    // Alerts are queued after the message is safely stored: a mail outage must never
    // make a visitor's message disappear or show them a false failure.
    try {
      const { adminEmailRecipients, adminTelegramChats, queueNotification } = await import("./notify.server");
      const payload = {
        reference: String(ticket["reference"]),
        name: data.name,
        email: data.email,
        phone: data.phone,
        telegram: data.telegram,
        subject: data.subject,
        message: data.message,
        locale: data.locale,
        source: data.source,
      };
      const ticketId = String(ticket["id"]);
      await Promise.all([
        ...(await adminEmailRecipients()).map((recipient) => queueNotification({ channel: "email", recipient, template: "support_ticket_admin", payload, dedupeKey: `support-ticket:${ticketId}:email:${recipient}` })),
        ...adminTelegramChats().map((recipient) => queueNotification({ channel: "telegram", recipient, template: "support_ticket_admin", payload, dedupeKey: `support-ticket:${ticketId}:telegram:${recipient}` })),
      ]);
    } catch (error) {
      console.error("Support alert could not be queued; the ticket is still in the admin inbox.", error instanceof Error ? error.message : error);
    }

    return { ok: true, reference: String(ticket["reference"]) };
  });

/** Admin-only guard. Verified cookie session plus the protected bpt_roles row. */
async function requireAdmin() {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  setResponseHeader("Cache-Control", "private, no-store");
  return requireAccount(getRequest().headers, true);
}

export const listSupportTickets = createServerFn({ method: "GET" })
  .handler(async (): Promise<Array<{
    id: string; reference: string; name: string; email: string; subject: string;
    status: "new" | "open" | "waiting" | "closed"; source: string; locale: string;
    createdAt: string; updatedAt: string; messageCount: number; lastBody: string; lastDirection: "in" | "out";
  }>> => {
    await requireAdmin();
    const { accountSql } = await import("./account-db.server");
    const result = await accountSql(
      `select t.id,t.reference,t.name,t.email,t.subject,t.status,t.source,t.locale,t.created_at,t.updated_at,
              (select count(*)::int from public.bpt_support_messages m where m.ticket_id=t.id) as message_count,
              coalesce((select m.body from public.bpt_support_messages m where m.ticket_id=t.id and m.internal=false order by m.created_at desc limit 1),'') as last_body,
              coalesce((select m.direction from public.bpt_support_messages m where m.ticket_id=t.id and m.internal=false order by m.created_at desc limit 1),'in') as last_direction
         from public.bpt_support_tickets t
        order by case t.status when 'new' then 0 when 'open' then 1 when 'waiting' then 2 else 3 end, t.created_at desc
        limit 100`,
    );
    return result.rows.map((r) => ({
      id: String(r["id"]),
      reference: String(r["reference"]),
      name: String(r["name"]),
      email: String(r["email"]),
      subject: String(r["subject"]),
      status: String(r["status"]) as "new" | "open" | "waiting" | "closed",
      source: String(r["source"]),
      locale: String(r["locale"]),
      createdAt: String(r["created_at"]),
      updatedAt: String(r["updated_at"]),
      messageCount: Number(r["message_count"] ?? 0),
      lastBody: String(r["last_body"] ?? ""),
      lastDirection: String(r["last_direction"]) === "out" ? "out" : "in",
    }));
  });

export const getSupportTicket = createServerFn({ method: "GET" })
  .validator((d) => idSchema.parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { accountSql } = await import("./account-db.server");
    const [ticket, messages] = await Promise.all([
      accountSql("select id,reference,name,email,phone,telegram_username,subject,status,source,locale,created_at,first_response_at from public.bpt_support_tickets where id=$1 limit 1", [data.id]),
      accountSql("select id,direction,author_kind,body,internal,created_at from public.bpt_support_messages where ticket_id=$1 order by created_at limit 200", [data.id]),
    ]);
    const t = ticket.rows[0];
    if (!t) throw new Error("This ticket was not found.");
    return {
      ticket: {
        id: String(t["id"]), reference: String(t["reference"]), name: String(t["name"]), email: String(t["email"]),
        phone: t["phone"] ? String(t["phone"]) : "", telegram: t["telegram_username"] ? String(t["telegram_username"]) : "",
        subject: String(t["subject"]), status: String(t["status"]), source: String(t["source"]), locale: String(t["locale"]),
        createdAt: String(t["created_at"]), firstResponseAt: t["first_response_at"] ? String(t["first_response_at"]) : null,
      },
      messages: messages.rows.map((m) => ({
        id: String(m["id"]), direction: String(m["direction"]) === "out" ? "out" as const : "in" as const,
        authorKind: String(m["author_kind"]), body: String(m["body"]), internal: Boolean(m["internal"]), createdAt: String(m["created_at"]),
      })),
    };
  });

export const replyToSupportTicket = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid(), body: z.string().trim().min(1).max(4000), internal: z.boolean().optional().default(false) }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const admin = await requireAdmin();
    const { accountSql } = await import("./account-db.server");
    const saved = await accountSql(
      `with m as (
         insert into public.bpt_support_messages(ticket_id,direction,author_kind,author_id,body,internal,locale)
         values($1,'out','admin',$2,$3,$4,coalesce((select locale from public.bpt_support_tickets where id=$1),'en'))
         returning id
       ), t as (
         update public.bpt_support_tickets
            set status = case when $4 then status else 'waiting' end,
                first_response_at = coalesce(first_response_at, now())
          where id=$1
          returning id, reference, email, name, locale
       )
       select m.id as message_id, t.reference, t.email, t.name, t.locale from m, t`,
      [data.id, admin.user.id, data.body, data.internal],
    );
    const row = saved.rows[0];
    if (!row) throw new Error("This ticket was not found.");

    // Audit log: admin replied to support ticket.
    try {
      const { accountSql } = await import("./account-db.server");
      await accountSql(
        "select public.audit_log($1,$2,$3,$4,'support_ticket',$5,$6,'sent',$7,$8)",
        [admin.user.id, admin.user.name, admin.user.email, admin.roles.includes("admin") ? "admin" : null,
         String(row["id"]), String(row["reference"]),
         `Replied to support ticket "${row["reference"]}"`,
         JSON.stringify({ internal: data.internal, bodyLength: data.body.length })],
      );
    } catch {
      // Audit log failure must not break the reply.
    }

    if (!data.internal) {
      try {
        const { queueNotification } = await import("./notify.server");
        await queueNotification({
          channel: "email",
          recipient: String(row["email"]),
          template: "support_reply_visitor",
          payload: { reference: String(row["reference"]), name: String(row["name"]), message: data.body, locale: String(row["locale"]) },
          dedupeKey: `support-reply:${String(row["message_id"])}`,
        });
      } catch (error) {
        console.error("Reply saved but the visitor email could not be queued.", error instanceof Error ? error.message : error);
      }
    }
    return { ok: true };
  });

export const setSupportTicketStatus = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid(), status: z.enum(["open", "waiting", "closed"]) }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const admin = await requireAdmin();
    const { accountSql } = await import("./account-db.server");
    const result = await accountSql(
      `with t as (
         update public.bpt_support_tickets
            set status=$2, closed_at = case when $2='closed' then now() else null end
          where id=$1
          returning id
       ), note as (
         insert into public.bpt_support_messages(ticket_id,direction,author_kind,author_id,body,internal)
         select t.id,'out','system',$3,$4,true from t
       )
       select id from t`,
      [data.id, data.status, admin.user.id, `Status changed to ${data.status}.`],
    );
    if (!result.rows.length) throw new Error("This ticket was not found.");

    // Audit log: admin changed ticket status.
    try {
      const { accountSql } = await import("./account-db.server");
      await accountSql(
        "select public.audit_log($1,$2,$3,$4,'support_ticket',$5,null,'status_changed',$6,$7)",
        [admin.user.id, admin.user.name, admin.user.email, admin.roles.includes("admin") ? "admin" : null,
         String(data.id),
         `Changed support ticket status to ${data.status}`,
         JSON.stringify({ newStatus: data.status })],
      );
    } catch {
      // Audit log failure must not break the status change.
    }

    return { ok: true };
  });
