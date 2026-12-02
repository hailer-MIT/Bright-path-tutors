import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { DEFAULT_PLANS, type Plan } from "./plans";

function toPlan(r: Record<string, unknown>): Plan {
  const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
  return { id: String(r["id"]), name: String(r["name"]), price_etb: Number(r["price_etb"] ?? 0), period: String(r["period"] ?? "month"), summary: String(r["summary"] ?? ""), features: list(r["features"]), permissions: list(r["permissions"]), featured: Boolean(r["featured"]) };
}

// Public: plan cards on the pricing page. Falls back to defaults if the table is missing.
export const listPlans = createServerFn({ method: "GET" }).handler(async (): Promise<Plan[]> => {
  const { accountDbConfigured, accountSql } = await import("./account-db.server");
  if (!accountDbConfigured()) return DEFAULT_PLANS;
  try {
    const r = await accountSql("select id,name,price_etb,period,summary,features,permissions,featured from public.subscription_plans order by sort, id");
    return r.rows.length ? r.rows.map(toPlan) : DEFAULT_PLANS;
  } catch { return DEFAULT_PLANS; }
});

const planSchema = z.object({
  id: z.enum(["basic", "standard", "pro"]),
  name: z.string().trim().min(1).max(40),
  price_etb: z.number().int().min(0).max(1_000_000),
  period: z.string().trim().min(1).max(20),
  summary: z.string().trim().max(200),
  features: z.array(z.string().trim().min(1).max(120)).max(12),
  permissions: z.array(z.string().trim().min(1).max(120)).max(12),
  featured: z.boolean(),
});

// Admin only: edit one plan.
export const savePlan = createServerFn({ method: "POST" })
  .inputValidator((d) => planSchema.parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    await requireAccount(getRequest().headers, true);
    const sort = { basic: 1, standard: 2, pro: 3 }[data.id];
    await accountSql(
      "insert into public.subscription_plans (id,name,price_etb,period,summary,features,permissions,featured,sort,updated_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,now()) on conflict (id) do update set name=excluded.name,price_etb=excluded.price_etb,period=excluded.period,summary=excluded.summary,features=excluded.features,permissions=excluded.permissions,featured=excluded.featured,updated_at=now()",
      [data.id, data.name, data.price_etb, data.period, data.summary, data.features, data.permissions, data.featured, sort],
    );
    return { ok: true };
  });
