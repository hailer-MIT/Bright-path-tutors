// Delivery outbox: one durable queue for admin alerts, visitor replies and family invites.
// Rows are claimed with `claim_notification_deliveries` (FOR UPDATE SKIP LOCKED), so a
// cron run and a request-scoped flush can never send the same message twice.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { accountSql } from "./account-db.server";
import { tg } from "./telegram.server";
import { zoneLabel } from "./time";

export type NotificationChannel = "email" | "telegram";
export type NotificationTemplate = "support_ticket_admin" | "support_reply_visitor" | "booking_request_admin" | "booking_received_visitor" | "family_invitation";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Defensive string reads: payloads come from JSONB and are never trusted for length. */
function str(value: unknown, max = 2000): string {
  if (value == null) return "";
  return String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max);
}

export function renderNotification(template: string, payload: Record<string, unknown>): { subject: string; text: string } {
  switch (template) {
    case "support_ticket_admin": {
      const reference = str(payload["reference"], 40) || "RT-UNKNOWN";
      const subject = `[${reference}] New ${str(payload["source"], 16) || "support"} message: ${str(payload["subject"], 120)}`;
      const text = [
        "A new message arrived from the Raey Tutors website.",
        "",
        `Reference: ${reference}`,
        `Name: ${str(payload["name"], 120)}`,
        `Email: ${str(payload["email"], 254)}`,
        `Phone: ${str(payload["phone"], 40) || "not given"}`,
        `Telegram: ${str(payload["telegram"], 64) || "not given"}`,
        `Language: ${str(payload["locale"], 2) || "en"}`,
        "",
        str(payload["message"], 3500),
        "",
        "Reply from the admin inbox (sign in first): https://raeytutors.com/admin?section=support",
        "This message is private. Do not forward it outside the admin team.",
      ].join("\n");
      return { subject, text };
    }
    case "support_reply_visitor": {
      const reference = str(payload["reference"], 40) || "RT-UNKNOWN";
      const reply = str(payload["message"], 3500);
      const amharic = str(payload["locale"], 2) === "am";
      const subject = amharic ? `የRaey Tutors ምላሽ — ${reference}` : `Raey Tutors reply — ${reference}`;
      const text = [
        `Hello ${str(payload["name"], 120) || "there"},`,
        "",
        reply,
        "",
        "You can reply to this email, or message us on Telegram: https://t.me/BrightPathTutors_bot",
        `Your reference: ${reference}`,
        "",
        "---",
        "ሰላም፣",
        "",
        "የዚህ ኢሜይል ምላሽ መስጠት ይችላሉ፣ ወይም በቴሌግራም ያግኙን፦ https://t.me/BrightPathTutors_bot",
        `ማጣቀሻ፦ ${reference}`,
        "",
        "Raey Tutors · raeytutors.com",
      ].join("\n");
      return { subject, text };
    }
    case "booking_request_admin": {
      const reference = str(payload["reference"], 40) || "LR-UNKNOWN";
      const subject = `[${reference}] New lesson request: ${str(payload["subject"], 80) || "lesson"}`;
      const text = [
        "A new lesson request arrived from the website.",
        "",
        `Reference: ${reference}`,
        `Tutor requested: ${str(payload["tutorName"], 120) || "any available tutor"}`,
        `Subject: ${str(payload["subject"], 80)}${str(payload["level"], 80) ? ` (${str(payload["level"], 80)})` : ""}`,
        `Preferred days: ${str(payload["days"], 120) || "flexible"}`,
        `Preferred time: ${str(payload["timeBand"], 20) || "flexible"} · ${zoneLabel(str(payload["timezone"], 64) || "Africa/Addis_Ababa")}`,
        "",
        `Parent/guardian: ${str(payload["requesterName"], 120)}`,
        `Student: ${str(payload["studentName"], 120) || "not named"}${str(payload["ageBand"], 20) ? ` (${str(payload["ageBand"], 20)})` : ""}`,
        `Email: ${str(payload["email"], 254)}`,
        `Phone: ${str(payload["phone"], 40) || "not given"}`,
        `Language: ${str(payload["locale"], 2) || "en"}`,
        "",
        str(payload["notes"], 2000) || "(no extra notes)",
        "",
        "Triage it here: https://raeytutors.com/admin?section=lesson-requests",
        "Private: contains a child's details. Do not forward outside the admin team.",
      ].join("\n");
      return { subject, text };
    }
    case "booking_received_visitor": {
      const reference = str(payload["reference"], 40) || "LR-UNKNOWN";
      const amharic = str(payload["locale"], 2) === "am";
      const subject = amharic ? `የትምህርት ጥያቄዎ ደርሶናል — ${reference}` : `We received your lesson request — ${reference}`;
      const summary = [
        `${str(payload["subject"], 80)}${str(payload["level"], 80) ? ` (${str(payload["level"], 80)})` : ""}`,
        `${str(payload["tutorName"], 120) || "Any available tutor"}`,
        `${str(payload["days"], 120) || "flexible"} · ${str(payload["timeBand"], 20) || "flexible"}`,
      ].join(" · ");
      const text = [
        `Hello ${str(payload["requesterName"], 120) || "there"},`,
        "",
        "Thank you — your lesson request reached our team. We reply within one working day to confirm the tutor, the timetable and the payment options.",
        "",
        `Request: ${summary}`,
        `Reference: ${reference}`,
        "",
        "If anything changes, reply to this email or message us on Telegram: https://t.me/BrightPathTutors_bot",
        "",
        "---",
        "ሰላም፣",
        "",
        "የትምህርት ጥያቄዎ ቡድናችንን ደርሷል። በአንድ የስራ ቀን ውስጥ መምህሩን፣ የጊዜ ሰሌዳውን እና የክፍያ አማራጮችን ለማረጋገጥ እንመልሳለን።",
        `ማጣቀሻ፦ ${reference}`,
        "",
        "Raey Tutors · raeytutors.com",
      ].join("\n");
      return { subject, text };
    }
    case "family_invitation": {
      const parentName = str(payload["parentName"], 120) || "A Raey Tutors parent";
      return {
        subject: `${parentName} invited you to Raey Tutors`,
        text: [
          `Hello, ${parentName} invited you to connect as a family member on Raey Tutors.`,
          "",
          "Create or sign in to a Student account using this email address:",
          "https://raeytutors.com/auth?signup=student&redirect=%2Faccount",
          "",
          "After signing in, open Family and children to review the invitation. Students under 13 should be managed by a parent instead of creating an independent account.",
          "",
          "If you were not expecting this invitation, you can ignore this email.",
          "",
          "---",
          `ሰላም፣ ${parentName} በRaey Tutors ላይ እንደ ቤተሰብ አባል እንዲገናኙ ጋብዘውዎታል።`,
          "ይህንን ኢሜይል በመጠቀም የተማሪ መለያ ይፍጠሩ ወይም ይግቡ፦",
          "https://raeytutors.com/auth?signup=student&redirect=%2Faccount",
          "ከገቡ በኋላ ግብዣውን ለማየት የቤተሰብ እና ልጆች ገጹን ይክፈቱ።",
          "",
          "Raey Tutors · raeytutors.com",
        ].join("\n"),
      };
    }
    default:
      throw new Error(`Unknown notification template: ${str(template, 64)}`);
  }
}

/** Admin alert addresses. Tries the database first (editable via /admin?section=email-alerts),
 * falls back to ADMIN_NOTIFY_EMAILS env var, then to AUTH_EMAIL_FROM so an alert is
 * never silently dropped. */
export async function adminEmailRecipients(): Promise<string[]> {
  try {
    const fromDb = await adminEmailRecipientsFromDb();
    if (fromDb.length) return fromDb;
  } catch {
    // Database not available or table missing; fall back to env.
  }
  const configured = (process.env["ADMIN_NOTIFY_EMAILS"] ?? "")
    .split(",")
    .map((address) => address.trim().toLowerCase())
    .filter((address) => EMAIL_RE.test(address));
  if (configured.length) return [...new Set(configured)];
  const sender = (process.env["AUTH_EMAIL_FROM"] ?? "").trim().toLowerCase();
  if (EMAIL_RE.test(sender)) return [sender];
  return [];
}

/** Admin alert addresses stored in bpt_admin_notification_emails (021 migration). */
export async function adminEmailRecipientsFromDb(): Promise<string[]> {
  const { accountSql } = await import("./account-db.server");
  const result = await accountSql(
    "select email from public.bpt_admin_notification_emails order by is_locked desc, email",
  );
  return result.rows
    .map((r) => String(r["email"] ?? "").trim().toLowerCase())
    .filter((address) => EMAIL_RE.test(address));
}

/** List all admin notification emails with lock status, for the settings page. */
export const listAdminNotificationEmails = createServerFn({ method: "GET" })
  .handler(async (): Promise<Array<{
    email: string; isLocked: boolean;
  }>> => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    setResponseHeader("Cache-Control", "private, no-store");
    await requireAccount(getRequest().headers, true);
    const result = await accountSql(
      "select email, is_locked from public.bpt_admin_notification_emails order by is_locked desc, email",
    );
    return result.rows.map((r) => ({
      email: String(r["email"]),
      isLocked: Boolean(r["is_locked"]),
    }));
  });

/** Count failed/dead email deliveries for the admin alert page and sidebar badge. */
export const getEmailDeliveryIssueCount = createServerFn({ method: "GET" })
  .handler(async (): Promise<number> => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    setResponseHeader("Cache-Control", "private, no-store");
    await requireAccount(getRequest().headers, true);
    const result = await accountSql("select count(*)::int as n from public.bpt_notification_deliveries where channel='email' and status in ('failed','dead')");
    return Number(result.rows[0]?.["n"] ?? 0);
  });

/** Admin-only recent failure details; provider secrets and response bodies are never stored. */
export const listEmailDeliveryIssues = createServerFn({ method: "GET" })
  .handler(async () => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    setResponseHeader("Cache-Control", "private, no-store");
    await requireAccount(getRequest().headers, true);
    const result = await accountSql(
      `select id,recipient,template,status,attempts,last_error,updated_at
       from public.bpt_notification_deliveries
       where channel='email' and status in ('failed','dead')
       order by updated_at desc limit 30`,
    );
    return result.rows.map((row) => ({
      id: String(row["id"]), recipient: String(row["recipient"]), template: String(row["template"]),
      status: String(row["status"]), attempts: Number(row["attempts"] ?? 0),
      error: String(row["last_error"] ?? "Delivery failed."), updatedAt: String(row["updated_at"]),
    }));
  });

/** Add an admin notification email. Rejects locked emails and duplicates. */
export const addAdminNotificationEmail = createServerFn({ method: "POST" })
  .validator((d) => z.object({ email: z.string().trim().toLowerCase().max(254) }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true } | { error: string }> => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    setResponseHeader("Cache-Control", "private, no-store");
    const admin = await requireAccount(getRequest().headers, true);

    const normalized = data.email;
    if (!EMAIL_RE.test(normalized)) return { error: "Enter a valid email address." };
    try {
      await accountSql(
        "insert into public.bpt_admin_notification_emails(email, is_locked) values($1, false) on conflict (email) do nothing",
        [normalized],
      );

      // Audit log: admin added notification email.
      try {
        await accountSql(
          "select public.audit_log($1,$2,$3,$4,'admin_email',$5,null,'created',$6,$7)",
          [admin.user.id, admin.user.name, admin.user.email, "admin",
           null,
           `Added admin notification email: ${normalized}`,
           JSON.stringify({ email: normalized })],
        );
      } catch {
        // Audit log failure must not break the add.
      }

      return { ok: true };
    } catch {
      return { error: "Could not add this email address." };
    }
  });

/** Remove an admin notification email. Protected: locked emails cannot be removed. */
export const removeAdminNotificationEmail = createServerFn({ method: "POST" })
  .validator((d) => z.object({ email: z.string().trim().toLowerCase().max(254) }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true } | { error: string }> => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    setResponseHeader("Cache-Control", "private, no-store");
    const admin = await requireAccount(getRequest().headers, true);

    const normalized = data.email;
    const result = await accountSql(
      "delete from public.bpt_admin_notification_emails where email=$1 and is_locked=false returning email",
      [normalized],
    );
    if (!result.rows.length) return { error: "This email cannot be removed." };

    // Audit log: admin removed notification email.
    try {
      await accountSql(
        "select public.audit_log($1,$2,$3,$4,'admin_email',$5,null,'deleted',$6,$7)",
        [admin.user.id, admin.user.name, admin.user.email, "admin",
         null,
           `Removed admin notification email: ${normalized}`,
           JSON.stringify({ email: normalized })],
      );
    } catch {
      // Audit log failure must not break the removal.
    }

    return { ok: true };
  });

/** Admin Telegram chats, comma separated numeric chat ids. Never derived from legacy flags. */
export function adminTelegramChats(): string[] {
  return [...new Set((process.env["TELEGRAM_ADMIN_CHAT_IDS"] ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => /^-?\d{5,20}$/.test(id)))];
}

export async function queueNotification(input: {
  channel: NotificationChannel;
  recipient: string;
  template: NotificationTemplate;
  payload: Record<string, unknown>;
  dedupeKey: string;
}): Promise<void> {
  if (!input.dedupeKey) throw new Error("Notification dedupe key is required.");
  if (input.channel === "email" && !EMAIL_RE.test(input.recipient)) throw new Error("Notification email recipient is invalid.");
  if (input.channel === "telegram" && !/^-?\d{5,20}$/.test(input.recipient)) throw new Error("Notification Telegram chat is invalid.");
  await accountSql(
    `insert into public.bpt_notification_deliveries(channel,recipient,template,payload,dedupe_key)
     values($1,$2,$3,$4::jsonb,$5)
     on conflict (dedupe_key) where dedupe_key is not null do nothing`,
    [input.channel, input.recipient, input.template, JSON.stringify(input.payload), input.dedupeKey],
  );
}

async function finish(id: string, ok: boolean, error?: string) {
  await accountSql("select public.finish_notification_delivery($1,$2,$3) as status", [id, ok, error ?? null]);
}

/**
 * Delivers up to `limit` due notifications. Failures stay queued with bounded backoff,
 * then dead-letter so a bad address cannot spin forever.
 */
export async function runNotificationOutbox(limit = 25) {
  const claimed = await accountSql("select * from public.claim_notification_deliveries($1)", [limit]);
  let sent = 0;
  let failed = 0;
  for (const row of claimed.rows) {
    const id = String(row["id"]);
    try {
      const payload = (row["payload"] ?? {}) as Record<string, unknown>;
      const { subject, text } = renderNotification(String(row["template"]), payload);
      if (row["channel"] === "email") {
        const { sendPlainEmail } = await import("./account-email.server");
        await sendPlainEmail(String(row["recipient"]), subject, text);
      } else {
        const chatId = Number(String(row["recipient"]));
        if (!Number.isSafeInteger(chatId)) throw new Error("Telegram chat id is invalid.");
        await tg("sendMessage", { chat_id: chatId, text: `${subject}\n\n${text}`.slice(0, 3800), disable_web_page_preview: true });
      }
      await finish(id, true);
      sent += 1;
    } catch (error) {
      failed += 1;
      await finish(id, false, error instanceof Error ? error.message.slice(0, 480) : "delivery failed").catch(() => undefined);
    }
  }
  return { claimed: claimed.rows.length, sent, failed };
}
