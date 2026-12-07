import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type TutorResource = {
  id: string; title: string; subject: string; grade: string; type: "notes" | "practice" | "answer_key";
  language: "en" | "am"; filename: string; size: number; status: "pending" | "published" | "rejected" | "archived";
  reviewNote: string; tutorName: string; createdAt: string;
};

export const getTutorResources = createServerFn({ method: "GET" }).handler(async () => {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  const { accountSql } = await import("./account-db.server");
  const account = await requireAccount(getRequest().headers);
  if (!account.roles.some((role) => ["student", "parent", "tutor", "admin"].includes(role))) return [] as TutorResource[];
  setResponseHeader("Cache-Control", "private, no-store");
  const { rows } = await accountSql(
    `select r.id,r.tutor_user_id,r.title,r.subject,r.grade,r.resource_type,r.language,r.original_name,r.file_size,r.status,r.review_note,r.created_at,u.name as tutor_name
     from public.bpt_tutor_resources r join public.bpt_user u on u.id=r.tutor_user_id
     where $2::boolean or r.tutor_user_id=$1 or (r.status='published' and exists (
       select 1 from public.bpt_classes c join public.bpt_subscriptions s on s.id=c.subscription_id join public.bpt_tutor_accounts ta on ta.user_id=c.tutor_user_id and ta.active=true
       where c.tutor_user_id=r.tutor_user_id and c.status<>'cancelled' and s.status='active' and s.starts_at<=now() and s.ends_at>now()
         and ((c.student_user_id=$1) or exists(select 1 from public.bpt_family_relationships f where f.parent_id=$1 and f.student_id=c.student_user_id and f.status='accepted')
           or exists(select 1 from public.bpt_managed_children mc where mc.parent_id=$1 and mc.id=c.managed_child_id and mc.active=true))
     )) order by r.created_at desc limit 200`,
    [account.user.id, account.roles.includes("admin")],
  );
  return rows.map((r) => ({
    id: String(r["id"]), title: String(r["title"]), subject: String(r["subject"]), grade: String(r["grade"]),
    type: String(r["resource_type"]) as TutorResource["type"], language: String(r["language"]) as TutorResource["language"],
    filename: String(r["original_name"]), size: Number(r["file_size"]), status: String(r["status"]) as TutorResource["status"],
    reviewNote: account.roles.includes("admin") || String(r["tutor_user_id"]) === account.user.id ? String(r["review_note"] ?? "") : "",
    tutorName: String(r["tutor_name"]), createdAt: String(r["created_at"]),
  }));
});

export const reviewTutorResource = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid(), status: z.enum(["published", "rejected", "archived"]), note: z.string().trim().max(1000).default("") }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    const admin = await requireAccount(getRequest().headers, true);
    const { rows } = await accountSql(
      `with changed as (update public.bpt_tutor_resources set status=$2,reviewer_id=$3,reviewed_at=now(),review_note=$4,updated_at=now()
         where id=$1 and ((status='pending' and $2 in ('published','rejected')) or (status='published' and $2='archived') or (status='archived' and $2='published')) returning id,status), logged as (
         insert into public.bpt_tutor_resource_events(resource_id,actor_id,action,note) select id,$3,status,$4 from changed returning resource_id
       ) select changed.id from changed join logged on logged.resource_id=changed.id`,
      [data.id, data.status, admin.user.id, data.note],
    );
    if (!rows.length) throw new Error("This resource is no longer waiting for review.");
    return { ok: true };
  });

