import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { containsPolicyPlaceholders } from "./policy-content";

type DocKey = "agreement" | "privacy_policy" | "refund_policy";

const DOC_KEYS: DocKey[] = ["agreement", "privacy_policy", "refund_policy"];
const LOCALES = ["en", "am"] as const;

type PolicyDoc = {
  id: string;
  docKey: DocKey;
  locale: string;
  version: number;
  title: string;
  bodyMd: string;
  isActive: boolean;
  updatedBy: string | null;
  updatedAt: string;
};

/** Public: active policy document for a key+locale. Used at enrolment for the accept checkbox. */
export const getActivePolicyDocument = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ docKey: z.enum(DOC_KEYS), locale: z.enum(LOCALES).default("en") }).parse(d))
  .handler(async ({ data }): Promise<PolicyDoc | null> => {
    const { accountSql } = await import("./account-db.server");
    const result = await accountSql(
      `select id,doc_key,locale,version,title,body_md,is_active,updated_by,updated_at
         from public.bpt_policy_documents
        where doc_key=$1 and locale=$2 and is_active=true
        order by version desc
        limit 1`,
      [data.docKey, data.locale],
    );
    const row = result.rows[0];
    if (!row || containsPolicyPlaceholders(String(row["body_md"] ?? ""))) return null;
    return {
      id: String(row["id"]),
      docKey: String(row["doc_key"]) as DocKey,
      locale: String(row["locale"]),
      version: Number(row["version"]),
      title: String(row["title"]),
      bodyMd: String(row["body_md"]),
      isActive: Boolean(row["is_active"]),
      updatedBy: row["updated_by"] ? String(row["updated_by"]) : null,
      updatedAt: String(row["updated_at"]),
    };
  });

/** Public checkout set; returns nothing unless all three reviewed docs are active for this locale. */
export const getRequiredPolicyDocuments = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ locale: z.enum(LOCALES).default("en") }).parse(d))
  .handler(async ({ data }) => {
    const { setResponseHeader } = await import("@tanstack/react-start/server");
    const { accountSql } = await import("./account-db.server");
    setResponseHeader("Cache-Control", "public, max-age=60");
    const result = await accountSql(
      `select id,doc_key,locale,version,title,body_md
         from public.bpt_policy_documents
        where locale=$1 and is_active=true and doc_key = any($2::text[])
        order by doc_key,version desc`,
      [data.locale, DOC_KEYS],
    );
    const latest = new Map<string, (typeof result.rows)[number]>();
    for (const row of result.rows) {
      const key = String(row["doc_key"]);
      if (!latest.has(key)) latest.set(key, row);
    }
    if (DOC_KEYS.some((key) => !latest.has(key))) return [];
    const docs = DOC_KEYS.map((key) => latest.get(key)!);
    if (docs.some((row) => containsPolicyPlaceholders(String(row["body_md"] ?? "")))) return [];
    return docs.map((row) => ({
      id: String(row["id"]),
      docKey: String(row["doc_key"]) as DocKey,
      locale: String(row["locale"]),
      version: Number(row["version"]),
      title: String(row["title"]),
      bodyMd: String(row["body_md"]),
    }));
  });

/** Public: list of all active policies (keys/locales) available for enrolment. */
export const listActivePolicyDocuments = createServerFn({ method: "GET" })
  .handler(async (): Promise<Array<{ docKey: DocKey; locale: string; version: number; title: string }>> => {
    const { accountSql } = await import("./account-db.server");
    const result = await accountSql(
      `select distinct on (doc_key, locale) doc_key,locale,version,title,body_md
         from public.bpt_policy_documents
        where is_active=true
        order by doc_key, locale, version desc`,
    );
    return result.rows.filter((r) => !containsPolicyPlaceholders(String(r["body_md"] ?? ""))).map((r) => ({
      docKey: String(r["doc_key"]) as DocKey,
      locale: String(r["locale"]),
      version: Number(r["version"]),
      title: String(r["title"]),
    }));
  });

async function requireAdmin() {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  setResponseHeader("Cache-Control", "private, no-store");
  return requireAccount(getRequest().headers, true);
}

/** Admin: list all versions of a policy doc (for the version history table). */
export const listPolicyVersions = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ docKey: z.enum(DOC_KEYS), locale: z.enum(LOCALES).default("en") }).parse(d))
  .handler(async ({ data }): Promise<PolicyDoc[]> => {
    await requireAdmin();
    const { accountSql } = await import("./account-db.server");
    const result = await accountSql(
      `select id,doc_key,locale,version,title,body_md,is_active,updated_by,updated_at
         from public.bpt_policy_documents
        where doc_key=$1 and locale=$2
        order by version desc`,
      [data.docKey, data.locale],
    );
    return result.rows.map((r) => ({
      id: String(r["id"]),
      docKey: String(r["doc_key"]) as DocKey,
      locale: String(r["locale"]),
      version: Number(r["version"]),
      title: String(r["title"]),
      bodyMd: String(r["body_md"]),
      isActive: Boolean(r["is_active"]),
      updatedBy: r["updated_by"] ? String(r["updated_by"]) : null,
      updatedAt: String(r["updated_at"]),
    }));
  });

/** Admin: create a new draft version of a policy document. */
export const createPolicyVersion = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({
    docKey: z.enum(DOC_KEYS),
    locale: z.enum(LOCALES).default("en"),
    title: z.string().trim().min(1).max(200),
    bodyMd: z.string().trim().min(1).max(20000),
  }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true; version: number }> => {
    const admin = await requireAdmin();
    const { accountSql } = await import("./account-db.server");

    const next = await accountSql(
      `select coalesce(max(version),0)+1 as next_version from public.bpt_policy_documents where doc_key=$1 and locale=$2`,
      [data.docKey, data.locale],
    );
    const version = Number(next.rows[0]?.[0] ?? 1);

    await accountSql(
      `insert into public.bpt_policy_documents(doc_key,locale,version,title,body_md,is_active,updated_by)
       values($1,$2,$3,$4,$5,false,$6)`,
      [data.docKey, data.locale, version, data.title, data.bodyMd, admin.user.id],
    );
    return { ok: true, version };
  });

/** Admin: edit an unpublished draft in place. Published policy versions stay immutable. */
export const updatePolicyDraft = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid(), title: z.string().trim().min(1).max(200), bodyMd: z.string().trim().min(1).max(20000) }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const admin = await requireAdmin();
    const { accountSql } = await import("./account-db.server");
    const result = await accountSql(
      "update public.bpt_policy_documents set title=$2,body_md=$3,updated_by=$4,updated_at=now() where id=$1 and is_active=false returning id",
      [data.id, data.title, data.bodyMd, admin.user.id],
    );
    if (!result.rows.length) throw new Error("Only an unpublished draft can be edited.");
    return { ok: true };
  });

/** Admin: publish (activate) a policy version. Deactivates all other versions for that key+locale. */
export const publishPolicyVersion = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const admin = await requireAdmin();
    const { accountSql } = await import("./account-db.server");

    const target = await accountSql(
      "select id,doc_key,locale,body_md from public.bpt_policy_documents where id=$1 for update",
      [data.id],
    );
    const row = target.rows[0];
    if (!row) throw new Error("Policy document not found.");
    if (containsPolicyPlaceholders(String(row["body_md"] ?? ""))) {
      throw new Error("Replace all bracketed draft terms before publishing this policy version.");
    }

    await accountSql(
      "update public.bpt_policy_documents set is_active=false where doc_key=$1 and locale=$2",
      [String(row["doc_key"]), String(row["locale"])],
    );
    await accountSql(
      "update public.bpt_policy_documents set is_active=true, updated_by=$2 where id=$1",
      [data.id, admin.user.id],
    );
    return { ok: true };
  });

/** Admin: archive a policy version (set inactive). Cannot archive the only active version. */
export const archivePolicyVersion = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const admin = await requireAdmin();
    const { accountSql } = await import("./account-db.server");

    const target = await accountSql(
      "select id,doc_key,locale,is_active from public.bpt_policy_documents where id=$1 for update",
      [data.id],
    );
    const row = target.rows[0];
    if (!row) throw new Error("Policy document not found.");
    if (!Boolean(row["is_active"])) throw new Error("This version is already inactive.");

    const activeCount = await accountSql(
      "select count(*)::int as n from public.bpt_policy_documents where doc_key=$1 and locale=$2 and is_active=true",
      [String(row["doc_key"]), String(row["locale"])],
    );
    if (Number(activeCount.rows[0]?.[0] ?? 0) <= 1) throw new Error("Cannot archive the only active version.");

    await accountSql(
      "update public.bpt_policy_documents set is_active=false where id=$1",
      [data.id],
    );
    return { ok: true };
  });
