import { createFileRoute } from "@tanstack/react-router";
import { createHash, timingSafeEqual } from "crypto";
import { consumeTelegramLinkToken, getPendingAction, getTelegramAccount, getTelegramClasses, insertBotRequest, recordUpdate, setPendingAction } from "@/lib/store.server";
import { hasDb, sendScreen, tg, webhookSecret } from "@/lib/telegram.server";
import { dispatchTelegramNotifications } from "@/lib/telegram-notifications.server";

function safeEqual(a: string, b: string) {
  const l = Buffer.from(a);
  const r = Buffer.from(b);
  return l.length === r.length && timingSafeEqual(l, r);
}

type TgUser = { id: number; first_name?: string; username?: string };
type Update = {
  update_id: number;
  message?: { chat: { id: number; type?: string }; from?: TgUser; text?: string };
  callback_query?: { id: string; data?: string; from: TgUser; message?: { chat: { id: number } } };
};

function cmdOf(text: string): string {
  // "/start@BotName extra" → "/start"
  return (text.trim().split(/\s+/)[0]?.split("@")[0] ?? "").toLowerCase();
}

// Handle a button press. Saves payment/reschedule requests, opens support Q&A.
async function onCallback(chatId: number, data: string) {
  if (!hasDb()) {
    await sendScreen(chatId, data);
    return;
  }
  if (data === "support") {
    // Next free-text message becomes a support question (admin dashboard).
    await setPendingAction(chatId, "support");
    await sendScreen(chatId, "support");
    return;
  }
  if (data === "menu" || data === "sessions" || data === "report") {
    await onText(chatId, "there", `/${data}`);
    return;
  }
  await tg("sendMessage", { chat_id: chatId, text: "That sample action is unavailable on the connected bot. Use /menu to see current options." });
}

// Handle a text message: commands first, then support answers / free text.
async function onText(chatId: number, name: string, text: string) {
  const db = hasDb();
  const cmd = cmdOf(text);
  if (db && cmd === "/start") {
    const payload = text.trim().split(/\s+/)[1] ?? "";
    if (/^[0-9a-f]{64}$/.test(payload)) {
      const digest = createHash("sha256").update(payload).digest("hex");
      const linked = await consumeTelegramLinkToken(digest, chatId, name, null);
      await tg("sendMessage", { chat_id: chatId, text: linked ? "Your Raey Tutors account is now linked. Use /menu to view your classes." : "This account link is expired, used or unavailable. Create a fresh link from your signed-in account page." });
      return;
    }
  }
  let account = null as Awaited<ReturnType<typeof getTelegramAccount>>;
  if (db) {
    try { account = await getTelegramAccount(chatId); }
    catch (error) { console.warn("Telegram account linking is unavailable.", error); }
  }
  const sendLinkedMenu = async () => {
    const text = account
      ? account.language === "am"
        ? `Raey Tutors · የ${account.roles.join("፣ ")} መለያ\nየግል መረጃዎን ለማየት /sessions ይጠቀሙ፤ የቅርብ ጊዜ የአስተማሪ ማስታወሻዎችን ለማየት /report ይጠቀሙ።`
        : `Raey Tutors · ${account.roles.map((role) => role[0]?.toUpperCase() + role.slice(1)).join(", ")} account\nChoose a private account action. /sessions shows classes; /report shows recent tutor notes.`
      : "This chat is not linked to a Raey Tutors account. Sign in at raeytutors.com/account and create a Telegram link, then open it here.";
    const buttons: [string, string][] = account
      ? account.language === "am"
        ? [["📅 የእኔ ትምህርቶች", "sessions"], ["📊 የእድገት ማስታወሻ", "report"], ["🆘 ድጋፍ", "support"]]
        : [["📅 My classes", "sessions"], ["📊 Progress notes", "report"], ["🆘 Support", "support"]]
      : [["🆘 Support", "support"]];
    await tg("sendMessage", { chat_id: chatId, text, reply_markup: keyboard(buttons) });
  };
  const sendLinkedData = async (kind: "sessions" | "report") => {
    if (!account) { await sendLinkedMenu(); return; }
    const rows = await getTelegramClasses(chatId, kind);
    if (kind === "sessions") {
      const upcoming = rows.filter((r) => String(r["starts_at"]) >= new Date(Date.now() - 24 * 60 * 60_000).toISOString());
      const body = upcoming.slice(0, 5).map((r) => {
        const time = new Intl.DateTimeFormat("en-ET", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Addis_Ababa" }).format(new Date(String(r["starts_at"])));
        return `• ${time} · ${String(r["subject"])} · ${Number(r["duration_minutes"])} min\n${String(r["meeting_url"])}`;
      }).join("\n").slice(0, 3500) || "No upcoming classes are scheduled for this linked account.";
      await tg("sendMessage", { chat_id: chatId, text: body });
    } else {
      const body = rows.map((r) => `• ${String(r["subject"])}: ${String(r["progress_note"])}`).join("\n").slice(0, 3500) || "No recent tutor notes are available for this linked account.";
      await tg("sendMessage", { chat_id: chatId, text: body });
    }
  };
  switch (cmd) {
    case "/start":
      if (db) await sendLinkedMenu();
      else await sendScreen(chatId, "menu", `Hi ${name} 👋 Welcome to Raey Tutors (demo, sample data).\n\n`);
      return;
    case "/menu":
      if (db) await sendLinkedMenu();
      else await sendScreen(chatId, "menu");
      return;
    case "/sessions":
      if (db) await sendLinkedData("sessions");
      else await sendScreen(chatId, "sessions", "", name);
      return;
    case "/report":
      if (db) await sendLinkedData("report");
      else await sendScreen(chatId, "report", "", name);
      return;
    case "/help":
      if (db) await sendLinkedMenu();
      else await sendScreen(chatId, "help");
      return;
    case "/support":
      await onCallback(chatId, "support");
      return;
    case "/admin": {
      const text = account?.roles.includes("admin")
        ? "Your verified administrator account is linked. Use the secure website dashboard for administration; Telegram does not perform admin actions."
        : "Administrator access cannot be granted through Telegram. Sign in to your verified website account for private actions.";
      await tg("sendMessage", { chat_id: chatId, text });
      return;
    }
  }

  // Free text
  if (db) {
    if ((await getPendingAction(chatId)) === "support") {
      await setPendingAction(chatId, null);
      await insertBotRequest(chatId, "support", text.slice(0, 1000));
      await tg("sendMessage", {
        chat_id: chatId,
        text: `Thanks ${name}! Your question is with an admin now — we'll reply here within a few hours. 🙏`,
      });
      return;
    }
  }
  await tg("sendMessage", {
    chat_id: chatId,
    text: "Got it ✅ An admin will reply here soon.\nTip: type /menu to see everything the bot can do.",
  });
  if (db) await sendLinkedMenu();
  else await sendScreen(chatId, "menu");
}

export const Route = createFileRoute("/api/public/telegram/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const actual = request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "";
        if (!safeEqual(actual, webhookSecret())) return new Response("Unauthorized", { status: 401 });

        const update = (await request.json()) as Update;
        if (typeof update.update_id !== "number") return Response.json({ ok: true });

        const chatId = update.message?.chat.id ?? update.callback_query?.message?.chat.id;
        const from = update.message?.from ?? update.callback_query?.from;
        if (!chatId) return Response.json({ ok: true });

        // Storage is optional: skipped in static demo mode (no database configured).
        if (hasDb()) {
          try {
            const redacted = update.message?.text && /^\/start(?:@\w+)?\s+[0-9a-f]{64}$/i.test(update.message.text.trim());
            const safeUpdate = redacted && update.message ? { ...update, message: { ...update.message, text: "/start [link token redacted]" } } : update;
            const fresh = await recordUpdate({
              update_id: update.update_id,
              chat_id: chatId,
              text: safeUpdate.message?.text ?? safeUpdate.callback_query?.data ?? null,
              raw: safeUpdate,
              first_name: from?.first_name ?? null,
              username: from?.username ?? null,
            });
            if (!fresh) return Response.json({ ok: true, duplicate: true });
          } catch (e) {
            console.error(e);
            return Response.json({ error: "storage failed" }, { status: 500 });
          }
        }

        try {
          if (update.callback_query) {
            // Best effort: never let a stale callback ID block the actual reply.
            try {
              await tg("answerCallbackQuery", { callback_query_id: update.callback_query.id });
            } catch {
              // ignore
            }
            await onCallback(chatId, update.callback_query.data ?? "menu");
          } else if (update.message?.text) {
            if (update.message.chat.type !== "private" && /^\/start(?:@\w+)?\s+[0-9a-f]{64}$/i.test(update.message.text.trim())) {
              await tg("sendMessage", { chat_id: chatId, text: "Account links can only be used in a private chat with this bot." });
              return Response.json({ ok: true });
            }
            await onText(chatId, from?.first_name ?? "there", update.message.text);
          }
          if (hasDb()) {
            try {
              const linkedAccount = await getTelegramAccount(chatId);
              if (linkedAccount) await dispatchTelegramNotifications(linkedAccount.userId);
            } catch {
              console.warn("Telegram notice delivery is unavailable.");
            }
          }
        } catch (e) {
          console.error(e);
        }
        return Response.json({ ok: true });
      },
    },
  },
});
