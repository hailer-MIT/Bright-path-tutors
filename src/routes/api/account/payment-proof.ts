import { createFileRoute } from "@tanstack/react-router";

// Serve proof only to its payer, authorized family member, learner or verified admin.
export const Route = createFileRoute("/api/account/payment-proof")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { requireAccount } = await import("@/lib/accounts.server");
        const account = await requireAccount(request.headers).catch(() => null);
        if (!account) return new Response("Not found", { status: 404 });
        const id = new URL(request.url).searchParams.get("id") ?? "";
        if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
        const { accountSql } = await import("@/lib/account-db.server");
        const allowed = account.roles.includes("admin");
        const result = await accountSql("select p.proof_key,p.proof_type,p.proof_name from public.bpt_payment_requests p where p.id=$1 and ($2 or p.payer_id=$3 or p.student_id=$3 or exists(select 1 from public.bpt_family_relationships r where r.parent_id=$3 and r.student_id=p.student_id and r.status='accepted') or exists(select 1 from public.bpt_managed_children c where c.id=p.managed_child_id and c.parent_id=$3 and c.active=true)) limit 1", [id, allowed, account.user.id]);
        if (!result.rows.length) return new Response("Not found", { status: 404 });
        const row = result.rows[0];
        if (!row) return new Response("Not found", { status: 404 });
        const { privateBucket } = await import("@/lib/uploads.server");
        const obj = await (await privateBucket())?.get(String(row["proof_key"]));
        if (!obj) return new Response("Not found", { status: 404 });
        const filename = String(row["proof_name"]).replace(/[\r\n"\\]/g, "_").slice(0, 120) || "payment-proof";
        return new Response(obj.body, { headers: { "content-type": String(row["proof_type"]), "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-disposition": `attachment; filename="${filename}"` } });
      },
    },
  },
});
