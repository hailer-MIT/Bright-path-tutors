import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getPublicTestimonials = createServerFn({ method: "GET" }).handler(async () => {
  const { setResponseHeader } = await import("@tanstack/react-start/server");
  const { accountDbConfigured, accountSql } = await import("./account-db.server");
  if (!accountDbConfigured()) return { configured: false, items: [] as { id: string; name: string; english: string; amharic: string }[] };
  setResponseHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  const result = await accountSql("select id,author_name,body_en,body_am from public.bpt_testimonials where status='approved' order by created_at desc,id desc limit 6");
  return { configured: true, items: result.rows.map((r) => ({ id: String(r["id"]), name: String(r["author_name"]), english: String(r["body_en"] ?? ""), amharic: String(r["body_am"] ?? "") })) };
});

export const submitTestimonial = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ bodyEn: z.string().trim().max(800), bodyAm: z.string().trim().max(800), consent: z.boolean().refine(Boolean, "Publishing permission is required.") }).superRefine((v, ctx) => {
    if (!v.bodyEn && !v.bodyAm) ctx.addIssue({ code: "custom", message: "Write a testimonial in English or Amharic." });
  }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    const account = await requireAccount(getRequest().headers);
    if (!account.roles.includes("parent") && !account.roles.includes("student")) throw new Error("A parent or student account is required.");
    const result = await accountSql("insert into public.bpt_testimonials(author_id,author_name,body_en,body_am,publish_consent_at) select $1,$2,nullif($3,''),nullif($4,''),now() where (select count(*) from public.bpt_testimonials where author_id=$1 and created_at>now()-interval '90 days')<3 returning id", [account.user.id, account.user.name.slice(0, 120), data.bodyEn, data.bodyAm]);
    if (!result.rows.length) throw new Error("Could not save your testimonial or the 90-day submission limit was reached.");
    return { ok: true };
  });
