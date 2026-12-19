import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const roleSchema = z.enum(["parent", "student", "tutor", "admin"]);
const changeSchema = z.object({ userId: z.string().uuid(), role: roleSchema, action: z.enum(["grant", "revoke"]) });

/** Only verified accounts are eligible for role assignment. Never return auth secrets. */
export const listVerifiedRoleAccounts = createServerFn({ method: "GET" }).handler(async () => {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  const { accountSql } = await import("./account-db.server");
  setResponseHeader("Cache-Control", "private, no-store");
  await requireAccount(getRequest().headers, true);
  const result = await accountSql(
    `select u.id,u.name,u.email,u."createdAt" as created_at,
      coalesce(array_agg(r.role order by r.role) filter(where r.role is not null), '{}'::text[]) as roles
     from public.bpt_user u left join public.bpt_roles r on r.user_id=u.id
     where u."emailVerified"=true group by u.id order by u."createdAt" desc limit 250`,
  );
  return result.rows.map((row) => ({
    id: String(row["id"]), name: String(row["name"]), email: String(row["email"]),
    createdAt: new Date(String(row["created_at"])).toISOString(),
    roles: Array.isArray(row["roles"]) ? row["roles"].map(String) : [],
  }));
});

/** Grant/revoke a single role and audit the change in one SQL statement. */
export const changeAccountRole = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => changeSchema.parse(input))
  .handler(async ({ data }) => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    setResponseHeader("Cache-Control", "private, no-store");
    const actor = await requireAccount(getRequest().headers, true);
    if (actor.user.id === data.userId && data.role === "admin") throw new Error("You cannot change your own administrator role.");
    const adding = data.action === "grant";
    const result = await accountSql(
      `with lock as materialized (select pg_advisory_xact_lock(73492181)),
       target as (select id,email,name from public.bpt_user where id=$1 and "emailVerified"=true),
       changed as (
         ${adding
           ? "insert into public.bpt_roles(user_id,role) select target.id,$2 from target on conflict(user_id,role) do nothing returning user_id,role"
           : "delete from public.bpt_roles r using target,lock where r.user_id=target.id and r.role=$2 and ($2<>'admin' or (select count(*) from public.bpt_roles where role='admin')>1) returning r.user_id,r.role"}
       ),
       logged as (
         insert into public.bpt_audit_log(actor_id,actor_name,actor_email,actor_role,object_type,object_id,object_reference,action,action_detail,metadata)
         select $3,$4,$5,'admin','account_role',changed.user_id,target.email,$6,$7,
           jsonb_build_object('role',changed.role,'targetEmail',target.email)
         from changed join target on target.id=changed.user_id returning id
       )
       select changed.user_id,changed.role,(select count(*) from logged)::int as audit_count from changed`,
      [data.userId, data.role, actor.user.id, actor.user.name, actor.user.email,
        adding ? "granted" : "revoked", `${adding ? "Granted" : "Revoked"} ${data.role} role`],
    );
    if (result.rows.length) return { changed: true };
    const target = await accountSql(
      `select exists(select 1 from public.bpt_user where id=$1 and "emailVerified"=true) as verified,
       exists(select 1 from public.bpt_roles where user_id=$1 and role=$2) as has_role,
       (select count(*) from public.bpt_roles where role='admin') as admin_count`,
      [data.userId, data.role],
    );
    const row = target.rows[0];
    if (!row || row["verified"] !== true) throw new Error("Verified account not found.");
    if (adding && row["has_role"] === true) return { changed: false };
    if (!adding && row["has_role"] !== true) return { changed: false };
    if (data.role === "admin" && Number(row["admin_count"]) <= 1) throw new Error("The last administrator cannot be removed.");
    throw new Error("Role change was not applied. Refresh and try again.");
  });
