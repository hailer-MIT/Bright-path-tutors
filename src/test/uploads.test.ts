import { describe, expect, it } from "vitest";
import { checkUpload } from "@/lib/uploads.server";
describe("tutor document uploads", () => {
  it("accepts a PDF up to 5 MB", () => expect(checkUpload({ size: 5 * 1024 * 1024, type: "application/pdf" })).toBeNull());
  it("rejects files over 5 MB", () => expect(checkUpload({ size: 5 * 1024 * 1024 + 1, type: "image/png" })).not.toBeNull());
  it("rejects other file types", () => expect(checkUpload({ size: 100, type: "application/zip" })).not.toBeNull());
});
