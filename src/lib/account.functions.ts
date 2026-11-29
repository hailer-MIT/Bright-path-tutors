import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "./roles.server";



export const getMe = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: profile }, { data: roles }] = await Promise.all([
      context.supabase.from("profiles").select("display_name, language").eq("id", context.userId).maybeSingle(),
      context.supabase.from("user_roles").select("role").eq("user_id", context.userId),
    ]);
    return {
      userId: context.userId,
      email: (context.claims["email"] as string | undefined) ?? null,
      displayName: profile?.display_name ?? null,
      language: (profile?.language ?? "en") as "en" | "am",
      roles: (roles ?? []).map((r) => r.role),
    };
  });

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ displayName: z.string().trim().min(1).max(80), language: z.enum(["en", "am"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("profiles")
      .update({ display_name: data.displayName, language: data.language, updated_at: new Date().toISOString() })
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const applicationSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(30),
  telegramUsername: z.string().trim().max(40).optional(),
  subjects: z.array(z.string().max(60)).min(1).max(20),
  yearsExperience: z.number().int().min(0).max(60),
  bio: z.string().max(2000).optional(),
  references: z.string().max(2000).optional(),
});

export const submitApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => applicationSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("tutor_applications").insert({
      user_id: context.userId,
      full_name: data.fullName,
      phone: data.phone,
      telegram_username: data.telegramUsername || null,
      subjects: data.subjects,
      years_experience: data.yearsExperience,
      bio: data.bio || null,
      references_text: data.references || null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const myApplications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("tutor_applications")
      .select("id, subjects, status, created_at").eq("user_id", context.userId).order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  });

export const listApplications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data, error } = await context.supabase.from("tutor_applications")
      .select("id, full_name, phone, telegram_username, subjects, years_experience, bio, references_text, status, created_at")
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error(error.message);
    return data;
  });

export const reviewApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), status: z.enum(["approved", "rejected"]) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { data: app, error } = await context.supabase.from("tutor_applications")
      .update({ status: data.status, reviewed_by: context.userId, reviewed_at: new Date().toISOString() })
      .eq("id", data.id).eq("status", "pending").select("user_id").maybeSingle();
    if (error) throw new Error(error.message);
    if (!app) throw new Error("Application not found or already reviewed");
    if (data.status === "approved") {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error: rErr } = await supabaseAdmin.from("user_roles").upsert({ user_id: app.user_id, role: "teacher" }, { onConflict: "user_id,role" });
      if (rErr) throw new Error(rErr.message);
    }
    return { ok: true };
  });

export const listInvitations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("family_invitations")
      .select("id, inviter_id, invitee_email, relation, status, created_at").order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((i) => ({ ...i, sentByMe: i.inviter_id === context.userId }));
  });

export const sendInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ email: z.string().trim().email().max(200), relation: z.enum(["student", "parent"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("family_invitations")
      .insert({ inviter_id: context.userId, invitee_email: data.email.toLowerCase(), relation: data.relation });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const respondInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), accept: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: res, error } = await context.supabase.rpc("respond_family_invitation", { _id: data.id, _accept: data.accept });
    if (error) throw new Error(error.message);
    return { status: res };
  });

export const submitTestimonial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    authorName: z.string().trim().min(2).max(80),
    bodyEn: z.string().trim().max(600).optional(),
    bodyAm: z.string().trim().max(600).optional(),
  }).refine((v) => !!v.bodyEn || !!v.bodyAm, "Write it in English or Amharic").parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("testimonials").insert({
      author_id: context.userId, author_name: data.authorName, body_en: data.bodyEn || null, body_am: data.bodyAm || null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listPendingTestimonials = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data, error } = await context.supabase.from("testimonials")
      .select("id, author_name, body_en, body_am, created_at").eq("approved", false).order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  });

export const approveTestimonial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { error } = await context.supabase.from("testimonials").update({ approved: true }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
