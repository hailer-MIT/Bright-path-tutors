import { describe, expect, it } from "vitest";
import { tutorProfileDraftSchema } from "@/lib/tutor-profiles.functions";

describe("tutor profile draft contract", () => {
  const valid = {
    profileText: "I am a qualified mathematics tutor with 5 years of experience helping students prepare for national exams.",
    subjects: ["Mathematics"],
    gradeBand: "9–12",
    priceEtb: 450,
    bio: "AAU engineering graduate.",
  };

  it("accepts a complete tutor-written draft", () => {
    const parsed = tutorProfileDraftSchema.parse(valid);
    expect(parsed.profileText).toBe(valid.profileText);
    expect(parsed.subjects).toEqual(["Mathematics"]);
    expect(parsed.gradeBand).toBe("9–12");
    expect(parsed.priceEtb).toBe(450);
    expect(parsed.bio).toBe("AAU engineering graduate.");
  });

  it("rejects profile text that is too short (must be 10+ chars)", () => {
    expect(() => tutorProfileDraftSchema.parse({ ...valid, profileText: "short" })).toThrow();
  });

  it("rejects profile text that is too long (max 3000 chars)", () => {
    expect(() => tutorProfileDraftSchema.parse({ ...valid, profileText: "x".repeat(3001) })).toThrow();
  });

  it("rejects more than 10 subjects", () => {
    expect(() => tutorProfileDraftSchema.parse({ ...valid, subjects: Array(11).fill("x") })).toThrow();
  });

  it("rejects an invalid grade band", () => {
    expect(() => tutorProfileDraftSchema.parse({ ...valid, gradeBand: "university" as any })).toThrow();
  });

  it("rejects a negative or excessive hourly rate", () => {
    expect(() => tutorProfileDraftSchema.parse({ ...valid, priceEtb: -1 })).toThrow();
    expect(() => tutorProfileDraftSchema.parse({ ...valid, priceEtb: 100001 })).toThrow();
  });

  it("rejects a bio longer than 500 chars", () => {
    expect(() => tutorProfileDraftSchema.parse({ ...valid, bio: "x".repeat(501) })).toThrow();
  });

  it("fills safe defaults for optional fields", () => {
    const parsed = tutorProfileDraftSchema.parse({ profileText: valid.profileText });
    expect(parsed.subjects).toEqual([]);
    expect(parsed.gradeBand).toBeUndefined();
    expect(parsed.priceEtb).toBeUndefined();
    expect(parsed.bio).toBe("");
  });
});
