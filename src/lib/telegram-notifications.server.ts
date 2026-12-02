import { tg } from "./telegram.server";
import { claimTelegramNotifications, finishTelegramNotification, getLinkedTelegramChatId } from "./store.server";

/** Deliver up to ten due notices. Failed sends are retried with bounded backoff on a later trigger. */
export async function dispatchTelegramNotifications(userId: string) {
  const chatId = await getLinkedTelegramChatId(userId);
  if (chatId == null) return;
  const notices = await claimTelegramNotifications(userId);
  for (const notice of notices) {
    try {
      await tg("sendMessage", { chat_id: chatId, text: notice.message });
      await finishTelegramNotification(notice.id, true);
    } catch {
      await finishTelegramNotification(notice.id, false);
      console.warn("Telegram notice delivery failed; it was queued for retry.");
    }
  }
}
