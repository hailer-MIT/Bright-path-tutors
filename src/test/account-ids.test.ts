import { afterEach, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllEnvs());

// database/004-accounts.sql gives bpt_* id columns no default, so the app must supply UUIDs.
it("generates account record ids in the app instead of relying on database defaults", async () => {
  vi.stubEnv("BETTER_AUTH_SECRET", "a".repeat(44));
  vi.stubEnv("BETTER_AUTH_URL", "https://raeytutors.com");
  vi.stubEnv("DATABASE_URL", "postgresql://u:p@example.invalid/db");
  vi.stubEnv("AUTH_EMAIL_PROVIDER", "agentcourier");
  vi.stubEnv("AUTH_EMAIL_FROM", "accounts@example.com");
  vi.stubEnv("AGENTCOURIER_API_KEY", "test");
  const { createAccounts } = await import("@/lib/accounts.server");
  const generateId = createAccounts().options.advanced?.database?.generateId;
  expect(typeof generateId).toBe("function");
  const id = (generateId as (o: { model: string }) => string)({ model: "user" });
  expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

it("rate-limits sign-in per visitor using Cloudflare's client IP header", async () => {
  vi.stubEnv("BETTER_AUTH_SECRET", "a".repeat(44));
  vi.stubEnv("BETTER_AUTH_URL", "https://raeytutors.com");
  vi.stubEnv("DATABASE_URL", "postgresql://u:p@example.invalid/db");
  vi.stubEnv("AUTH_EMAIL_PROVIDER", "agentcourier");
  vi.stubEnv("AUTH_EMAIL_FROM", "accounts@example.com");
  vi.stubEnv("AGENTCOURIER_API_KEY", "test");
  const { createAccounts } = await import("@/lib/accounts.server");
  expect(createAccounts().options.advanced?.ipAddress?.ipAddressHeaders?.[0]).toBe("cf-connecting-ip");
});
