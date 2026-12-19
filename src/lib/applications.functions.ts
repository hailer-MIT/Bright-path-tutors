import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireLiveAdminAccess } from "./admin-access";
import { canonicalSubjects } from "./subjects";

export const DOC_KINDS = ["cv", "certificate", "experience", "conduct"] as const;
const REQUIRED_DOCS = ["cv", "certificate"];
const FIELD_NAMES = new Set(["full_name", "gender", "email", "phone", "telegram", "kebele", "woreda", "zone", "region", "subjects", "years_experience", "bio", "references_text", ...DOC_KINDS]);

const appSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  gender: z.enum(["female", "male"]),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().min(5).max(30),
  telegram: z.string().trim().max(60).optional().default(""),
  kebele: z.string().trim().min(1).max(80),
  woreda: z.string().trim().min(1).max(80),
  zone: z.string().trim().min(1).max(80),
  region: z.string().trim().min(1).max(80),
  subjects: z.array(z.string().max(60)).max(20),
  years_experience: z.number().int().min(0).max(60),
  bio: z.string().max(2000).optional().default(""),
  references_text: z.string().max(2000).optional().default(""),
});

// Public: anyone can apply. Multipart form: fields + private documents stored in R2.
export const submitApplication = createServerFn({ method: "POST" })
  .validator((d) => {
    if (!(d instanceof FormData)) throw new Error("Invalid form.");
    for (const [key, value] of d.entries()) {
      if (!FIELD_NAMES.has(key) || (value instanceof File && !DOC_KINDS.includes(key as typeof DOC_KINDS[number]))) throw new Error("Invalid application form.");
    }
    const fields = appSchema.parse({
      ...Object.fromEntries([...d.entries()].filter(([, v]) => typeof v === "string")),
      subjects: canonicalSubjects(d.getAll("subjects").map(String)),
      years_experience: Number(d.get("years_experience") ?? 0),
    });
    const files = DOC_KINDS.flatMap((kind) => {
      const f = d.get(kind);
      return f instanceof File && f.size > 0 ? [{ kind, file: f }] : [];
    });
    for (const k of REQUIRED_DOCS) if (!files.some((f) => f.kind === k)) throw new Error("Please attach your CV and degree/diploma certificate.");
    return { fields, files };
  })
  .handler(async ({ data }) => {
    const { hasDb } = await import("./telegram.server");
    if (!hasDb()) return { ok: true, demo: true }; // static demo mode: nothing stored
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const account = await requireAccount(getRequest().headers);
    const eligible = account.user.accountType === "tutor_applicant" || account.roles.some((role) => ["parent", "student", "tutor"].includes(role));
    if (!eligible) throw new Error("Create a tutor applicant account or sign in with a verified account before submitting your application.");
    if (account.user.email.trim().toLowerCase() !== data.fields.email.trim().toLowerCase()) {
      throw new Error("Use the same verified email address as your signed-in account on the tutor application.");
    }
    const { checkUpload, checkUploadContent, privateBucket, UPLOAD_TYPES } = await import("./uploads.server");
    const payloads = [] as { kind: typeof DOC_KINDS[number]; file: File; bytes: ArrayBuffer }[];
    let totalBytes = 0;
    for (const { kind, file } of data.files) {
      const err = checkUpload(file); if (err) throw new Error(err);
      totalBytes += file.size;
      if (totalBytes > 20 * 1024 * 1024) throw new Error("All documents together must be 20 MB or smaller.");
      const bytes = await file.arrayBuffer();
      const contentError = checkUploadContent(file.type, new Uint8Array(bytes));
      if (contentError) throw new Error(contentError);
      payloads.push({ kind, file, bytes });
    }
    const bucket = await privateBucket();
    if (!bucket) throw new Error("Document uploads are only available on the live website.");
    const folder = `applications/${crypto.randomUUID()}`;
    const documents = [];
    try {
      for (const { kind, file, bytes } of payloads) {
        const key = `${folder}/${kind}.${UPLOAD_TYPES[file.type]}`;
        await bucket.put(key, bytes, { httpMetadata: { contentType: file.type } });
        documents.push({ kind, key, name: file.name.slice(0, 120), size: file.size, type: file.type });
      }
      const { insertApplication } = await import("./store.server");
      await insertApplication({ ...data.fields, documents });
    } catch (error) {
      if (bucket.delete) await Promise.all(documents.map((doc) => Promise.resolve(bucket.delete?.(doc.key)).catch(() => undefined)));
      throw error;
    }
    return { ok: true };
  });

// Demo-only (no admin login yet): lists the newest applications.
export const listApplications = createServerFn({ method: "GET" }).handler(async () => {
  requireLiveAdminAccess();
  const { hasDb } = await import("./telegram.server");
  if (!hasDb()) return [];
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("tutor_applications")
    .select("id, full_name, subjects, years_experience, telegram, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return data;
});

export const setApplicationStatus = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid(), status: z.enum(["approved", "rejected"]) }).parse(d))
  .handler(async ({ data }) => {
    requireLiveAdminAccess();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("tutor_applications").update({ status: data.status }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
