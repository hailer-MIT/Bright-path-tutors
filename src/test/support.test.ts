import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { adminEmailRecipients, adminTelegramChats, renderNotification } from "@/lib/notify.server";
import { matchTicketReference, stripQuotedReply, verifyInboundSignature } from "@/lib/support-email.server";

afterEach(() => vi.unstubAllEnvs());

const ticketPayload = {
  reference: "RT-1A2B3C4D",
  name: "Selam Tesfaye",
  email: "selam@example.com",
  phone: "+251911000000",
  subject: "Cost of grade 10 maths",
  message: "Hello, how much is a month of grade 10 maths?",
  locale: "en",
  source: "contact",
};

describe("admin alerts", () => {
  it("puts the ticket reference in the subject so it can be found later", () => {
    const { subject, text } = renderNotification("support_ticket_admin", ticketPayload);
    expect(subject).toContain("RT-1A2B3C4D");
    expect(subject).toContain("Cost of grade 10 maths");
    expect(text).toContain("selam@example.com");
    expect(text).toContain("how much is a month");
    expect(text).toContain("/admin?section=support");
  });

  it("never lets a payload inject control characters into an email", () => {
    const { text } = renderNotification("support_ticket_admin", { ...ticketPayload, name: "Bad\u0000Name\u001b[31m" });
    expect(text).not.toContain("\u0000");
    expect(text).not.toContain("\u001b");
  });

  it("refuses unknown templates instead of sending a blank message", () => {
    expect(() => renderNotification("nope", ticketPayload)).toThrow(/Unknown notification template/);
  });

  it("replies to the visitor bilingually with their reference", () => {
    const { subject, text } = renderNotification("support_reply_visitor", { ...ticketPayload, message: "A month is 1,500 ETB." });
    expect(subject).toContain("RT-1A2B3C4D");
    expect(text).toContain("A month is 1,500 ETB.");
    expect(text).toContain("ማጣቀሻ");
  });
});

describe("admin recipients", () => {
  it("uses the configured list, lowercased and de-duplicated", async () => {
    vi.stubEnv("ADMIN_NOTIFY_EMAILS", " Support@RaeyTutors.com, ops@raeytutors.com ,support@raeytutors.com");
    expect(await adminEmailRecipients()).toEqual(["support@raeytutors.com", "ops@raeytutors.com"]);
  });

  it("falls back to the verified sender so an alert is never silently dropped", async () => {
    vi.stubEnv("ADMIN_NOTIFY_EMAILS", "");
    vi.stubEnv("AUTH_EMAIL_FROM", "accounts@raeytutors.com");
    expect(await adminEmailRecipients()).toEqual(["accounts@raeytutors.com"]);
  });

  it("ignores malformed addresses", async () => {
    vi.stubEnv("ADMIN_NOTIFY_EMAILS", "not-an-email, ,@x");
    vi.stubEnv("AUTH_EMAIL_FROM", "");
    expect(await adminEmailRecipients()).toEqual([]);
  });

  it("accepts only numeric Telegram chat ids", () => {
    vi.stubEnv("TELEGRAM_ADMIN_CHAT_IDS", "123456789, @someone, -100200300");
    expect(adminTelegramChats()).toEqual(["123456789", "-100200300"]);
  });
});

describe("inbound email", () => {
  const secret = "test-inbound-secret";

  it("finds the ticket reference anywhere in the subject", () => {
    expect(matchTicketReference("Re: [RT-1A2B3C4D] Cost of grade 10 maths")).toBe("RT-1A2B3C4D");
    expect(matchTicketReference("re: rt-1a2b3c4d")).toBe("RT-1A2B3C4D");
    expect(matchTicketReference("Hello there")).toBeNull();
  });

  it("verifies a correct HMAC and rejects everything else", async () => {
    const body = JSON.stringify({ from: "a@b.com", subject: "Re: [RT-1A2B3C4D]", text: "Thanks" });
    const good = createHmac("sha256", secret).update(body).digest("hex");
    await expect(verifyInboundSignature(secret, body, good)).resolves.toBe(true);
    await expect(verifyInboundSignature(secret, body, `sha256=${good}`)).resolves.toBe(true);
    await expect(verifyInboundSignature(secret, body, good.replace(/.$/, "0"))).resolves.toBe(false);
    await expect(verifyInboundSignature(secret, body, "")).resolves.toBe(false);
    await expect(verifyInboundSignature("other-secret", body, good)).resolves.toBe(false);
  });

  it("drops quoted history from the reply body", () => {
    const text = "Thanks, that works for us.\n\nOn Mon, Dec 8, 2026 at 4:05 PM Raey Tutors wrote:\n> original message";
    expect(stripQuotedReply(text)).toBe("Thanks, that works for us.");
  });
});
