import { createFileRoute } from "@tanstack/react-router";
import { createHash, timingSafeEqual } from "crypto";
import { claimTelegramWebhookUpdate, consumeTelegramLinkToken, dbKind, finishTelegramWebhookUpdate, getPendingAction, getTelegramAccount, getTelegramClasses, getTelegramPaymentStatus, insertBotRequest, recordUpdate, setPendingAction, setTelegramLanguage, touchTelegramChat } from "@/lib/store.server";
import { hasDb, keyboard, sendScreen, tg, webhookSecret } from "@/lib/telegram.server";
import { dispatchTelegramNotifications } from "@/lib/telegram-notifications.server";
import { privateBucket } from "@/lib/uploads.server";

function safeEqual(a: string, b: string) {
  const l = Buffer.from(a);
  const r = Buffer.from(b);
  return l.length === r.length && timingSafeEqual(l, r);
}

type TgUser = { id: number; first_name?: string; username?: string };
type TgPhoto = { file_id: string; file_unique_id: string; width: number; height: number; file_size?: number };
type Update = {
  update_id: number;
  message?: { message_id?: number; chat: { id: number; type?: string }; from?: TgUser; text?: string; photo?: TgPhoto[]; caption?: string };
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
    const account = await getTelegramAccount(chatId);
    await tg("sendMessage", { chat_id: chatId, text: account?.language === "am" ? "የእገዛ መልዕክትዎን አሁን ይጻፉ። እባክዎ የይለፍ ቃል ወይም የክፍያ መረጃ አይላኩ።" : "Write your support message now. Do not send passwords or payment details.", reply_markup: keyboard([[account?.language === "am" ? "⬅️ ምናሌ" : "⬅️ Menu", "menu"]]) });
    return;
  }
  if (data === "language") {
    if (!(await getTelegramAccount(chatId))) { await tg("sendMessage", { chat_id: chatId, text: "Link your website account before saving a language preference." }); return; }
    await setPendingAction(chatId, null);
    await tg("sendMessage", { chat_id: chatId, text: "Choose your language / ቋንቋ ይምረጡ", reply_markup: keyboard([["English", "lang_en"], ["አማርኛ", "lang_am"], ["⬅️ Menu", "menu"]]) });
    return;
  }
  if (data === "lang_en" || data === "lang_am") {
    const saved = await setTelegramLanguage(chatId, data === "lang_am" ? "am" : "en");
    await tg("sendMessage", { chat_id: chatId, text: saved ? (data === "lang_am" ? "ቋንቋው ወደ አማርኛ ተቀይሯል።" : "Language set to English.") : "Link this chat to your Raey Tutors account before changing its saved language." });
    return;
  }
  if (data === "schedule" || data === "reschedule") {
    const account = await getTelegramAccount(chatId);
    if (!account) { await tg("sendMessage", { chat_id: chatId, text: "Link your Raey Tutors account before sending a private schedule request." }); return; }
    await setPendingAction(chatId, data);
    await tg("sendMessage", { chat_id: chatId, text: account.language === "am"
      ? data === "schedule" ? "የትምህርቱን ዓይነት፣ ተማሪውን እና የሚመርጡትን ቀን/ሰዓት ይጻፉ። አስተዳዳሪ በመለያዎ ያረጋግጣል።" : "የትምህርቱን ስም እና የሚመርጡትን አዲስ ቀን/ሰዓት ይጻፉ። አስተማሪ ወይም አስተዳዳሪ ለውጡን ማረጋገጥ አለበት።"
      : data === "schedule" ? "Tell us the subject, learner, and preferred days/times. An administrator will confirm the schedule in your account." : "Tell us which class and your preferred replacement days/times. A tutor or administrator must confirm the change." });
    return;
  }
  if (data === "menu" || data === "sessions" || data === "report" || data === "payments" || data === "help" || data === "resources") {
    await onText(chatId, "there", `/${data}`);
    return;
  }
  await tg("sendMessage", { chat_id: chatId, text: "That sample action is unavailable on the connected bot. Use /menu to see current options." });
}

// Handle a text message: commands first, then support answers / free text.
async function onText(chatId: number, name: string, text: string, updateId?: number, messageId?: number) {
  const db = hasDb();
  const cmd = cmdOf(text);
  if (db && cmd.startsWith("/") && cmd !== "/cancel") await setPendingAction(chatId, null);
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
    const buttons: [string, string][] = [];
    if (!account) buttons.push(["🆘 Support", "support"]);
    else {
      const amharic = account.language === "am";
      buttons.push([amharic ? "📅 የእኔ ትምህርቶች" : "📅 My classes", "sessions"]);
      const learner = account.roles.includes("student") || account.roles.includes("parent");
      if (learner) buttons.push([amharic ? "💳 የክፍያ ሁኔታ" : "💳 Payment status", "payments"]);
      if (learner || account.roles.includes("tutor")) buttons.push([amharic ? "📊 የእድገት ማስታወሻ" : "📊 Progress notes", "report"]);
      buttons.push([amharic ? "🗓️ የጊዜ ጥያቄ" : "🗓️ Schedule request", "schedule"]);
      buttons.push([amharic ? "🔁 የጊዜ ለውጥ ጥያቄ" : "🔁 Reschedule request", "reschedule"]);
      buttons.push([amharic ? "📚 የትምህርት መርጃዎች" : "📚 Course resources", "resources"]);
      buttons.push([amharic ? "🌐 ቋንቋ" : "🌐 Language", "language"], [amharic ? "🆘 ድጋፍ" : "🆘 Support", "support"]);
    }
    await tg("sendMessage", { chat_id: chatId, text, reply_markup: keyboard(buttons) });
  };
  const sendLinkedData = async (kind: "sessions" | "report") => {
    if (!account) { await sendLinkedMenu(); return; }
    const rows = await getTelegramClasses(chatId, kind);
    if (kind === "sessions") {
      const upcoming = rows.filter((r) => String(r["starts_at"]) >= new Date(Date.now() - 24 * 60 * 60_000).toISOString());
      const body = upcoming.slice(0, 5).map((r) => {
        const time = new Intl.DateTimeFormat(account.language === "am" ? "am-ET" : "en-ET", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Addis_Ababa" }).format(new Date(String(r["starts_at"])));
        return `• ${time} · ${String(r["subject"])} · ${Number(r["duration_minutes"])} ${account.language === "am" ? "ደቂቃ" : "min"}\n${String(r["meeting_url"])}`;
      }).join("\n").slice(0, 3500) || (account.language === "am" ? "ለዚህ መለያ የተያዘ መጪ ትምህርት የለም።" : "No upcoming classes are scheduled for this linked account.");
      await tg("sendMessage", { chat_id: chatId, text: body });
    } else {
      const body = rows.map((r) => `• ${String(r["subject"])}: ${String(r["progress_note"])}`).join("\n").slice(0, 3500) || (account.language === "am" ? "ለዚህ መለያ የቅርብ ጊዜ የአስተማሪ ማስታወሻ የለም።" : "No recent tutor notes are available for this linked account.");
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
      if (db) await tg("sendMessage", { chat_id: chatId, text: account?.language === "am"
        ? "የሚገኙ አገልግሎቶች፦ /menu ምናሌ፣ /sessions ትምህርቶች፣ /payments የክፍያ ሁኔታ፣ /schedule የጊዜ ጥያቄ፣ /reschedule የጊዜ ለውጥ ጥያቄ፣ /resources የትምህርት መርጃዎች፣ /report የእድገት ማስታወሻ፣ /language ቋንቋ፣ /support እገዛ፣ /cancel ለመሰረዝ። የጊዜ ለውጦች ጥያቄ ናቸው፤ አስተማሪ ወይም አስተዳዳሪ ማረጋገጥ አለበት።"
        : "Available: /menu, /sessions, /payments, /schedule, /reschedule, /resources, /report, /language, /support, and /cancel. Schedule changes are requests; a tutor or administrator must confirm them." });
      else await sendScreen(chatId, "help");
      return;
    case "/payments":
      if (!db) { await sendScreen(chatId, "menu"); return; }
      if (!account) { await sendLinkedMenu(); return; }
      if (!account.roles.includes("student") && !account.roles.includes("parent")) { await tg("sendMessage", { chat_id: chatId, text: "Payment details are available to student and parent accounts at https://raeytutors.com/account?section=payments." }); return; }
      try {
        const payments = await getTelegramPaymentStatus(chatId);
        const url = "https://raeytutors.com/account?section=payments";
        const statusName = (status: string) => account.language === "am" ? ({ pending: "በመጠባበቅ ላይ", approved: "ተፈቅዷል", rejected: "ውድቅ ተደርጓል" }[status] ?? status) : status;
        const body = payments.length
          ? payments.map((payment) => `• ${payment.reference} · ${payment.plan} · ${statusName(payment.status)}`).join("\n")
          : account.language === "am" ? "ምንም የክፍያ ጥያቄ አልተገኘም።" : "No payment requests were found for this linked account.";
        await tg("sendMessage", { chat_id: chatId, text: `${body}\n\n${account.language === "am" ? "ክፍያ ለመፈጸም ወይም ደረሰኝ ለማየት፦" : "To submit or review payment details:"}\n${url}` });
      } catch {
        await tg("sendMessage", { chat_id: chatId, text: "Payment status is temporarily unavailable. Please open https://raeytutors.com/account?section=payments." });
      }
      return;
    case "/language":
      if (db) await onCallback(chatId, "language");
      else await sendScreen(chatId, "help");
      return;
    case "/resources": {
      if (!account) { await sendLinkedMenu(); return; }
      const path = account.roles.includes("tutor") ? "/tutor?section=resources" : account.roles.includes("student") ? "/student?section=resources" : "/account?section=resources";
      await tg("sendMessage", { chat_id: chatId, text: account.language === "am" ? `የግል የትምህርት መርጃዎችዎን እዚህ ይክፈቱ፦\nhttps://raeytutors.com${path}` : `Open your private course resources here:\nhttps://raeytutors.com${path}` });
      return;
    }
    case "/cancel":
      if (db) await setPendingAction(chatId, null);
      await tg("sendMessage", { chat_id: chatId, text: account?.language === "am" ? "ጥያቄው ተሰርዟል። ምናሌውን ለማየት /menu ይጠቀሙ።" : "Cancelled. Type /menu to see your options." });
      return;
    case "/schedule":
    case "/reschedule":
      if (!account) { await sendLinkedMenu(); return; }
      await onCallback(chatId, cmd === "/schedule" ? "schedule" : "reschedule");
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
    const pending = await getPendingAction(chatId);
    if (pending === "support" || pending === "schedule" || pending === "reschedule") {
      await insertBotRequest(chatId, pending, text.slice(0, 1000), updateId, messageId);
      await setPendingAction(chatId, null);
      await tg("sendMessage", {
        chat_id: chatId,
        text: account?.language === "am" ? (pending === "support"
          ? `አመሰግናለሁ ${name}። የእገዛ መልዕክትዎ ለቡድኑ ተልኳል። ሲቻል በመለያዎ ወይም በቴሌግራም እንመልሳለን።`
          : `አመሰግናለሁ ${name}። የ${pending === "schedule" ? "መርሃ ግብር" : "የጊዜ ለውጥ"} ጥያቄዎ ተልኳል። አስተማሪ ወይም አስተዳዳሪ በመለያዎ እስኪያረጋግጠው ድረስ አልተወሰነም።`) : pending === "support"
          ? `Thanks ${name}. Your support message is now recorded for the Raey Tutors team. For urgent matters, contact the team through the website.`
          : `Thanks ${name}. Your ${pending === "schedule" ? "schedule" : "reschedule"} request was sent. It is not confirmed until a tutor or administrator updates your account.`,
      });
      return;
    }
  }
  await tg("sendMessage", {
    chat_id: chatId,
    text: account ? "I didn't recognize that. Type /menu to see available actions or /help for commands." : "This chat is not linked to a Raey Tutors account. Sign in at https://raeytutors.com/account and create a Telegram link, then open it here.",
  });
  if (db) await sendLinkedMenu();
  else await sendScreen(chatId, "menu");
}

// Handle a payment proof photo sent via Telegram.
// The user includes a payment reference (RT-XXXXXXXX) in the photo caption.
// The photo is stored in R2 and linked to the matching payment request.
async function handlePhoto(
  chatId: number,
  message: { photo?: TgPhoto[]; caption?: string; chat: { id: number; type?: string }; from?: TgUser },
  updateId?: number,
) {
  if (!hasDb()) {
    await tg("sendMessage", { chat_id: chatId, text: "Payment proof uploads need a live database. Please use the website instead." });
    return;
  }

  const photos = message.photo;
  if (!photos || photos.length === 0) return;

  // Largest photo is last in the array.
  const largest = photos[photos.length - 1];
  if (!largest) return;
  const fileId = largest.file_id;

  let fileInfo: { file_path: string; file_size?: number };
  try {
    fileInfo = (await tg("getFile", { file_id: fileId })) as { file_path: string; file_size?: number };
  } catch {
    await tg("sendMessage", { chat_id: chatId, text: "Could not retrieve the photo. Please try again." });
    return;
  }

  const token = process.env["TELEGRAM_BOT_TOKEN"] ?? process.env["TELEGRAM_API_KEY"];
  if (!token) {
    await tg("sendMessage", { chat_id: chatId, text: "Bot token is not configured. Please use the website instead." });
    return;
  }
  const downloadUrl = `https://api.telegram.org/file/bot${token}/${fileInfo.file_path}`;
  const fileResp = await fetch(downloadUrl);
  if (!fileResp.ok) {
    await tg("sendMessage", { chat_id: chatId, text: "Could not download the photo. Please try again." });
    return;
  }
  const bytes = await fileResp.arrayBuffer();

  const bucket = await privateBucket();
  if (!bucket) {
    await tg("sendMessage", { chat_id: chatId, text: "File storage is not configured. Please use the website instead." });
    return;
  }

  const mimeType = "image/jpeg";
  const fileName = `payment-proof-${chatId}-${Date.now()}.jpg`;
  const objectKey = `telegram-payment-proofs/${fileName}`;

  try {
    await bucket.put(objectKey, bytes, { httpMetadata: { contentType: mimeType } });
  } catch {
    await tg("sendMessage", { chat_id: chatId, text: "Could not save the photo. Please try again later." });
    return;
  }

  const caption = message.caption ?? "";
  const refMatch = /RT-[A-Z0-9]{8}\b/.exec(caption.toUpperCase());
  if (!refMatch) {
    await tg("sendMessage", {
      chat_id: chatId,
      text: "Photo received, but no payment reference (like RT-1A2B3C4D) was found in the caption. Please send the photo again with your payment reference in the caption.",
      reply_markup: keyboard([["📅 My sessions", "sessions"], ["⬅️ Menu", "menu"]]),
    });
    return;
  }

  const reference = refMatch[0];

  const { accountSql } = await import("@/lib/account-db.server");
  const payment = await accountSql("select id, status from public.bpt_payment_requests where reference=$1 limit 1", [reference]);
  const row = payment.rows[0];
  if (!row) {
    await tg("sendMessage", {
      chat_id: chatId,
      text: `No payment request found for reference ${reference}. Please create a payment request on the website first.`,
      reply_markup: keyboard([["📅 My sessions", "sessions"], ["⬅️ Menu", "menu"]]),
    });
    return;
  }
  if (String(row["status"]) !== "pending") {
    await tg("sendMessage", {
      chat_id: chatId,
      text: `Payment request ${reference} is already ${String(row["status"])}.`,
      reply_markup: keyboard([["📅 My sessions", "sessions"], ["⬅️ Menu", "menu"]]),
    });
    return;
  }

  await accountSql(
    `insert into public.bpt_telegram_payment_proofs(payment_request_id, chat_id, object_key, file_name, mime_type, size_bytes, telegram_file_id)
     values($1,$2,$3,$4,$5,$6,$7)
     on conflict (payment_request_id) do update set
       object_key=excluded.object_key,
       chat_id=excluded.chat_id,
       file_name=excluded.file_name,
       mime_type=excluded.mime_type,
       size_bytes=excluded.size_bytes,
       telegram_file_id=excluded.telegram_file_id,
       uploaded_at=now()`,
    [String(row["id"]), chatId, objectKey, fileName, mimeType, bytes.byteLength, fileId],
  );

  await accountSql(
    `update public.bpt_payment_requests
       set proof_key=$2, proof_name=$3, proof_size=$4, proof_type=$5
     where id=$1`,
    [String(row["id"]), objectKey, fileName, bytes.byteLength, mimeType],
  );

  await tg("sendMessage", {
    chat_id: chatId,
    text: `Payment proof received for ${reference}. Our team will review it shortly.`,
    reply_markup: keyboard([["📅 My sessions", "sessions"], ["⬅️ Menu", "menu"]]),
  });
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

        // Use the retry-safe claim table on the production Neon database. Older preview databases
        // retain their original dedupe path until migration 017 is applied.
        let retrySafe = false;
        if (hasDb()) {
          try {
            if (dbKind() === "neon") retrySafe = await claimTelegramWebhookUpdate(update.update_id);
            else throw new Error("Retry-safe delivery tracking is only enabled on the Neon production database.");
            if (!retrySafe) return Response.json({ ok: true, duplicate: true });
          } catch {
            console.warn("Retry-safe Telegram update tracking is unavailable; using legacy deduplication.");
            try {
              const redacted = update.message?.text && /^\/start(?:@\w+)?\s+[0-9a-f]{64}$/i.test(update.message.text.trim());
              const safeUpdate = redacted && update.message ? { ...update, message: { ...update.message, text: "/start [link token redacted]" } } : update;
              const fresh = await recordUpdate({ update_id: update.update_id, chat_id: chatId, text: safeUpdate.message?.text ?? safeUpdate.callback_query?.data ?? null, raw: safeUpdate, first_name: from?.first_name ?? null, username: from?.username ?? null });
              if (!fresh) return Response.json({ ok: true, duplicate: true });
            } catch (error) {
              console.error("Telegram update storage failed.", error);
              return new Response("Temporarily unavailable", { status: 503 });
            }
          }
        }

        try {
          if (retrySafe) await touchTelegramChat(chatId, from?.first_name ?? null, from?.username ?? null);
          if (update.callback_query) {
            // Best effort: never let a stale callback ID block the actual reply.
            try {
              await tg("answerCallbackQuery", { callback_query_id: update.callback_query.id });
            } catch {
              // ignore
            }
            await onCallback(chatId, update.callback_query.data ?? "menu");
          } else if (update.message?.photo?.length) {
            await handlePhoto(chatId, update.message, retrySafe ? update.update_id : undefined);
          } else if (update.message?.text) {
            if (update.message.chat.type !== "private" && /^\/start(?:@\w+)?\s+[0-9a-f]{64}$/i.test(update.message.text.trim())) {
              await tg("sendMessage", { chat_id: chatId, text: "Account links can only be used in a private chat with this bot." });
              if (retrySafe) {
                const redacted = { ...update, message: { ...update.message, text: "/start [link token redacted]" } };
                await recordUpdate({ update_id: update.update_id, chat_id: chatId, text: redacted.message.text, raw: redacted, first_name: from?.first_name ?? null, username: from?.username ?? null });
                await finishTelegramWebhookUpdate(update.update_id, true);
              }
              return Response.json({ ok: true });
            }
            await onText(chatId, from?.first_name ?? "there", update.message.text, retrySafe ? update.update_id : undefined, update.message.message_id);
          }
          if (hasDb()) {
            try {
              const linkedAccount = await getTelegramAccount(chatId);
              if (linkedAccount) await dispatchTelegramNotifications(linkedAccount.userId);
            } catch {
              console.warn("Telegram notice delivery is unavailable.");
            }
            if (retrySafe) {
              const redacted = update.message?.text && /^\/start(?:@\w+)?\s+[0-9a-f]{64}$/i.test(update.message.text.trim());
              const safeUpdate = redacted && update.message ? { ...update, message: { ...update.message, text: "/start [link token redacted]" } } : update;
              await recordUpdate({ update_id: update.update_id, chat_id: chatId, text: safeUpdate.message?.text ?? safeUpdate.callback_query?.data ?? null, raw: safeUpdate, first_name: from?.first_name ?? null, username: from?.username ?? null });
              await finishTelegramWebhookUpdate(update.update_id, true);
            }
          }
        } catch (e) {
          console.error("Telegram update handling failed.", e);
          if (retrySafe) {
            try { await finishTelegramWebhookUpdate(update.update_id, false); } catch { console.warn("Could not release the Telegram retry lock."); }
          }
          return new Response("Temporarily unavailable", { status: 503 });
        }
        return Response.json({ ok: true });
      },
    },
  },
});
