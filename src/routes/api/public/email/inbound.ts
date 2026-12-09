import { createFileRoute } from "@tanstack/react-router";

// Mail provider → ticket thread. Fail closed: without a signing secret this endpoint
// refuses every request rather than trusting anonymous senders.
export const Route = createFileRoute("/api/public/email/inbound")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["AUTH_EMAIL_INBOUND_SECRET"];
        if (!secret) return new Response("Inbound email is not configured.", { status: 503 });

        const raw = await request.text();
        const { verifyInboundSignature, matchTicketReference, stripQuotedReply } = await import("@/lib/support-email.server");
        const signature = request.headers.get("x-raey-signature") ?? request.headers.get("x-signature") ?? "";
        if (!(await verifyInboundSignature(secret, raw, signature))) {
          return new Response("Invalid signature.", { status: 401 });
        }

        let payload: { from?: unknown; subject?: unknown; text?: unknown };
        try {
          payload = JSON.parse(raw) as typeof payload;
        } catch {
          return new Response("Invalid JSON.", { status: 400 });
        }

        const from = typeof payload.from === "string" ? payload.from.trim().slice(0, 254) : "";
        const subject = typeof payload.subject === "string" ? payload.subject.slice(0, 200) : "";
        const body = typeof payload.text === "string" ? stripQuotedReply(payload.text) : "";
        if (!from || !body) return new Response("Missing sender or body.", { status: 400 });

        const reference = matchTicketReference(subject);
        if (!reference) return new Response("No ticket reference in the subject.", { status: 422 });

        const { accountSql } = await import("@/lib/account-db.server");
        const saved = await accountSql(
          `with t as (
             select id from public.bpt_support_tickets where reference=$1 limit 1
           ), m as (
             insert into public.bpt_support_messages(ticket_id,direction,author_kind,author_id,body)
             select t.id,'in','visitor',left($2,254),$3 from t
             returning ticket_id
           ), u as (
             update public.bpt_support_tickets
                set status='open', closed_at=null
              where id=(select ticket_id from m)
              returning id, reference
           )
           select id, reference from u`,
          [reference, from, body],
        );
        const row = saved.rows[0];
        if (!row) return new Response("Unknown ticket reference.", { status: 404 });

        try {
          const { adminEmailRecipients, adminTelegramChats, queueNotification } = await import("@/lib/notify.server");
          const alertPayload = {
            reference, name: from, email: from, subject: `Reply to ${reference}`,
            message: body, locale: "en", source: "contact",
          };
          await Promise.all([
            ...(await adminEmailRecipients()).map((recipient) => queueNotification({ channel: "email", recipient, template: "support_ticket_admin", payload: alertPayload, dedupeKey: `support-inbound:${String(row["id"])}:${body.length}:email:${recipient}` })),
            ...adminTelegramChats().map((recipient) => queueNotification({ channel: "telegram", recipient, template: "support_ticket_admin", payload: alertPayload, dedupeKey: `support-inbound:${String(row["id"])}:${body.length}:telegram:${recipient}` })),
          ]);
        } catch (error) {
          console.error("Inbound reply saved but the admin alert could not be queued.", error instanceof Error ? error.message : error);
        }

        return new Response(JSON.stringify({ ok: true, reference }), { status: 200, headers: { "content-type": "application/json" } });
      },
    },
  },
});
