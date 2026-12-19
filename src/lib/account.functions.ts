import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getAccountState = createServerFn({ method: "GET" }).handler(async () => {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { accountsConfigured, readAccount } = await import("./accounts.server");
  setResponseHeader("Cache-Control", "private, no-store");
  return { configured: accountsConfigured(), account: await readAccount(getRequest().headers) };
});
export const getPersonalAccount = createServerFn({ method: "GET" }).handler(async () => {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  const { accountSql } = await import("./account-db.server");
  const { getTelegramLinkStatus } = await import("./store.server");
  setResponseHeader("Cache-Control", "private, no-store");
  const account = await requireAccount(getRequest().headers);
  const profile = await accountSql("select display_name, photo_reference, preferences from public.bpt_profiles where user_id=$1 limit 1", [account.user.id]);
  const family = await accountSql("select r.id, u.name as student_name from public.bpt_family_relationships r join public.bpt_user u on u.id=r.student_id where r.parent_id=$1 and r.status='accepted' order by r.created_at desc limit 50", [account.user.id]);
  const children = account.roles.includes("parent") ? await accountSql("select id,name,grade,created_at from public.bpt_managed_children where parent_id=$1 and active=true order by created_at desc,id desc limit 50", [account.user.id]) : { rows: [] };
  const [invites, telegramLink] = await Promise.all([
    accountSql("select i.id,u.name as parent_name from public.bpt_family_invitations i join public.bpt_user u on u.id=i.parent_id where i.student_email=lower($1) and i.status='pending' and i.expires_at>now() order by i.created_at desc limit 50", [account.user.email]),
    getTelegramLinkStatus(account.user.id),
  ]);
  const p = profile.rows[0];
  const preferences = p?.["preferences"] as { language?: string } | undefined;
  return { account, profile: p ? { displayName: String(p["display_name"]), photoReference: p["photo_reference"] ? String(p["photo_reference"]) : null, language: preferences?.language === "am" ? "am" : "en" } : null,
    family: family.rows.map((r) => ({ id: String(r["id"]), studentName: String(r["student_name"]) })),
    children: children.rows.map((r) => ({ id: String(r["id"]), name: String(r["name"]), grade: Number(r["grade"]), createdAt: String(r["created_at"]) })),
    invites: invites.rows.map((r) => ({ id: String(r["id"]), parentName: String(r["parent_name"]) })), telegramLink };
});

export const createTelegramLink = createServerFn({ method: "POST" }).handler(async () => {
  const { getRequest } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  const { createTelegramLinkToken } = await import("./store.server");
  const { user } = await requireAccount(getRequest().headers);
  const username = (process.env["TELEGRAM_BOT_USERNAME"] ?? "").replace(/^@/, "");
  if (!/^[A-Za-z0-9_]{5,32}$/.test(username)) throw new Error("Telegram account linking is waiting for the bot username to be configured.");
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = Array.from(tokenBytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  await createTelegramLinkToken(user.id, tokenHash, new Date(Date.now() + 10 * 60_000).toISOString());
  return { url: `https://t.me/${username}?start=${token}`, expiresInMinutes: 10 };
});

export const revokeTelegramLink = createServerFn({ method: "POST" }).handler(async () => {
  const { getRequest } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  const { revokeTelegramAccountLink } = await import("./store.server");
  const { user } = await requireAccount(getRequest().headers);
  const revoked = await revokeTelegramAccountLink(user.id);
  return { ok: revoked };
});
export const createManagedChild = createServerFn({ method: "POST" })
  .validator((d) => z.object({ name: z.string().trim().min(2).max(120), grade: z.number().int().min(4).max(12), guardianConfirmed: z.boolean().refine((value) => value, "Parent/guardian confirmation is required.") }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server"); const { requireAccount } = await import("./accounts.server"); const { accountSql } = await import("./account-db.server");
    const account = await requireAccount(getRequest().headers);
    if (!account.roles.includes("parent")) throw new Error("Parent access required.");
    const result = await accountSql("insert into public.bpt_managed_children(parent_id,name,grade,guardian_attested_at) select $1,$2,$3,now() where (select count(*) from public.bpt_managed_children where parent_id=$1 and active=true)<10 returning id", [account.user.id, data.name, data.grade]);
    if (!result.rows.length) throw new Error("The family child limit has been reached.");
    return { ok: true };
  });
export const deactivateManagedChild = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server"); const { requireAccount } = await import("./accounts.server"); const { accountSql } = await import("./account-db.server");
    const account = await requireAccount(getRequest().headers);
    if (!account.roles.includes("parent")) throw new Error("Parent access required.");
    const result = await accountSql("update public.bpt_managed_children set active=false where id=$1 and parent_id=$2 and active=true returning id", [data.id, account.user.id]);
    if (!result.rows.length) throw new Error("Child record not found.");
    return { ok: true };
  });
export const savePersonalProfile = createServerFn({ method: "POST" })
  .validator((d) => z.object({ displayName: z.string().trim().min(2).max(120), language: z.enum(["en", "am"]) }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    const { user } = await requireAccount(getRequest().headers);
    await accountSql("update public.bpt_profiles set display_name=$2,preferences=jsonb_build_object('language',$3::text),updated_at=now() where user_id=$1 returning user_id", [user.id, data.displayName, data.language]);
    return { ok: true };
  });
export const inviteStudent = createServerFn({ method: "POST" })
  .validator((d) => z.object({ email: z.string().trim().email().max(254) }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    const account = await requireAccount(getRequest().headers);
    if (!account.roles.includes("parent")) throw new Error("Parent access required.");
    if (account.user.email.toLowerCase() === data.email.toLowerCase()) throw new Error("Choose another account.");
    const recipient = data.email.trim().toLowerCase();
    const result = await accountSql(
      `with saved as (
         insert into public.bpt_family_invitations(parent_id,student_email)
         select $1,$2 where (select count(*) from public.bpt_family_invitations where parent_id=$1 and created_at>now()-interval '1 day')<10
         on conflict(parent_id,student_email) do update set expires_at=now()+interval '7 days'
         where public.bpt_family_invitations.status='pending'
         returning id,expires_at
       ), queued as (
         insert into public.bpt_notification_deliveries(channel,recipient,template,payload,dedupe_key)
         select 'email',$2,'family_invitation',jsonb_build_object('parentName',$3),
           'family-invite:' || saved.id::text || ':' || md5(saved.expires_at::text)
         from saved
         on conflict (dedupe_key) where dedupe_key is not null do nothing
         returning id
       )
       select saved.id from saved join queued on true`,
      [account.user.id, recipient, account.user.name],
    );
    if (!result.rows.length) throw new Error("This invitation cannot be sent again or the daily invitation limit was reached.");
    return { ok: true, emailQueued: true };
  });
export const respondToFamilyInvite = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid(), accept: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    const account = await requireAccount(getRequest().headers);
    if (!account.roles.includes("student")) throw new Error("Sign in with a student account to accept this invitation.");
    // One SQL statement atomically consumes the invite and creates the relationship.
    const result = await accountSql("with accepted as (update public.bpt_family_invitations set status=$4 where id=$1 and student_email=lower($2) and status='pending' and expires_at>now() and parent_id<>$3 returning parent_id) insert into public.bpt_family_relationships(parent_id,student_id,status) select parent_id,$3,'accepted' from accepted where $4='accepted' on conflict(parent_id,student_id) do nothing returning id", [data.id, account.user.email, account.user.id, data.accept ? "accepted" : "declined"]);
    return { ok: true, linked: result.rows.length > 0 };
  });
