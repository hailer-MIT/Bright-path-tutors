import { betterAuth } from "better-auth";
import { kyselyAdapter } from "@better-auth/kysely-adapter";
import { accountDbConfigured, accountSql, createAccountDatabase } from "./account-db.server";
import { assertAdmin, assertVerified } from "./account-policy";
import { accountEmailConfigured, sendAccountEmail } from "./account-email.server";

/** Better Auth rejects a shorter secret at runtime; the gate must agree with it. */
export const MIN_SECRET_LENGTH = 32;

export function validAccountSecret(value: string | undefined): value is string {
  return Boolean(value && value.length >= MIN_SECRET_LENGTH);
}

/** The base URL decides the cookie origin and the callback host, so it must be an absolute http(s) URL. */
export function validAccountBaseURL(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * True only when every part of account sign-in is usable.
 * A present-but-invalid value (short secret, malformed URL) reads as "not configured"
 * so public pages show the setup notice instead of failing.
 */
export function accountsConfigured() {
  return Boolean(
    validAccountSecret(process.env["BETTER_AUTH_SECRET"]) &&
      validAccountBaseURL(process.env["BETTER_AUTH_URL"]) &&
      accountDbConfigured() &&
      accountEmailConfigured(),
  );
}

export function createAccounts() {
  if (!accountsConfigured()) throw new Error("Account sign-in is awaiting owner setup.");
  const secret = process.env["BETTER_AUTH_SECRET"];
  const baseURL = process.env["BETTER_AUTH_URL"];
  if (!validAccountSecret(secret) || !validAccountBaseURL(baseURL)) throw new Error("Account sign-in is awaiting valid owner setup.");
  return betterAuth({
    secret, baseURL, basePath: "/api/public/auth", trustedOrigins: [baseURL],
    database: kyselyAdapter(createAccountDatabase(), { type: "postgres", transaction: false }),
    user: { modelName: "bpt_user", changeEmail: { enabled: false } },
    session: { modelName: "bpt_session", cookieCache: { enabled: false } },
    account: { modelName: "bpt_account" },
    verification: { modelName: "bpt_verification" },
    emailAndPassword: { enabled: true, requireEmailVerification: true, minPasswordLength: 12, maxPasswordLength: 128, autoSignIn: false, sendResetPassword: async ({ user, url }) => sendAccountEmail(user.email, url, true), revokeSessionsOnPasswordReset: true },
    emailVerification: { sendOnSignUp: true, sendOnSignIn: true, autoSignInAfterVerification: false, sendVerificationEmail: async ({ user, url }) => sendAccountEmail(user.email, url, false) },
    rateLimit: { enabled: true, storage: "database", modelName: "bpt_rate_limit", window: 60, max: 60, customRules: { "/sign-in/email": { window: 60, max: 5 }, "/sign-up/email": { window: 60, max: 3 }, "/request-password-reset": { window: 60, max: 3 } } },
    advanced: { useSecureCookies: baseURL.startsWith("https://"), database: { generateId: "uuid" }, defaultCookieAttributes: { httpOnly: true, sameSite: "lax", path: "/" } },
  });
}

/**
 * Reads the caller's account, or null when signed out.
 * A database or setup failure is reported as signed out: public pages keep rendering
 * and protected pages fall back to the sign-in redirect instead of returning a server error.
 */
export async function readAccount(headers: Headers) {
  if (!accountsConfigured()) return null;
  let session: Awaited<ReturnType<ReturnType<typeof createAccounts>["api"]["getSession"]>> | null = null;
  try {
    session = await createAccounts().api.getSession({ headers });
  } catch {
    // Never log the failure: auth lookups touch session tokens.
    return null;
  }
  if (!session) return null;
  let result: Awaited<ReturnType<typeof accountSql>>;
  try {
    result = await accountSql("select role from public.bpt_roles where user_id=$1 limit 10", [session.user.id]);
  } catch {
    return null;
  }
  return { user: { id: session.user.id, name: session.user.name, email: session.user.email, emailVerified: session.user.emailVerified }, roles: result.rows.map((r) => String(r["role"])) };
}
export async function requireAccount(headers: Headers, admin = false) {
  const account = await readAccount(headers);
  assertVerified(account?.user);
  if (!account) throw new Error("Sign in to continue.");
  if (admin) assertAdmin(account.roles);
  return account;
}
