import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { containsPolicyPlaceholders } from "./policy-content";

const billingSchema = z.object({
  agreementVersion: z.string().trim().max(40),
  agreementText: z.string().trim().max(5000),
  agreementTextAm: z.string().trim().max(5000),
  refundPolicy: z.string().trim().max(5000),
  refundPolicyAm: z.string().trim().max(5000),
  activationAfterApproval: z.boolean(),
  enabled: z.boolean(),
});

export const getPrivateBillingSetup = createServerFn({ method: "GET" }).handler(async () => {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  const { accountSql } = await import("./account-db.server");
  await requireAccount(getRequest().headers, true);
  setResponseHeader("Cache-Control", "private, no-store");
  const [settings, destinations] = await Promise.all([
    accountSql("select agreement_version,agreement_text,agreement_text_am,refund_policy,refund_policy_am,activation_after_approval,enabled from public.bpt_billing_settings where id=1"),
    accountSql("select id,provider,account_label,account_number,active,sort from public.payment_destinations order by sort,id"),
  ]);
  const s = settings.rows[0];
  return {
    settings: s ? { agreementVersion: String(s["agreement_version"]), agreementText: String(s["agreement_text"]), agreementTextAm: String(s["agreement_text_am"]), refundPolicy: String(s["refund_policy"]), refundPolicyAm: String(s["refund_policy_am"]), activationAfterApproval: Boolean(s["activation_after_approval"]), enabled: Boolean(s["enabled"]) } : { agreementVersion: "", agreementText: "", agreementTextAm: "", refundPolicy: "", refundPolicyAm: "", activationAfterApproval: false, enabled: false },
    destinations: destinations.rows.map((r) => ({ id: String(r["id"]), provider: r["provider"] === "cbe_birr" ? "cbe_birr" as const : "telebirr" as const, accountLabel: String(r["account_label"]), accountNumber: String(r["account_number"]), active: Boolean(r["active"]), sort: Number(r["sort"] ?? 0) })),
  };
});

export const savePrivateBillingSettings = createServerFn({ method: "POST" })
  .validator((d) => billingSchema.parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    await requireAccount(getRequest().headers, true);
    if (data.enabled) {
      const policies = await accountSql("select doc_key,locale,body_md from public.bpt_policy_documents where is_active=true and doc_key=any($1::text[])", [["agreement", "privacy_policy", "refund_policy"]]);
      const requiredKeys = ["agreement", "privacy_policy", "refund_policy"];
      const ready = ["en", "am"].every((locale) => requiredKeys.every((key) => policies.rows.some((row) => row["locale"] === locale && row["doc_key"] === key && !containsPolicyPlaceholders(String(row["body_md"] ?? "")))));
      if (!ready) throw new Error("Publish reviewed Terms of Service, Privacy Notice and Payment and Refund Policy in English and Amharic before enabling payments.");
    }
    const ready = "not $7::boolean or ($6::boolean and exists(select 1 from public.payment_destinations where active=true) and (select count(*) from public.subscription_plans)=3 and not exists(select 1 from public.subscription_plans where price_etb<=0 or duration_days is null or sessions_included is null))";
    const result = await accountSql(`insert into public.bpt_billing_settings (id,agreement_version,agreement_text,agreement_text_am,refund_policy,refund_policy_am,activation_after_approval,enabled,updated_at) select 1,$1,$2,$3,$4,$5,$6,$7,now() where ${ready} on conflict (id) do update set agreement_version=excluded.agreement_version,agreement_text=excluded.agreement_text,agreement_text_am=excluded.agreement_text_am,refund_policy=excluded.refund_policy,refund_policy_am=excluded.refund_policy_am,activation_after_approval=excluded.activation_after_approval,enabled=excluded.enabled,updated_at=now() where ${ready} returning id`, [data.agreementVersion, data.agreementText, data.agreementTextAm, data.refundPolicy, data.refundPolicyAm, data.activationAfterApproval, data.enabled]);
    if (!result.rows.length) throw new Error("To enable payments, confirm activation on approval and complete all plan prices/durations/session counts with at least one active destination. Publish reviewed policy documents in both languages first.");
    return { ok: true };
  });

export const savePrivatePaymentDestination = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid().optional(), provider: z.enum(["telebirr", "cbe_birr"]), accountLabel: z.string().trim().min(2).max(100), accountNumber: z.string().trim().min(5).max(40), active: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    await requireAccount(getRequest().headers, true);
    const id = data.id ?? crypto.randomUUID();
    const result = await accountSql("insert into public.payment_destinations (id,provider,account_label,account_number,active,updated_at) select $1,$2,$3,$4,$5,now() where $5 or not coalesce((select enabled from public.bpt_billing_settings where id=1),false) or exists(select 1 from public.payment_destinations where id<>$1 and active=true) on conflict (id) do update set provider=excluded.provider,account_label=excluded.account_label,account_number=excluded.account_number,active=excluded.active,updated_at=now() where excluded.active or not coalesce((select enabled from public.bpt_billing_settings where id=1),false) or exists(select 1 from public.payment_destinations where id<>$1 and active=true) returning id", [id, data.provider, data.accountLabel, data.accountNumber, data.active]);
    if (!result.rows.length) throw new Error("Keep at least one active payment destination while manual payments are enabled.");
    return { ok: true };
  });
