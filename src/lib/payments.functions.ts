import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { containsPolicyPlaceholders } from "./policy-content";

export const getPaymentCenter = createServerFn({ method: "GET" }).handler(async () => {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  const { accountSql } = await import("./account-db.server");
  const account = await requireAccount(getRequest().headers);
  setResponseHeader("Cache-Control", "private, no-store");
  const [settings, destinations, payments, publishedPolicies] = await Promise.all([
    accountSql("select agreement_version,agreement_text,agreement_text_am,refund_policy,refund_policy_am,activation_after_approval,enabled from public.bpt_billing_settings where id=1"),
    accountSql("select id,provider,account_label,account_number from public.payment_destinations where active=true order by sort,id"),
    accountSql("select p.id,p.reference,p.amount_etb,p.status,p.review_note,p.created_at,p.reviewed_at,p.plan_snapshot,p.destination_snapshot,s.starts_at,s.ends_at,coalesce(u.name,c.name,'Student') as learner_name from public.bpt_payment_requests p left join public.bpt_user u on u.id=p.student_id left join public.bpt_managed_children c on c.id=p.managed_child_id left join public.bpt_subscriptions s on s.payment_request_id=p.id where p.payer_id=$1 or p.student_id=$1 or exists(select 1 from public.bpt_family_relationships r where r.parent_id=$1 and r.student_id=p.student_id and r.status='accepted') or exists(select 1 from public.bpt_managed_children c2 where c2.id=p.managed_child_id and c2.parent_id=$1) order by p.created_at desc limit 50", [account.user.id]),
    accountSql("select distinct on (doc_key,locale) doc_key,locale,body_md from public.bpt_policy_documents where is_active=true and doc_key=any($1::text[]) order by doc_key,locale,version desc", [["agreement", "privacy_policy", "refund_policy"]]),
  ]);
  const s = settings.rows[0];
  const requiredKeys = ["agreement", "privacy_policy", "refund_policy"];
  const policiesReady = ["en", "am"].every((locale) => requiredKeys.every((key) => publishedPolicies.rows.some((row) => row["locale"] === locale && row["doc_key"] === key && !containsPolicyPlaceholders(String(row["body_md"] ?? "")))));
  const enabled = Boolean(s?.["enabled"] && s?.["activation_after_approval"] && policiesReady);
  return {
    accountId: account.user.id,
    isStudent: account.roles.includes("student"),
    enabled,
    destinations: enabled ? destinations.rows.map((r) => ({ id: String(r["id"]), provider: r["provider"] === "cbe_birr" ? "CBE Birr" : "Telebirr", accountLabel: String(r["account_label"]), accountNumber: String(r["account_number"]) })) : [],
    payments: payments.rows.map((r) => ({ id: String(r["id"]), reference: String(r["reference"]), amount: Number(r["amount_etb"]), status: String(r["status"]), note: String(r["review_note"] ?? ""), createdAt: String(r["created_at"]), reviewedAt: r["reviewed_at"] ? String(r["reviewed_at"]) : "", startsAt: r["starts_at"] ? String(r["starts_at"]) : "", endsAt: r["ends_at"] ? String(r["ends_at"]) : "", learner: String(r["learner_name"]), plan: String((r["plan_snapshot"] as Record<string, unknown> | null)?.["name"] ?? "Plan"), destination: String((r["destination_snapshot"] as Record<string, unknown> | null)?.["accountLabel"] ?? "") })),
  };
});

export const submitManualPayment = createServerFn({ method: "POST" })
  .validator((d) => {
    if (!(d instanceof FormData)) throw new Error("Invalid payment form.");
    const allowed = new Set(["planId", "destinationId", "learnerKind", "learnerId", "language", "acceptedPolicies", "acceptedPoliciesCheck", "proof"]);
    for (const [key, value] of d.entries()) if (!allowed.has(key) || (value instanceof File && key !== "proof")) throw new Error("Invalid payment form.");
    const proof = d.get("proof");
    if (!(proof instanceof File) || proof.size < 1 || proof.size > 5 * 1024 * 1024) throw new Error("Attach one payment screenshot or PDF no larger than 5 MB.");
    return {
      planId: z.enum(["basic", "standard", "pro"]).parse(d.get("planId")),
      destinationId: z.string().uuid().parse(d.get("destinationId")),
      learnerKind: z.enum(["student", "managed_child"]).parse(d.get("learnerKind")),
      learnerId: z.string().uuid().parse(d.get("learnerId")),
      language: z.enum(["en", "am"]).parse(d.get("language")),
      acceptedPoliciesCheck: d.get("acceptedPoliciesCheck") === "on",
      acceptedPolicies: z.array(z.string().uuid()).length(3).parse(JSON.parse(String(d.get("acceptedPolicies") ?? "[]"))),
      proof,
    };
  })
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    const account = await requireAccount(getRequest().headers);
    if (!account.roles.includes("parent") && !account.roles.includes("student")) throw new Error("Family or student account required.");
    if (!data.acceptedPoliciesCheck) throw new Error("Accept the current policy documents before continuing.");
    const policyDocs = await accountSql(
      `select id,doc_key,locale,version,title,body_md
         from public.bpt_policy_documents
        where id = any($1::uuid[]) and locale=$2 and is_active=true`,
      [data.acceptedPolicies, data.language],
    );
    const requiredPolicyKeys = ["agreement", "privacy_policy", "refund_policy"];
    if (policyDocs.rows.length !== requiredPolicyKeys.length || requiredPolicyKeys.some((key) => !policyDocs.rows.some((row) => row["doc_key"] === key)) || policyDocs.rows.some((row) => containsPolicyPlaceholders(String(row["body_md"] ?? "")))) {
      throw new Error("Review and accept the current Terms of Service, Privacy Notice and Payment and Refund Policy before continuing.");
    }
    if (data.learnerKind === "student" && !account.roles.includes("student") && !account.roles.includes("parent")) throw new Error("Student access required.");
    if (data.learnerKind === "managed_child" && !account.roles.includes("parent")) throw new Error("Parent access required.");
    const { listPlans } = await import("./plans.functions");
    const plans = await listPlans();
    const plan = plans.find((p) => p.id === data.planId);
    if (!plan || !plan.duration_days || !plan.sessions_included || plan.price_etb <= 0) throw new Error("This plan is not configured for payment yet.");
    const { checkUpload, checkUploadContent, privateBucket, UPLOAD_TYPES } = await import("./uploads.server");
    const uploadError = checkUpload(data.proof);
    if (uploadError) throw new Error(uploadError);
    const bytes = await data.proof.arrayBuffer();
    const contentError = checkUploadContent(data.proof.type, new Uint8Array(bytes));
    if (contentError) throw new Error(contentError);
    const bucket = await privateBucket();
    if (!bucket) throw new Error("Private payment uploads are unavailable.");
    const id = crypto.randomUUID();
    const folder = crypto.randomUUID();
    const proofKey = `payments/${folder}/proof.${UPLOAD_TYPES[data.proof.type]}`;
    await bucket.put(proofKey, bytes, { httpMetadata: { contentType: data.proof.type } });
    const reference = `RAEY-${crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()}`;
    const planSnapshot = { id: plan.id, name: plan.name, price_etb: plan.price_etb, period: plan.period, duration_days: plan.duration_days, sessions_included: plan.sessions_included, summary: plan.summary, features: plan.features, permissions: plan.permissions };
    const acceptedPolicySnapshots = policyDocs.rows.map((row) => ({ id: String(row["id"]), docKey: String(row["doc_key"]), locale: String(row["locale"]), version: Number(row["version"]), title: String(row["title"]), body: String(row["body_md"]) }));
    const agreementPolicy = acceptedPolicySnapshots.find((policy) => policy.docKey === "agreement");
    const refundPolicy = acceptedPolicySnapshots.find((policy) => policy.docKey === "refund_policy");
    if (!agreementPolicy || !refundPolicy) throw new Error("Required accepted policy versions are missing.");
    const q = "insert into public.bpt_payment_requests (id,payer_id,student_id,managed_child_id,plan_id,plan_snapshot,amount_etb,agreement_version,agreement_snapshot,agreement_language,refund_snapshot,destination_snapshot,accepted_policy_snapshots,reference,proof_key,proof_name,proof_size,proof_type) select $1,$2,case when $3='student' then $4::uuid else null end,case when $3='managed_child' then $4::uuid else null end,p.id,$5::jsonb,p.price_etb,$16,$17,$6,$18,jsonb_build_object('provider',d.provider,'accountLabel',d.account_label,'accountNumber',d.account_number),$15::jsonb,$7,$8,$9,$10,$11 from public.subscription_plans p cross join public.bpt_billing_settings s join public.payment_destinations d on d.id=$12 and d.active=true where p.id=$13 and s.id=1 and s.enabled=true and s.activation_after_approval=true and p.price_etb>0 and p.duration_days=$14 and (($3='student' and exists(select 1 from public.bpt_roles where user_id=$4 and role='student') and ($2=$4 or exists(select 1 from public.bpt_family_relationships where parent_id=$2 and student_id=$4 and status='accepted'))) or ($3='managed_child' and exists(select 1 from public.bpt_managed_children where id=$4 and parent_id=$2 and active=true))) and not exists(select 1 from public.bpt_subscriptions x where x.status='active' and x.ends_at>now() and (($3='student' and x.student_id=$4) or ($3='managed_child' and x.managed_child_id=$4))) and not exists(select 1 from public.bpt_payment_requests x where x.status='pending' and x.plan_id=$13 and (($3='student' and x.student_id=$4) or ($3='managed_child' and x.managed_child_id=$4))) and (select count(*) from public.bpt_payment_requests where payer_id=$2 and status='pending')<3 returning id,reference";
    const result = await accountSql(q, [id, account.user.id, data.learnerKind, data.learnerId, JSON.stringify(planSnapshot), data.language, reference, proofKey, data.proof.name.slice(0, 120), data.proof.size, data.proof.type, data.destinationId, data.planId, plan.duration_days, JSON.stringify(acceptedPolicySnapshots), `v${agreementPolicy.version}`, agreementPolicy.body, refundPolicy.body]);
    if (!result.rows.length) {
      if (bucket.delete) await Promise.resolve(bucket.delete(proofKey)).catch(() => undefined);
      throw new Error("Payments are not enabled for this account, plan, learner or destination. Refresh and check your selections.");
    }
    // On a database transport error the insert outcome may be unknown; retain the proof rather than risk breaking a committed row.
    const saved = result.rows[0];
    if (!saved) throw new Error("The payment was saved but could not be read back. Refresh before retrying.");
    return { ok: true, reference: String(saved["reference"]) };
  });

export const reviewManualPayment = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid(), status: z.enum(["approved", "rejected"]), note: z.string().trim().max(2000).optional().default("") }).superRefine((v, ctx) => { if (v.status === "rejected" && v.note.length < 10) ctx.addIssue({ code: "custom", message: "Give a rejection reason of at least 10 characters." }); }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    const account = await requireAccount(getRequest().headers, true);
    const q = "with changed as (update public.bpt_payment_requests p set status=$2,review_note=nullif($3,''),reviewer_id=$4,reviewed_at=now() where p.id=$1 and p.status='pending' and ($2<>'approved' or not exists(select 1 from public.bpt_subscriptions s where s.status='active' and s.ends_at>now() and ((p.student_id is not null and s.student_id=p.student_id) or (p.managed_child_id is not null and s.managed_child_id=p.managed_child_id)))) returning p.id,p.payer_id,p.student_id,p.managed_child_id,p.plan_id,p.plan_snapshot,p.status,p.reference), logged as (insert into public.bpt_payment_review_events(payment_request_id,reviewer_id,status,note) select id,$4,status,nullif($3,'') from changed returning id), activated as (insert into public.bpt_subscriptions(payment_request_id,payer_id,student_id,managed_child_id,plan_id,plan_snapshot,starts_at,ends_at) select c.id,c.payer_id,c.student_id,c.managed_child_id,c.plan_id,c.plan_snapshot,now(),now()+make_interval(days=>(c.plan_snapshot->>'duration_days')::integer) from changed c join logged l on true where c.status='approved' on conflict(payment_request_id) do nothing returning id), notified as (insert into public.bpt_telegram_notification_outbox(user_id,event_type,message_en,message_am,dedupe_key) select c.payer_id,'payment_reviewed',case when c.status='approved' then 'Your payment was approved. Reference: '||c.reference||'.' else 'Your payment was rejected. Reference: '||c.reference||'. Open your Raey Tutors account for the review note.' end,case when c.status='approved' then 'ክፍያዎ ጸድቋል። ማጣቀሻ፦ '||c.reference||'።' else 'ክፍያዎ ውድቅ ተደርጓል። ማጣቀሻ፦ '||c.reference||'። የግምገማ ማስታወሻውን በRaey Tutors መለያዎ ይመልከቱ።' end,'payment-review:'||c.id||':'||c.status from changed c join public.bpt_telegram_account_links t on t.user_id=c.payer_id and t.revoked_at is null on conflict(user_id,dedupe_key) do nothing returning user_id) select c.id,c.payer_id from changed c join logged l on true left join activated a on true left join notified n on n.user_id=c.payer_id";
    const result = await accountSql(q, [data.id, data.status, data.note, account.user.id]);
    if (!result.rows.length) throw new Error("This payment was already reviewed or could not be found.");
    const reviewed = result.rows[0];

    // Audit log: admin reviewed payment request.
    try {
      await accountSql(
        "select public.audit_log($1,$2,$3,$4,'payment_request',$5,null,'status_changed',$6,$7)",
        [account.user.id, account.user.name, account.user.email, "admin",
         String(data.id),
         `Reviewed payment request: ${data.status}`,
         JSON.stringify({ paymentId: data.id, newStatus: data.status, note: data.note, reviewerId: account.user.id })],
      );
    } catch {
      // Audit log failure must not break the review.
    }

    const { dispatchTelegramNotifications } = await import("./telegram-notifications.server");
    if (reviewed) await dispatchTelegramNotifications(String(reviewed["payer_id"])).catch(() => undefined);
    return { ok: true };
  });
