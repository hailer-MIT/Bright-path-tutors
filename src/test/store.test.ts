import { afterEach, describe, expect, it, vi } from "vitest";
import { dbKind, describeDatabaseError } from "@/lib/store.server";

afterEach(() => vi.unstubAllEnvs());

describe("database choice", () => {
  it("uses Neon when DATABASE_URL is set, even if the Cloud database is also configured", () => {
    vi.stubEnv("DATABASE_URL", "postgres://x");
    vi.stubEnv("SUPABASE_URL", "https://x");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "k");
    expect(dbKind()).toBe("neon");
  });
  it("uses the Cloud database when only it is configured", () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("SUPABASE_URL", "https://x");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "k");
    expect(dbKind()).toBe("cloud");
  });
  it("falls back to demo mode with no database", () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(dbKind()).toBe("none");
  });
});

describe("safe database diagnostics", () => {
  it("reports a SQLSTATE without exposing the database error message", () => {
    const error = new Error("password authentication failed for a private user") as Error & { code: string };
    error.name = "NeonDbError";
    error.code = "28P01";
    const info = describeDatabaseError(error);
    expect(info).toEqual({ name: "NeonDbError", kind: "database", code: "28P01" });
    expect(JSON.stringify(info)).not.toContain("private user");
  });

  it("reports only an HTTP status, never the response body", () => {
    const error = new Error("Server error (HTTP status 403): private response details");
    const info = describeDatabaseError(error);
    expect(info).toEqual({ name: "Error", kind: "http", httpStatus: 403 });
    expect(JSON.stringify(info)).not.toContain("private response details");
  });

  it("never includes a malformed connection string in diagnostics", () => {
    const error = new Error(
      "Database connection string provided to neon() is not a valid URL (connection string: postgresql://private)",
    );
    const info = describeDatabaseError(error);
    expect(info).toEqual({ name: "Error", kind: "invalid-connection-string" });
    expect(JSON.stringify(info)).not.toContain("postgresql://private");
  });
});
