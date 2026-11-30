import { afterEach, describe, expect, it } from "vitest";
import {
  MIN_SECRET_LENGTH,
  accountsConfigured,
  createAccounts,
  readAccount,
  requireAccount,
  validAccountBaseURL,
  validAccountSecret,
} from "@/lib/accounts.server";

const VALID_SECRET = "x".repeat(MIN_SECRET_LENGTH);

function useAccountEnv(overrides: Record<string, string | undefined>) {
  const keys = ["BETTER_AUTH_SECRET", "BETTER_AUTH_URL", "DATABASE_URL", "AUTH_EMAIL_PROVIDER", "AUTH_EMAIL_FROM", "AGENTCOURIER_API_KEY", "NEON_API_KEY", "LOVABLE_API_KEY", "RESEND_API_KEY", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"];
  const saved: Record<string, string | undefined> = {};
  for (const key of keys) {
    saved[key] = process.env[key];
    if (overrides[key] === undefined) delete process.env[key];
    else process.env[key] = overrides[key];
  }
  return () => {
    for (const key of keys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  };
}

/** Every part the gate needs, valid. */
const READY = {
  BETTER_AUTH_SECRET: VALID_SECRET,
  BETTER_AUTH_URL: "https://bright-path-tutors-normal.example.workers.dev",
  DATABASE_URL: "postgresql://user:pass@host-pooler.example/neondb?sslmode=require",
  AUTH_EMAIL_PROVIDER: "agentcourier",
  AUTH_EMAIL_FROM: "accounts@example.test",
  AGENTCOURIER_API_KEY: "om_test_key",
};

describe("Account setup gate", () => {
  let restore: (() => void) | undefined;
  afterEach(() => { restore?.(); restore = undefined; });

  it("accepts only a secret of the minimum length", () => {
    expect(validAccountSecret(VALID_SECRET)).toBe(true);
    expect(validAccountSecret("x".repeat(MIN_SECRET_LENGTH - 1))).toBe(false);
    expect(validAccountSecret("Hai-betterauth1")).toBe(false);
    expect(validAccountSecret("")).toBe(false);
    expect(validAccountSecret(undefined)).toBe(false);
  });

  it("accepts only an absolute http(s) base URL", () => {
    expect(validAccountBaseURL("https://app.example")).toBe(true);
    expect(validAccountBaseURL("http://localhost:8080")).toBe(true);
    expect(validAccountBaseURL("app.example")).toBe(false);
    expect(validAccountBaseURL("ftp://app.example")).toBe(false);
    expect(validAccountBaseURL("")).toBe(false);
    expect(validAccountBaseURL(undefined)).toBe(false);
  });

  it("reads a too-short secret as not configured instead of a broken setup", () => {
    restore = useAccountEnv({ ...READY, BETTER_AUTH_SECRET: "Hai-betterauth1" });
    expect(accountsConfigured()).toBe(false);
    expect(() => createAccounts()).toThrow();
  });

  it("reads a malformed base URL as not configured", () => {
    restore = useAccountEnv({ ...READY, BETTER_AUTH_URL: "bright-path-tutors-normal.example.workers.dev" });
    expect(accountsConfigured()).toBe(false);
  });

  it("stays closed while the account database or email sender is missing", () => {
    restore = useAccountEnv({ ...READY, DATABASE_URL: undefined });
    expect(accountsConfigured()).toBe(false);
    restore();
    restore = useAccountEnv({ ...READY, AGENTCOURIER_API_KEY: undefined });
    expect(accountsConfigured()).toBe(false);
  });

  it("opens only when every part is valid", () => {
    restore = useAccountEnv(READY);
    expect(accountsConfigured()).toBe(true);
  });

  it("reports signed out rather than failing when setup is incomplete", async () => {
    restore = useAccountEnv({ ...READY, BETTER_AUTH_SECRET: "short" });
    await expect(readAccount(new Headers())).resolves.toBeNull();
    await expect(requireAccount(new Headers())).rejects.toThrow();
    await expect(requireAccount(new Headers(), true)).rejects.toThrow();
  });
});
