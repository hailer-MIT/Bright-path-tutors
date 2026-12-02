// Storage layer: Neon (DATABASE_URL, used on Cloudflare/Render) or the Lovable Cloud database (preview).
// Always parameterized SQL. Without either, the app runs in static demo mode.

export type DbKind = "neon" | "cloud" | "none";

export function dbKind(): DbKind {
  if (process.env["DATABASE_URL"]) return "neon";
  if (process.env["SUPABASE_URL"] && process.env["SUPABASE_SERVICE_ROLE_KEY"]) return "cloud";
  return "none";
}

async function sql(query: string, params: unknown[] = []): Promise<Record<string, unknown>[]> {
  const { neon } = await import("@neondatabase/serverless");
  const run = neon(process.env["DATABASE_URL"] as string);
  return (await run.query(query, params)) as Record<string, unknown>[];
}

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export type ApplicationInput = {
  full_name: string;
  phone: string;
  telegram: string;
  subjects: string[];
  years_experience: number;
  bio: string;
  references_text: string;
  email: string;
  gender: string;
  kebele: string;
  woreda: string;
  zone: string;
  region: string;
  documents: { kind: string; key: string; name: string; size: number; type: string }[];
};

export async function insertApplication(a: ApplicationInput) {
  if (dbKind() === "neon") {
    await sql(
      "insert into tutor_applications (full_name, phone, telegram, subjects, years_experience, bio, references_text, email, gender, kebele, woreda, zone, region, documents) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)",
      [a.full_name, a.phone, a.telegram, a.subjects, a.years_experience, a.bio, a.references_text, a.email, a.gender, a.kebele, a.woreda, a.zone, a.region, JSON.stringify(a.documents)],
    );
    return;
  }
  const { error } = await (await admin()).from("tutor_applications").insert(a);
  if (error) throw new Error(error.message);
}

/** Records an incoming Telegram update. Returns false when it was already processed. */
export async function recordUpdate(u: {
  update_id: number;
  chat_id: number;
  text: string | null;
  raw: unknown;
  first_name: string | null;
  username: string | null;
}): Promise<boolean> {
  if (dbKind() === "neon") {
    const rows = await sql(
      "insert into telegram_messages (update_id, chat_id, text, raw_update) values ($1,$2,$3,$4) on conflict (update_id) do nothing returning update_id",
      [u.update_id, u.chat_id, u.text, JSON.stringify(u.raw)],
    );
    if (rows.length === 0) return false;
    await sql(
      "insert into telegram_chats (chat_id, first_name, username, last_seen_at) values ($1,$2,$3,now()) on conflict (chat_id) do update set first_name = excluded.first_name, username = excluded.username, last_seen_at = now()",
      [u.chat_id, u.first_name, u.username],
    );
    return true;
  }
  const db = await admin();
  const { error } = await db.from("telegram_messages").insert({
    update_id: u.update_id,
    chat_id: u.chat_id,
    text: u.text,
    raw_update: u.raw as never,
  });
  if (error) {
    if (error.code === "23505") return false;
    throw new Error(error.message);
  }
  await db.from("telegram_chats").upsert({
    chat_id: u.chat_id,
    first_name: u.first_name,
    username: u.username,
    last_seen_at: new Date().toISOString(),
  });
  return true;
}

export async function setPendingAction(chatId: number, action: string | null) {
  if (dbKind() === "neon") {
    await sql("update telegram_chats set pending_action = $2 where chat_id = $1", [chatId, action]);
    return;
  }
  await (await admin()).from("telegram_chats").update({ pending_action: action }).eq("chat_id", chatId);
}

export async function getPendingAction(chatId: number): Promise<string | null> {
  if (dbKind() === "neon") {
    const rows = await sql("select pending_action from telegram_chats where chat_id = $1", [chatId]);
    return (rows[0]?.["pending_action"] as string | null) ?? null;
  }
  const { data } = await (await admin()).from("telegram_chats").select("pending_action").eq("chat_id", chatId).maybeSingle();
  return data?.pending_action ?? null;
}

export async function insertBotRequest(chatId: number, kind: string, body: string) {
  if (dbKind() === "neon") {
    await sql("insert into bot_requests (chat_id, kind, body) values ($1,$2,$3)", [chatId, kind, body]);
    return;
  }
  await (await admin()).from("bot_requests").insert({ chat_id: chatId, kind, body });
}

export type TelegramAccount = { userId: string; name: string; roles: string[]; language: "en" | "am" };
async function telegramAccountSql(query: string, params: unknown[] = []) {
  const { accountDbConfigured, accountSql } = await import("./account-db.server");
  if (!accountDbConfigured()) throw new Error("Account database is not configured for Telegram linking.");
  return accountSql(query, params);
}
export async function createTelegramLinkToken(userId: string, tokenHash: string, expiresAt: string) {
  await telegramAccountSql("insert into public.bpt_telegram_link_tokens(user_id,token_hash,expires_at) values ($1,$2,$3)", [userId, tokenHash, expiresAt]);
}
export async function consumeTelegramLinkToken(tokenHash: string, chatId: number, firstName: string | null, username: string | null): Promise<boolean> {
  const result = await telegramAccountSql("select public.consume_telegram_link($1,$2,$3,$4) as linked", [tokenHash, chatId, firstName, username]);
  return result.rows[0]?.["linked"] === true;
}
export async function getTelegramAccount(chatId: number): Promise<TelegramAccount | null> {
  const { rows } = await telegramAccountSql("select * from public.telegram_account_for_chat($1)", [chatId]);
  const r = rows[0];
  if (!r) return null;
  return { userId: String(r["user_id"]), name: String(r["name"] ?? "there"), roles: Array.isArray(r["roles"]) ? r["roles"].map(String) : [], language: r["language"] === "am" ? "am" : "en" };
}
export async function getTelegramClasses(chatId: number, kind: "sessions" | "report"): Promise<Record<string, unknown>[]> {
  const { rows } = await telegramAccountSql("select * from public.telegram_classes_for_chat($1,$2)", [chatId, kind]);
  return rows;
}
export async function getTelegramLinkStatus(userId: string) {
  const { rows } = await telegramAccountSql("select * from public.telegram_link_status_for_user($1)", [userId]);
  const r = rows[0];
  return r ? { linked: true, username: r["username"] ? String(r["username"]) : "", linkedAt: String(r["linked_at"]) } : { linked: false as const, username: "", linkedAt: "" };
}
export async function revokeTelegramAccountLink(userId: string): Promise<boolean> {
  const { rows } = await telegramAccountSql("select public.revoke_telegram_account_link($1) as revoked", [userId]);
  return rows[0]?.["revoked"] === true;
}
export async function enqueueTelegramNotification(input: { userId: string; event: string; english: string; amharic: string; dedupeKey: string }) {
  const result = await telegramAccountSql(
    "insert into public.bpt_telegram_notification_outbox(user_id,event_type,message_en,message_am,dedupe_key) values($1,$2,$3,$4,$5) on conflict(user_id,dedupe_key) do nothing returning id",
    [input.userId, input.event, input.english.slice(0, 2000), input.amharic.slice(0, 2000), input.dedupeKey],
  );
  return result.rows.length > 0;
}
export async function getLinkedTelegramChatId(userId: string): Promise<number | null> {
  const result = await telegramAccountSql("select chat_id from public.bpt_telegram_account_links where user_id=$1 and revoked_at is null limit 1", [userId]);
  const value = result.rows[0]?.["chat_id"];
  return value == null ? null : Number(value);
}
export async function claimTelegramNotifications(userId: string) {
  const result = await telegramAccountSql(
    `with due as (select id from public.bpt_telegram_notification_outbox where user_id=$1 and delivered_at is null and attempts<5 and next_attempt_at<=now() and (locked_until is null or locked_until<now()) order by created_at limit 10 for update skip locked),
     claimed as (update public.bpt_telegram_notification_outbox o set attempts=o.attempts+1,locked_until=now()+interval '2 minutes' from due where o.id=due.id returning o.id,o.event_type,o.message_en,o.message_am)
     select c.*,case when p.preferences->>'language'='am' then 'am' else 'en' end as language from claimed c cross join public.bpt_profiles p where p.user_id=$1`,
    [userId],
  );
  return result.rows.map((r) => ({ id: String(r["id"]), event: String(r["event_type"]), message: String(r[r["language"] === "am" ? "message_am" : "message_en"]) }));
}
export async function finishTelegramNotification(id: string, delivered: boolean) {
  if (delivered) {
    await telegramAccountSql("update public.bpt_telegram_notification_outbox set delivered_at=now(),locked_until=null,last_error=null where id=$1 and delivered_at is null", [id]);
    return;
  }
  await telegramAccountSql("update public.bpt_telegram_notification_outbox set next_attempt_at=now()+make_interval(mins=>least(60,power(2,attempts)::integer)),locked_until=null,last_error='delivery failed' where id=$1 and delivered_at is null", [id]);
}

/** Health probe: true when the database answers. Never returns details. */
export async function pingDb(): Promise<boolean> {
  try {
    if (dbKind() === "neon") {
      await sql("select 1");
      return true;
    }
    if (dbKind() === "cloud") {
      const { error } = await (await admin()).from("bot_requests").select("id").limit(1);
      return !error;
    }
    return false;
  } catch {
    return false;
  }
}
