export const accountRoles = ["parent", "student", "tutor", "admin"] as const;

export function isAtLeast13InAddis(dateOfBirth: string, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return false;
  const parsed = new Date(`${dateOfBirth}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== dateOfBirth) return false;
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Addis_Ababa", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const p = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const year = Number(p["year"]) - 13;
  const month = Number(p["month"]);
  const day = Math.min(Number(p["day"]), new Date(Date.UTC(year, month, 0)).getUTCDate());
  const cutoff = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return dateOfBirth <= cutoff;
}
export type AccountRole = (typeof accountRoles)[number];
export function assertVerified(user: { emailVerified: boolean } | null | undefined) {
  if (!user?.emailVerified) throw new Error("Sign in with a confirmed email to continue.");
}
export function assertAdmin(roles: readonly string[]) {
  if (!roles.includes("admin")) throw new Error("Administrator access required.");
}
export function safeAccountRedirect(value: unknown): "/account" | "/admin" | "/student" | "/tutor" | "/apply" {
  return value === "/admin" || value === "/student" || value === "/tutor" || value === "/apply" ? value : "/account";
}
