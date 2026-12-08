import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const MAX_BYTES = 20 * 1024 * 1024;
const cleanName = (value: string) => value.replace(/[\u0000-\u001f\u007f]/g, "").split(/[\\/]/).pop()?.trim().slice(0, 180) || "course-resource.pdf";

export const Route = createFileRoute("/api/account/tutor-resource")({
  server: { handlers: {
    POST: async ({ request }) => {
      try {
        const origin = request.headers.get("origin");
        if (!origin || new URL(origin).origin !== new URL(request.url).origin) return new Response("Forbidden", { status: 403 });
        const { requireAccount } = await import("@/lib/accounts.server");
        const account = await requireAccount(request.headers);
        if (!account.roles.includes("tutor")) return new Response("Approved tutor access is required.", { status: 403 });
        const form = await request.formData();
        const title = String(form.get("title") ?? "").trim();
        const subject = String(form.get("subject") ?? "").trim();
        const grade = String(form.get("grade") ?? "").trim();
        const notes = String(form.get("notes") ?? "").trim();
        const resourceType = String(form.get("type") ?? "");
        const language = String(form.get("language") ?? "");
        const visibility = String(form.get("visibility") ?? "");
        let recipients: { kind: "student" | "managed_child"; id: string }[] = [];
        try {
          const parsed = JSON.parse(String(form.get("recipients") ?? "[]")) as unknown;
          recipients = z.array(z.object({ kind: z.enum(["student", "managed_child"]), id: z.string().uuid() })).max(100).parse(parsed);
          recipients = [...new Map(recipients.map((item) => [`${item.kind}:${item.id}`, item])).values()];
        } catch { return new Response("Choose valid students for this resource.", { status: 400 }); }
        const file = form.get("file");
        if (title.length < 2 || title.length > 120 || !subject || subject.length > 80 || !grade || grade.length > 40 || notes.length > 1200) return new Response("Add a title, subject, grade, and valid notes.", { status: 400 });
        if (!["notes", "practice", "answer_key", "lesson", "exam_exercise", "exam_answer"].includes(resourceType) || !["en", "am"].includes(language) || !["all_students", "selected_students"].includes(visibility)) return new Response("Choose a resource type, language, and access level.", { status: 400 });
        if (visibility === "selected_students" && !recipients.length) return new Response("Choose at least one student for private access.", { status: 400 });
        if (visibility === "all_students") recipients = [];
        if (!(file instanceof File) || file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) return new Response("Only PDF course files are accepted.", { status: 400 });
        if (file.size === 0 || file.size > MAX_BYTES) return new Response("Course PDFs must be 20 MB or smaller.", { status: 400 });
        const bytes = new Uint8Array(await file.arrayBuffer());
        const { checkResourcePdf, privateBucket } = await import("@/lib/uploads.server");
        const validation = checkResourcePdf(file.size, bytes);
        if (validation) return new Response(validation, { status: 400 });
        const { accountSql } = await import("@/lib/account-db.server");
        const { rows: tutorRows } = await accountSql("select 1 from public.bpt_tutor_accounts where user_id=$1 and active=true limit 1", [account.user.id]);
        if (!tutorRows.length) return new Response("An active approved tutor account is required.", { status: 403 });
        const { rows: usage } = await accountSql("select count(*)::integer as files,coalesce(sum(file_size),0)::bigint as bytes from public.bpt_tutor_resources where tutor_user_id=$1", [account.user.id]);
        if (Number(usage[0]?.["files"] ?? 0) >= 100 || Number(usage[0]?.["bytes"] ?? 0) + file.size > 200 * 1024 * 1024) return new Response("Your course resource storage limit has been reached. Contact an administrator.", { status: 413 });
        const bucket = await privateBucket();
        if (!bucket) return new Response("Private course uploads are not configured on this server.", { status: 503 });
        const objectKey = `tutor-resources/${account.user.id}/${crypto.randomUUID()}.pdf`;
        const originalName = cleanName(file.name);
        await bucket.put(objectKey, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, { httpMetadata: { contentType: "application/pdf" } });
        try {
          const { rows } = await accountSql(
            `with requested as (
               select distinct x.kind,x.learner_id from jsonb_to_recordset($12::jsonb) as x(kind text,learner_id uuid)
             ), eligible as (
               select distinct x.kind,x.learner_id from requested x
               join public.bpt_classes c on c.tutor_user_id=$1 and c.status<>'cancelled'
                 and ((x.kind='student' and c.student_user_id=x.learner_id) or (x.kind='managed_child' and c.managed_child_id=x.learner_id))
               join public.bpt_subscriptions s on s.id=c.subscription_id and s.status='active' and s.starts_at<=now() and s.ends_at>now()
             ), added as (
               insert into public.bpt_tutor_resources(tutor_user_id,title,subject,grade,resource_type,language,original_name,object_key,file_size,visibility,notes)
               select $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11 from public.bpt_tutor_accounts ta
               where ta.user_id=$1 and ta.active=true and ($10='all_students' or (jsonb_array_length($12::jsonb)>0 and (select count(*) from eligible)=(select count(*) from requested)) returning id
             ), recipients_added as (
               insert into public.bpt_tutor_resource_recipients(resource_id,student_user_id,managed_child_id)
               select a.id,case when e.kind='student' then e.learner_id end,case when e.kind='managed_child' then e.learner_id end from added a cross join eligible e where $10='selected_students'
               returning resource_id
             ), logged as (insert into public.bpt_tutor_resource_events(resource_id,actor_id,action) select id,$1,'uploaded' from added returning resource_id)
             select added.id from added join logged on logged.resource_id=added.id
             where $10='all_students' or exists(select 1 from recipients_added where resource_id=added.id)`,
            [account.user.id, title, subject, grade, resourceType, language, originalName, objectKey, file.size, visibility, notes, JSON.stringify(recipients.map((item) => ({ kind: item.kind, learner_id: item.id })))],
          );
          if (!rows.length) throw new Error("The tutor account is no longer active.");
        } catch (error) {
          if (bucket.delete) await bucket.delete(objectKey).catch(() => undefined);
          throw error;
        }
        return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unable to save the course resource.";
        return new Response(message.includes("Sign in") || message.includes("confirmed email") ? message : "Unable to save the course resource. Please try again.", { status: message.includes("Sign in") || message.includes("confirmed email") ? 401 : 500 });
      }
    },
  } },
});
