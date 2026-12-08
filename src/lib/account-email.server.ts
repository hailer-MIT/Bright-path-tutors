/** Fixed provider endpoints; credentials and confirmation links remain server-only. */
export function accountEmailConfigured() {
  if (!process.env["AUTH_EMAIL_FROM"]) return false;
  const provider = process.env["AUTH_EMAIL_PROVIDER"] ?? "resend";
  if (provider === "agentcourier") return Boolean(process.env["AGENTCOURIER_API_KEY"]);
  if (provider === "resend") return Boolean(process.env["RESEND_API_KEY"] && process.env["LOVABLE_API_KEY"]);
  return false;
}

async function deliverAccountEmail(to: string, subject: string, text: string) {
  if (!accountEmailConfigured()) throw new Error("Account emails are not configured.");
  const provider = process.env["AUTH_EMAIL_PROVIDER"] ?? "resend";
  const from = process.env["AUTH_EMAIL_FROM"];
  const agentKey = process.env["AGENTCOURIER_API_KEY"];
  const resendKey = process.env["RESEND_API_KEY"];
  const gatewayKey = process.env["LOVABLE_API_KEY"];
  let response: Response;
  if (provider === "agentcourier" && agentKey) {
    response = await fetch("https://api.apimail.cc/v1/messages/send", {
      method: "POST",
      headers: { "X-API-Key": agentKey, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, body_text: text }),
    });
  } else if (provider === "resend" && resendKey && gatewayKey) {
    response = await fetch("https://connector-gateway.lovable.dev/resend/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${gatewayKey}`, "X-Connection-Api-Key": resendKey, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
  } else throw new Error("Account emails are not configured.");
  if (!response.ok) {
    // Provider bodies may echo reset URLs, addresses or credentials. Never log them.
    throw new Error(`Account email provider rejected the request (${response.status}). Check the sender domain and sending permissions.`);
  }
  const result: unknown = await response.json();
  if (provider === "agentcourier") {
    const status = result && typeof result === "object" && "status" in result ? result.status : undefined;
    if (status !== "queued" && status !== "sent") throw new Error("Account email was not accepted for delivery.");
  }
}

/** Generic transactional email on the same fixed, verified sender path. Never falls back to another provider. */
export async function sendPlainEmail(to: string, subject: string, text: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) throw new Error("Email recipient is invalid.");
  return deliverAccountEmail(to, subject, text);
}

export async function sendAccountEmail(to: string, url: string, reset: boolean) {
  const subject = reset ? "Reset your Raey Tutors password" : "Confirm your Raey Tutors email";
  const text = reset
    ? `Hello,\n\nWe received a request to reset the password for your Raey Tutors account.\n\nReset your password here (link expires soon):\n${url}\n\nIf you did not ask for this, you can ignore this email; your password stays the same.\n\nRaey Tutors · raeytutors.com`
    : `Welcome to Raey Tutors!\n\nPlease confirm your email address to activate your account:\n${url}\n\nIf you did not create an account, you can ignore this email.\n\nRaey Tutors · raeytutors.com`;
  return deliverAccountEmail(to, subject, text);
}

export async function sendFamilyInvitationEmail(to: string, parentName: string) {
  const safeName = parentName.replace(/[\r\n]/g, " ").trim().slice(0, 120) || "A Raey Tutors parent";
  const text = `${safeName} invited you to connect as a family member on Raey Tutors.\n\nTo review the invitation, sign in or create a Raey Tutors student account with this email address, then open Family and children in your account:\nhttps://raeytutors.com/auth\n\nIf you were not expecting this invitation, you can ignore this email.\n\n---\n${safeName} በRaey Tutors ላይ እንደ ቤተሰብ አባል እንዲገናኙ ጋብዘውዎታል። ግብዣውን ለማየት በዚህ ኢሜይል ወደ መለያዎ ይግቡ ወይም የተማሪ መለያ ይፍጠሩ።\n\nRaey Tutors · raeytutors.com`;
  return deliverAccountEmail(to, `${safeName} invited you to Raey Tutors`, text);
}
