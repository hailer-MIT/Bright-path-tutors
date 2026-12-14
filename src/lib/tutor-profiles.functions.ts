import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { canonicalSubjects } from "./subjects";

const STATUS_LIST = ["draft", "pending_review", "approved", "expired", "rejected", "suspended"] as const;

const draftSchema = z.object({
  profileText: z.string().trim().min(10).max(3000),
  // Legacy spellings ("Maths", "General science") normalize to the canonical catalog.
  subjects: z.array(z.string().trim().min(1).max(60)).max(10).optional().default([])
    .transform((values) => canonicalSubjects(values)),
  gradeBand: z.enum(["4–8", "9–12"]).optional(),
  priceEtb: z.coerce.number().int().min(0).max(100000).optional().nullable(),
  bio: z.string().trim().max(500).optional().default(""),
});

/** Exported so the draft contract can be tested without a database. */
export const tutorProfileDraftSchema = draftSchema;

type ProfileStatus = (typeof STATUS_LIST)[number];

/** Authenticated tutor: create or replace their own profile draft. */
export const createTutorProfileDraft = createServerFn({ method: "POST" })
  .validator((d) => draftSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; id: string }> => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    setResponseHeader("Cache-Control", "private, no-store");
    const account = await requireAccount(getRequest().headers);
    const userId = account.user.id;

    // A tutor owns at most one profile draft at a time.
    const existing = await accountSql(
      "select id from public.bpt_tutor_profiles where user_id=$1 order by created_at desc limit 1",
      [userId],
    );
    if (existing.rows.length) {
      const existingRow = existing.rows[0];
      if (!existingRow) throw new Error("Profile draft not found.");
      await accountSql(
        `update public.bpt_tutor_profiles
           set status='draft', profile_text=$2, subjects=$3, grade_band=$4, price_etb=$5, bio=$6,
              degree_verified=false, experience_verified=false, references_verified=false,
              background_verified=false, verified_by=null, verified_at=null, expires_at=null
          where id=$1`,
        [String(existingRow["id"]), data.profileText, data.subjects, data.gradeBand ?? null,
          data.priceEtb ?? null, data.bio],
      );
      await accountSql(
        "insert into public.bpt_tutor_profile_audit(profile_id,actor_id,event_type,note) values($1,$2,'draft_created','Tutor revised their profile draft.')",
        [String(existingRow["id"]), userId],
      );

      // Audit log: tutor revised their profile draft.
      try {
        await accountSql(
          "select public.audit_log($1,$2,$3,$4,'tutor_profile',$5,null,'updated',$6,$7)",
          [userId, account.user.name, account.user.email, account.roles.includes("tutor") ? "tutor" : null,
           String(existingRow["id"]),
           `Revised tutor profile draft`,
           JSON.stringify({ subjects: data.subjects, gradeBand: data.gradeBand, priceEtb: data.priceEtb })],
        );
      } catch {
        // Audit log failure must not break draft revision.
      }

      return { ok: true, id: String(existingRow["id"]) };
    }

    const inserted = await accountSql(
      `insert into public.bpt_tutor_profiles(user_id,profile_text,subjects,grade_band,price_etb,bio,status)
       values($1,$2,$3,$4,$5,$6,'draft')
       returning id`,
      [userId, data.profileText, data.subjects, data.gradeBand ?? null,
        data.priceEtb ?? null, data.bio],
    );
    const insertedRow = inserted.rows[0];
    if (!insertedRow) throw new Error("Profile draft could not be created.");
    const id = String(insertedRow["id"]);

    // Audit log: tutor created a new profile draft.
    try {
      await accountSql(
        "select public.audit_log($1,$2,$3,$4,'tutor_profile',$5,null,'created',$6,$7)",
        [userId, account.user.name, account.user.email, account.roles.includes("tutor") ? "tutor" : null,
         String(id),
         `Created tutor profile draft`,
         JSON.stringify({ subjects: data.subjects, gradeBand: data.gradeBand, priceEtb: data.priceEtb })],
      );
    } catch {
      // Audit log failure must not break draft creation.
    }

    return { ok: true, id };
  });

/** Authenticated tutor: submit their draft for admin review. */
export const submitTutorProfileForReview = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    setResponseHeader("Cache-Control", "private, no-store");
    const account = await requireAccount(getRequest().headers);
    const userId = account.user.id;

    const profile = await accountSql(
      "select id,status from public.bpt_tutor_profiles where id=$1 and user_id=$2 limit 1",
      [data.id, userId],
    );
    const row = profile.rows[0];
    if (!row) throw new Error("Profile draft not found.");
    if (String(row["status"]) !== "draft") throw new Error("Only a draft can be submitted for review.");

    await accountSql(
      "update public.bpt_tutor_profiles set status='pending_review' where id=$1",
      [data.id],
    );
    await accountSql(
      "insert into public.bpt_tutor_profile_audit(profile_id,actor_id,event_type,note) values($1,$2,'submitted_for_review','Tutor submitted their profile for admin review.')",
      [data.id, userId],
    );

    // Audit log: tutor submitted profile for review.
    try {
      await accountSql(
        "select public.audit_log($1,$2,$3,$4,'tutor_profile',$5,null,'submitted_for_review',$6,$7)",
        [userId, account.user.name, account.user.email, account.roles.includes("tutor") ? "tutor" : null,
         String(data.id),
         `Submitted tutor profile for admin review`,
         JSON.stringify({ profileId: data.id })],
      );
    } catch {
      // Audit log failure must not break submission.
    }

    return { ok: true };
  });

/** Public: approved, non-expired tutor profiles for the showcase. */
export const listApprovedTutorProfiles = createServerFn({ method: "GET" })
  .handler(async (): Promise<Array<{
    id: string; name: string; profileText: string; subjects: string[]; gradeBand: string | null;
    priceEtb: number | null; bio: string | null; verified: boolean;
  }>> => {
    const { accountSql } = await import("./account-db.server");
    const result = await accountSql(
      `select p.id, u.name, p.profile_text, p.subjects, p.grade_band, p.price_etb, p.bio,
              p.degree_verified, p.experience_verified, p.references_verified, p.background_verified
         from public.bpt_tutor_profiles p
         join public.bpt_user u on u.id=p.user_id
        where p.status='approved'
          and (p.expires_at is null or p.expires_at > now())
        order by p.created_at desc
        limit 50`,
    );
    return result.rows.map((r) => ({
      id: String(r["id"]),
      name: String(r["name"]),
      profileText: String(r["profile_text"] ?? ""),
      subjects: (r["subjects"] as string[] | null) ?? [],
      gradeBand: r["grade_band"] ? String(r["grade_band"]) : null,
      priceEtb: r["price_etb"] ? Number(r["price_etb"]) : null,
      bio: r["bio"] ? String(r["bio"]) : null,
      verified: Boolean(r["degree_verified"] && r["experience_verified"] && r["references_verified"] && r["background_verified"]),
    }));
  });

/** Public: single approved profile. */
export const getTutorProfile = createServerFn({ method: "GET" })
  .validator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { accountSql } = await import("./account-db.server");
    const result = await accountSql(
      `select p.id,u.name,p.profile_text,p.subjects,p.grade_band,p.price_etb,p.bio,
              p.degree_verified,p.experience_verified,p.references_verified,p.background_verified,
              p.verified_at,p.expires_at
         from public.bpt_tutor_profiles p
         join public.bpt_user u on u.id=p.user_id
        where p.id=$1 and p.status='approved' and (p.expires_at is null or p.expires_at > now())
        limit 1`,
      [data.id],
    );
    const r = result.rows[0];
    if (!r) throw new Error("This tutor profile is not available.");
    return {
      id: String(r["id"]), name: String(r["name"]), profileText: String(r["profile_text"] ?? ""),
      subjects: (r["subjects"] as string[] | null) ?? [],
      gradeBand: r["grade_band"] ? String(r["grade_band"]) : null,
      priceEtb: r["price_etb"] ? Number(r["price_etb"]) : null,
      bio: r["bio"] ? String(r["bio"]) : null,
      verified: Boolean(r["degree_verified"] && r["experience_verified"] && r["references_verified"] && r["background_verified"]),
      verifiedAt: r["verified_at"] ? String(r["verified_at"]) : null,
      expiresAt: r["expires_at"] ? String(r["expires_at"]) : null,
    };
  });

async function requireAdmin() {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  setResponseHeader("Cache-Control", "private, no-store");
  return requireAccount(getRequest().headers, true);
}

/** Admin: list all tutor profiles for review. */
export const listTutorProfilesForReview = createServerFn({ method: "GET" })
  .handler(async (): Promise<Array<{
    id: string; name: string; email: string; status: ProfileStatus; subjects: string[];
    gradeBand: string | null; priceEtb: number | null; bio: string | null;
    degreeVerified: boolean; experienceVerified: boolean; referencesVerified: boolean;
    backgroundVerified: boolean; verifiedBy: string | null; verifiedAt: string | null;
    expiresAt: string | null; createdAt: string;
  }>> => {
    await requireAdmin();
    const { accountSql } = await import("./account-db.server");
    const result = await accountSql(
      `select p.id,u.name,u.email,p.status,p.subjects,p.grade_band,p.price_etb,p.bio,
              p.degree_verified,p.experience_verified,p.references_verified,p.background_verified,
              p.verified_by,p.verified_at,p.expires_at,p.created_at
         from public.bpt_tutor_profiles p
         join public.bpt_user u on u.id=p.user_id
        order by case p.status when 'pending_review' then 0 when 'draft' then 1
                     when 'approved' then 2 when 'expired' then 3 when 'rejected' then 4 else 5 end,
                 p.created_at desc
        limit 200`,
    );
    return result.rows.map((r) => ({
      id: String(r["id"]), name: String(r["name"]), email: String(r["email"]),
      status: String(r["status"]) as ProfileStatus,
      subjects: (r["subjects"] as string[] | null) ?? [],
      gradeBand: r["grade_band"] ? String(r["grade_band"]) : null,
      priceEtb: r["price_etb"] ? Number(r["price_etb"]) : null,
      bio: r["bio"] ? String(r["bio"]) : null,
      degreeVerified: Boolean(r["degree_verified"]),
      experienceVerified: Boolean(r["experience_verified"]),
      referencesVerified: Boolean(r["references_verified"]),
      backgroundVerified: Boolean(r["background_verified"]),
      verifiedBy: r["verified_by"] ? String(r["verified_by"]) : null,
      verifiedAt: r["verified_at"] ? String(r["verified_at"]) : null,
      expiresAt: r["expires_at"] ? String(r["expires_at"]) : null,
      createdAt: String(r["created_at"]),
    }));
  });

/** Admin: approve or reject a tutor profile with verification checklist + audit. */
export const reviewTutorProfile = createServerFn({ method: "POST" })
  .validator((d) => z.object({
    id: z.string().uuid(),
    decision: z.enum(["approve", "reject", "suspend", "reactivate"]),
    degreeVerified: z.boolean(),
    experienceVerified: z.boolean(),
    referencesVerified: z.boolean(),
    backgroundVerified: z.boolean(),
    note: z.string().trim().max(2000).optional().default(""),
    expiresInDays: z.coerce.number().int().min(1).max(3650).optional().default(365),
  }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const admin = await requireAdmin();
    const { accountSql } = await import("./account-db.server");
    const adminUserId = admin.user.id;

    const profile = await accountSql(
      "select id,status,user_id from public.bpt_tutor_profiles where id=$1 for update",
      [data.id],
    );
    const row = profile.rows[0];
    if (!row) throw new Error("Tutor profile not found.");

    const now = new Date();
    const expiresAt = new Date(now.getTime() + data.expiresInDays * 24 * 60 * 60 * 1000).toISOString();

    let newStatus: ProfileStatus;
    let eventType: "approved" | "rejected" | "suspended" | "reactivated";
    let note = data.note;

    if (data.decision === "approve") {
      newStatus = "approved";
      eventType = "approved";
      note = `Approved. Verification: degree=${data.degreeVerified}, experience=${data.experienceVerified}, references=${data.referencesVerified}, background=${data.backgroundVerified}.${data.note ? ` Admin note: ${data.note}` : ""}`;
      await accountSql(
        `update public.bpt_tutor_profiles
           set status='approved', degree_verified=$2, experience_verified=$3, references_verified=$4,
               background_verified=$5, verified_by=$6, verified_at=$7, expires_at=$8
         where id=$1`,
        [data.id, data.degreeVerified, data.experienceVerified, data.referencesVerified,
          data.backgroundVerified, adminUserId, now.toISOString(), expiresAt],
      );
    } else if (data.decision === "reject") {
      newStatus = "rejected";
      eventType = "rejected";
      note = `Rejected.${data.note ? ` Reason: ${data.note}` : ""}`;
      await accountSql(
        `update public.bpt_tutor_profiles
           set status='rejected', degree_verified=false, experience_verified=false,
               references_verified=false, background_verified=false, verified_by=null,
               verified_at=null, expires_at=null
         where id=$1`,
        [data.id],
      );
    } else if (data.decision === "suspend") {
      newStatus = "suspended";
      eventType = "suspended";
      note = `Suspended.${data.note ? ` Reason: ${data.note}` : ""}`;
      await accountSql(
        `update public.bpt_tutor_profiles
           set status='suspended'
         where id=$1`,
        [data.id],
      );
    } else {
      newStatus = "approved";
      eventType = "reactivated";
      note = `Reactivated.${data.note ? ` Admin note: ${data.note}` : ""}`;
      await accountSql(
        `update public.bpt_tutor_profiles
           set status='approved', degree_verified=$2, experience_verified=$3, references_verified=$4,
               background_verified=$5, verified_by=$6, verified_at=$7, expires_at=$8
         where id=$1`,
        [data.id, data.degreeVerified, data.experienceVerified, data.referencesVerified,
          data.backgroundVerified, adminUserId, now.toISOString(), expiresAt],
      );
    }

    await accountSql(
      "insert into public.bpt_tutor_profile_audit(profile_id,actor_id,event_type,note) values($1,$2,$3,$4)",
      [data.id, adminUserId, eventType, note],
    );

    // Audit log: admin reviewed tutor profile.
    try {
      const actionLabels: Record<string, string> = {
        approve: "approved",
        reject: "rejected",
        suspend: "suspended",
        reactivate: "reactivated",
      };
      await accountSql(
        "select public.audit_log($1,$2,$3,$4,'tutor_profile',$5,null,$6,$7,$8)",
        [adminUserId, admin.user.name, admin.user.email, "admin",
         String(data.id), eventType,
         `${actionLabels[data.decision] ?? data.decision} tutor profile. Verification: degree=${data.degreeVerified}, experience=${data.experienceVerified}, references=${data.referencesVerified}, background=${data.backgroundVerified}.`,
         JSON.stringify({ decision: data.decision, degreeVerified: data.degreeVerified, experienceVerified: data.experienceVerified, referencesVerified: data.referencesVerified, backgroundVerified: data.backgroundVerified, note: data.note, expiresInDays: data.expiresInDays })],
      );
    } catch {
      // Audit log failure must not break the review.
    }

    return { ok: true };
  });
