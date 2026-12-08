import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/account/tutor-resource/$id")({
  server: { handlers: { GET: async ({ request, params }) => {
    try {
      const { requireAccount } = await import("@/lib/accounts.server");
      const account = await requireAccount(request.headers);
      const { accountSql } = await import("@/lib/account-db.server");
      const { rows } = await accountSql(
        `select r.object_key,r.original_name from public.bpt_tutor_resources r
         where r.id=$1 and (r.tutor_user_id=$2 or $3::boolean or (r.status='published' and (
           (r.visibility='all_students' and exists(select 1 from public.bpt_subscriptions s where s.status='active' and s.starts_at<=now() and s.ends_at>now()
             and (s.student_id=$2 or exists(select 1 from public.bpt_family_relationships f where f.parent_id=$2 and f.student_id=s.student_id and f.status='accepted')
               or exists(select 1 from public.bpt_managed_children mc where mc.parent_id=$2 and mc.id=s.managed_child_id and mc.active=true)))
           or (r.visibility='selected_students' and exists(select 1 from public.bpt_tutor_resource_recipients rr join public.bpt_subscriptions s on s.status='active' and s.starts_at<=now() and s.ends_at>now()
             and ((rr.student_user_id is not null and s.student_id=rr.student_user_id) or (rr.managed_child_id is not null and s.managed_child_id=rr.managed_child_id))
             where rr.resource_id=r.id and (rr.student_user_id=$2 or exists(select 1 from public.bpt_family_relationships f where f.parent_id=$2 and f.student_id=rr.student_user_id and f.status='accepted')
               or exists(select 1 from public.bpt_managed_children mc where mc.parent_id=$2 and mc.id=rr.managed_child_id and mc.active=true)))
           or (r.visibility='assigned' and exists(select 1 from public.bpt_classes c join public.bpt_subscriptions s on s.id=c.subscription_id join public.bpt_tutor_accounts ta on ta.user_id=c.tutor_user_id and ta.active=true
             where c.tutor_user_id=r.tutor_user_id and c.status<>'cancelled' and s.status='active' and s.starts_at<=now() and s.ends_at>now()
               and (c.student_user_id=$2 or exists(select 1 from public.bpt_family_relationships f where f.parent_id=$2 and f.student_id=c.student_user_id and f.status='accepted')
                 or exists(select 1 from public.bpt_managed_children mc where mc.parent_id=$2 and mc.id=c.managed_child_id and mc.active=true)))
         ))) limit 1`,
        [params.id, account.user.id, account.roles.includes("admin")],
      );
      if (!rows.length) return new Response("Not found", { status: 404 });
      const row = rows[0];
      if (!row) return new Response("Not found", { status: 404 });
      const { privateBucket } = await import("@/lib/uploads.server");
      const object = await (await privateBucket())?.get(String(row["object_key"]));
      if (!object) return new Response("Not found", { status: 404 });
      const originalName = String(row["original_name"]);
      const filename = originalName.replace(/[^\x20-\x7e]/g, "_").replace(/[\r\n"\\]/g, "_");
      const encodedName = encodeURIComponent(originalName).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
      return new Response(object.body, { headers: {
        "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodedName}`,
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
      } });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to access this resource.";
      return new Response(message, { status: message.includes("Sign in") || message.includes("confirmed email") ? 401 : 500 });
    }
  } } },
});
