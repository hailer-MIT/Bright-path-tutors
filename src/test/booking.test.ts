import { describe, expect, it } from "vitest";
import { lessonRequestSchema } from "@/lib/booking.functions";
import { renderNotification } from "@/lib/notify.server";

const valid = {
  tutorSlug: "t1",
  tutorName: "Dawit Mekonnen",
  requesterName: "Selam Tesfaye",
  email: "Selam@Example.com",
  subject: "Mathematics",
};

const adminPayload = {
  reference: "LR-1A2B3C4D",
  tutorName: "Dawit Mekonnen",
  subject: "Mathematics",
  level: "Grade 10",
  days: "Mon, Wed",
  timeBand: "evening",
  timezone: "Africa/Addis_Ababa",
  requesterName: "Selam Tesfaye",
  studentName: "Nahom",
  ageBand: "13–17",
  email: "selam@example.com",
  phone: "+251911000000",
  notes: "Needs help before the national exam.",
  locale: "en",
};

describe("lesson request form contract", () => {
  it("normalises the email and fills safe defaults", () => {
    const parsed = lessonRequestSchema.parse(valid);
    expect(parsed.email).toBe("selam@example.com");
    expect(parsed.days).toEqual([]);
    expect(parsed.timeBand).toBe("flexible");
    expect(parsed.timezone).toBe("Africa/Addis_Ababa");
    expect(parsed.locale).toBe("en");
    expect(parsed.source).toBe("site");
  });

  it("rejects an invalid email instead of storing a lead nobody can answer", () => {
    expect(() => lessonRequestSchema.parse({ ...valid, email: "selam@" })).toThrow(/email/i);
  });

  it("rejects an unknown weekday, so the admin queue never shows nonsense", () => {
    expect(() => lessonRequestSchema.parse({ ...valid, days: ["Funday"] })).toThrow();
  });

  it("caps free text so a bot cannot store a megabyte per field", () => {
    expect(() => lessonRequestSchema.parse({ ...valid, notes: "x".repeat(2001) })).toThrow();
    expect(() => lessonRequestSchema.parse({ ...valid, subject: "x".repeat(81) })).toThrow();
  });

  it("rejects a filled honeypot field", () => {
    expect(() => lessonRequestSchema.parse({ ...valid, company: "spam" })).toThrow();
  });

  it("requires a name and a subject", () => {
    expect(() => lessonRequestSchema.parse({ ...valid, requesterName: "" })).toThrow();
    expect(() => lessonRequestSchema.parse({ ...valid, subject: "" })).toThrow();
  });
});

describe("lesson request notifications", () => {
  it("tells admins who, what, when and how to reach the family", () => {
    const { subject, text } = renderNotification("booking_request_admin", adminPayload);
    expect(subject).toContain("LR-1A2B3C4D");
    expect(subject).toContain("Mathematics");
    expect(text).toContain("Dawit Mekonnen");
    expect(text).toContain("Mon, Wed");
    expect(text).toContain("Grade 10");
    expect(text).toContain("selam@example.com");
    expect(text).toContain("+251911000000");
    expect(text).toContain("/admin?section=lesson-requests");
    expect(text).toContain("Do not forward");
  });

  it("says when the visitor left notes blank instead of ending on an empty line", () => {
    const { text } = renderNotification("booking_request_admin", { ...adminPayload, notes: "", tutorName: "" });
    expect(text).toContain("any available tutor");
    expect(text).toContain("(no extra notes)");
  });

  it("confirms to the family in the language they used", () => {
    const english = renderNotification("booking_received_visitor", adminPayload);
    expect(english.subject).toContain("LR-1A2B3C4D");
    expect(english.subject).toContain("We received");
    expect(english.text).toContain("Selam Tesfaye");
    expect(english.text).toContain("ሰላም");

    const amharic = renderNotification("booking_received_visitor", { ...adminPayload, locale: "am" });
    expect(amharic.subject).toContain("የትምህርት ጥያቄዎ");
    expect(amharic.text).toContain("LR-1A2B3C4D");
  });

  it("strips control characters injected through the notes field", () => {
    const { text } = renderNotification("booking_request_admin", { ...adminPayload, notes: "hi\u0000\u001b[31m" });
    expect(text).not.toContain("\u0000");
    expect(text).not.toContain("\u001b");
  });
});
