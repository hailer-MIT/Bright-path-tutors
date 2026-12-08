// Shared abuse guards for the public, unauthenticated forms.
// Visitors are never identified: only a salted hash of the connection IP is stored,
// and only to rate-limit repeated submissions.

export function clientIp(headers: Headers): string {
  const forwarded = headers.get("cf-connecting-ip") ?? headers.get("x-forwarded-for") ?? "";
  return forwarded.split(",")[0]?.trim() ?? "";
}

export async function hashIp(ip: string): Promise<string> {
  const salt = process.env["CONTACT_IP_SALT"] ?? process.env["BETTER_AUTH_SECRET"] ?? "raey-tutors-public-forms";
  const data = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

const THROTTLED_TABLES = ["bpt_support_tickets", "bpt_lesson_requests"] as const;
type ThrottledTable = typeof THROTTLED_TABLES[number];

/** Counts submissions from one hashed IP in the last hour. Table names are whitelisted. */
export async function recentSubmissions(table: ThrottledTable, ipHash: string): Promise<number> {
  if (!THROTTLED_TABLES.includes(table)) throw new Error("Unsupported throttle table.");
  const { accountSql } = await import("./account-db.server");
  const result = await accountSql(
    `select count(*)::int as n from public.${table} where ip_hash=$1 and created_at > now() - interval '1 hour'`,
    [ipHash],
  );
  return Number(result.rows[0]?.["n"] ?? 0);
}

export const THROTTLE_LIMIT = 5;
export const THROTTLE_MESSAGE = "Too many messages from this connection. Please try again in an hour, or message us on Telegram.";
