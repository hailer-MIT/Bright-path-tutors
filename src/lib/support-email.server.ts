// Inbound email replies. Provider-agnostic: any forwarder/webhook that signs the raw
// body with AUTH_EMAIL_INBOUND_SECRET can append to a ticket thread.

/** Ticket references look like RT-1A2B3C4D and are matched from the subject line. */
export function matchTicketReference(subject: string): string | null {
  const match = /RT-[A-Z0-9]{8}\b/.exec(subject.toUpperCase());
  return match ? match[0] : null;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time-ish comparison of the hex HMAC provided by the mail provider. */
export async function verifyInboundSignature(secret: string, rawBody: string, signature: string): Promise<boolean> {
  const provided = signature.trim().toLowerCase().replace(/^sha256=/, "");
  if (!/^[0-9a-f]{64}$/.test(provided)) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = toHex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody)));
  if (expected.length !== provided.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) diff |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  return diff === 0;
}

/** Strips quoted reply chains so the admin thread does not grow duplicates. */
export function stripQuotedReply(text: string): string {
  const cut = text.search(/^On .+ wrote:$/m) >= 0 ? text.search(/^On .+ wrote:$/m) : text.search(/^-----Original Message-----$/m);
  const body = cut > 0 ? text.slice(0, cut) : text;
  return body.replace(/\r\n/g, "\n").trim().slice(0, 4000);
}
