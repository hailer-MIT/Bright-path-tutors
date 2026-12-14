import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const classInput = z.object({
  learnerKind: z.enum(["student", "managed_child"]),
  learnerId: z.string().uuid(),
  tutorUserId: z.string().uuid(),
  planSubscriptionId: z.string().uuid(),
  subject: z.string().trim().min(1).max(80),
  startsAt: z.string().datetime().refine((value) => Date.parse(value) > Date.now(), "Schedule a class in the future."),
  durationMinutes: z.union([z.literal(45), z.literal(60), z.literal(90)]),
  meetingProvider: z.enum(["zoom", "google_meet"]),
  meetingUrl: z.string().url().refine((value) => value.startsWith("https://")),
});

export const getMyClasses = createServerFn({ method: "GET" }).handler(async () => {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  const { accountSql } = await import("./account-db.server");
  const account = await requireAccount(getRequest().headers);
  setResponseHeader("Cache-Control", "private, no-store");
  const result = await accountSql(
    `select c.id,c.subject,c.starts_at,c.duration_minutes,c.meeting_provider,c.meeting_url,c.status,c.tutor_user_id,c.student_user_id,c.managed_child_id,
      t.name as tutor_name,coalesce(s.name,ch.name) as learner_name,
      a.status as attendance_status,a.note as attendance_note,p.content as progress_note
     from public.bpt_classes c
     join public.bpt_user t on t.id=c.tutor_user_id
     left join public.bpt_user s on s.id=c.student_user_id
     left join public.bpt_managed_children ch on ch.id=c.managed_child_id
     left join public.bpt_class_attendance a on a.class_id=c.id
     left join public.bpt_class_progress_notes p on p.class_id=c.id
     where $2::boolean
        or c.tutor_user_id=$1
        or c.student_user_id=$1
        or exists(select 1 from public.bpt_family_relationships f where f.parent_id=$1 and f.student_id=c.student_user_id and f.status='accepted')
        or exists(select 1 from public.bpt_managed_children mc where mc.id=c.managed_child_id and mc.parent_id=$1)
     order by c.starts_at desc limit 100`,
    [account.user.id, account.roles.includes("admin")],
  );
  return result.rows.map((r) => ({
    id: String(r["id"]), learnerId: String(r["student_user_id"] ?? r["managed_child_id"] ?? r["id"]), subject: String(r["subject"]), startsAt: String(r["starts_at"]),
    durationMinutes: Number(r["duration_minutes"]), provider: String(r["meeting_provider"]),
    meetingUrl: String(r["meeting_url"]), status: String(r["status"]),
    tutor: String(r["tutor_name"]), learner: String(r["learner_name"] ?? "Student"),
    attendance: String(r["attendance_status"] ?? ""), attendanceNote: String(r["attendance_note"] ?? ""),
    progressNote: String(r["progress_note"] ?? ""), canManage: account.roles.includes("admin") || String(r["tutor_user_id"]) === account.user.id,
  }));
});

/** Parent-only class list, deliberately excluding the user's tutor/student classes on multi-role accounts. */
export const getFamilyClasses = createServerFn({ method: "GET" }).handler(async () => {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  const { accountSql } = await import("./account-db.server");
  const account = await requireAccount(getRequest().headers);
  setResponseHeader("Cache-Control", "private, no-store");
  if (!account.roles.includes("parent")) return [];

  const result = await accountSql(
    `select c.id,c.subject,c.starts_at,c.duration_minutes,c.meeting_provider,c.meeting_url,c.status,c.tutor_user_id,c.student_user_id,c.managed_child_id,
      t.name as tutor_name,coalesce(s.name,ch.name) as learner_name,
      a.status as attendance_status,a.note as attendance_note,p.content as progress_note
     from public.bpt_classes c
     join public.bpt_user t on t.id=c.tutor_user_id
     left join public.bpt_user s on s.id=c.student_user_id
     left join public.bpt_managed_children ch on ch.id=c.managed_child_id
     left join public.bpt_class_attendance a on a.class_id=c.id
     left join public.bpt_class_progress_notes p on p.class_id=c.id
     where exists(select 1 from public.bpt_family_relationships f where f.parent_id=$1 and f.student_id=c.student_user_id and f.status='accepted')
        or exists(select 1 from public.bpt_managed_children mc where mc.id=c.managed_child_id and mc.parent_id=$1 and mc.active=true)
     order by c.starts_at desc limit 100`,
    [account.user.id],
  );
  return result.rows.map((r) => ({
    id: String(r["id"]), learnerId: String(r["student_user_id"] ?? r["managed_child_id"] ?? r["id"]), subject: String(r["subject"]), startsAt: String(r["starts_at"]),
    durationMinutes: Number(r["duration_minutes"]), provider: String(r["meeting_provider"]), meetingUrl: String(r["meeting_url"]), status: String(r["status"]),
    tutor: String(r["tutor_name"]), learner: String(r["learner_name"] ?? "Student"), attendance: String(r["attendance_status"] ?? ""), attendanceNote: String(r["attendance_note"] ?? ""),
    progressNote: String(r["progress_note"] ?? ""), canManage: false,
  }));
});

export const getClassSchedulingOptions = createServerFn({ method: "GET" }).handler(async () => {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  const { accountSql } = await import("./account-db.server");
  await requireAccount(getRequest().headers, true);
  setResponseHeader("Cache-Control", "private, no-store");
  const [subscriptions, tutors] = await Promise.all([
    accountSql(`select s.id,s.student_id,s.managed_child_id,coalesce(u.name,c.name,'Learner') as learner_name,
      coalesce(s.plan_snapshot->>'name','Plan') as plan_name,s.ends_at
      from public.bpt_subscriptions s left join public.bpt_user u on u.id=s.student_id
      left join public.bpt_managed_children c on c.id=s.managed_child_id
      where s.status='active' and s.starts_at<=now() and s.ends_at>now() order by s.ends_at limit 100`),
    accountSql(`select t.user_id,u.name from public.bpt_tutor_accounts t join public.bpt_user u on u.id=t.user_id where t.active=true order by u.name limit 100`),
  ]);
  return {
    subscriptions: subscriptions.rows.map((r) => ({ id: String(r["id"]), learnerId: String(r["student_id"] ?? r["managed_child_id"]), learnerKind: r["student_id"] ? "student" as const : "managed_child" as const, learner: String(r["learner_name"]), plan: String(r["plan_name"]), endsAt: String(r["ends_at"]) })),
    tutors: tutors.rows.map((r) => ({ id: String(r["user_id"]), name: String(r["name"]) })),
  };
});

export const scheduleClass = createServerFn({ method: "POST" })
  .validator((d) => classInput.parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    const account = await requireAccount(getRequest().headers, true);
    const learnerColumn = data.learnerKind === "student" ? "student_id" : "managed_child_id";
    const result = await accountSql(
      `with eligible as (
         select s.id,s.${learnerColumn} as learner_id,s.plan_snapshot
         from public.bpt_subscriptions s
         where s.id=$1 and s.status='active' and s.starts_at<=now() and s.ends_at>now()
           and s.${learnerColumn}=$2
           and exists(select 1 from public.bpt_tutor_accounts ta where ta.user_id=$3 and ta.active=true)
           and (s.plan_snapshot->>'sessions_included') ~ '^[1-9][0-9]*$'
       ),
       inserted as (
         insert into public.bpt_classes(subscription_id,tutor_user_id,student_user_id,managed_child_id,subject,starts_at,duration_minutes,meeting_provider,meeting_url,created_by)
         select e.id,$3,case when $4='student' then e.learner_id end,case when $4='managed_child' then e.learner_id end,$5,$6,$7,$8,$9,$10
         from eligible e
         where (select count(*) from public.bpt_classes old where old.subscription_id=e.id and old.status<>'cancelled') < (e.plan_snapshot->>'sessions_included')::integer
         returning id,tutor_user_id,student_user_id,managed_child_id,subject
       ), logged as (
         insert into public.bpt_class_events(class_id,actor_id,action)
         select id,$10,'created' from inserted returning id,class_id
       ), targets as (
         select distinct i.id as class_id,t.user_id from inserted i cross join lateral (
           select i.tutor_user_id as user_id
           union all select i.student_user_id where i.student_user_id is not null
           union all select f.parent_id from public.bpt_family_relationships f where f.student_id=i.student_user_id and f.status='accepted'
           union all select mc.parent_id from public.bpt_managed_children mc where mc.id=i.managed_child_id
         ) t join public.bpt_telegram_account_links link on link.user_id=t.user_id and link.revoked_at is null
       ), notified as (
         insert into public.bpt_telegram_notification_outbox(user_id,event_type,message_en,message_am,dedupe_key)
         select t.user_id,'class_scheduled','A new '||i.subject||' class is scheduled. Use /sessions in the Raey Tutors bot to view the time and join link.', 'አዲስ የ'||i.subject||' ትምህርት ተመድቧል። ሰዓቱንና የመቀላቀያ ሊንኩን ለማየት በRaey Tutors ቦት /sessions ይጠቀሙ።','class-scheduled:'||t.class_id||':'||t.user_id
         from targets t join inserted i on i.id=t.class_id on conflict(user_id,dedupe_key) do nothing returning user_id
       ) select i.id as class_id,n.user_id from inserted i join logged l on l.class_id=i.id left join notified n on true`,
      [data.planSubscriptionId, data.learnerId, data.tutorUserId, data.learnerKind, data.subject,
        data.startsAt, data.durationMinutes, data.meetingProvider, data.meetingUrl, account.user.id],
    );
    if (!result.rows.length) throw new Error("An active plan, linked tutor, or remaining session allowance could not be found.");
    const created = result.rows[0];
    const { dispatchTelegramNotifications } = await import("./telegram-notifications.server");
    await Promise.allSettled([...new Set(result.rows.map((r) => r["user_id"]).filter((id): id is string => typeof id === "string"))].map((id) => dispatchTelegramNotifications(id)));
    return { ok: true, id: created ? String(created["class_id"]) : "" };
  });

export const saveClassAttendance = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid(), status: z.enum(["present", "absent", "late", "excused"]), note: z.string().trim().max(1000).default("") }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    const account = await requireAccount(getRequest().headers);
    const result = await accountSql(
      `with allowed as (select id from public.bpt_classes where id=$1 and (tutor_user_id=$2 or exists(select 1 from public.bpt_roles where user_id=$2 and role='admin'))), saved as (
        insert into public.bpt_class_attendance(class_id,status,note,marked_by) select id,$3,$4,$2 from allowed
        on conflict(class_id) do update set status=excluded.status,note=excluded.note,marked_by=excluded.marked_by,updated_at=now() returning class_id
      ), logged as (insert into public.bpt_class_events(class_id,actor_id,action) select class_id,$2,'attendance_saved' from saved returning id,class_id), targets as (
        select distinct l.id as event_id,l.class_id,r.user_id,c.subject from logged l join public.bpt_classes c on c.id=l.class_id cross join lateral (
          select c.student_user_id as user_id where c.student_user_id is not null
          union all select f.parent_id from public.bpt_family_relationships f where f.student_id=c.student_user_id and f.status='accepted'
          union all select mc.parent_id from public.bpt_managed_children mc where mc.id=c.managed_child_id
        ) r join public.bpt_telegram_account_links link on link.user_id=r.user_id and link.revoked_at is null
      ), notified as (insert into public.bpt_telegram_notification_outbox(user_id,event_type,message_en,message_am,dedupe_key)
        select t.user_id,'attendance_saved','Attendance was updated for '||t.subject||'. Use /sessions to view it.','የ'||t.subject||' ትምህርት የመገኘት መረጃ ተዘምኗል። ለማየት /sessions ይጠቀሙ።','attendance:'||t.event_id||':'||t.user_id from targets t on conflict(user_id,dedupe_key) do nothing returning user_id,dedupe_key
      ) select l.class_id,n.user_id from logged l left join notified n on n.dedupe_key like 'attendance:'||l.id||':%'`,
      [data.id, account.user.id, data.status, data.note],
    );
    if (!result.rows.length) throw new Error("Class not found or tutor/admin access required.");
    const { dispatchTelegramNotifications } = await import("./telegram-notifications.server");
    await Promise.allSettled([...new Set(result.rows.map((r) => r["user_id"]).filter((id): id is string => typeof id === "string"))].map((id) => dispatchTelegramNotifications(id)));
    return { ok: true };
  });

export const saveClassProgressNote = createServerFn({ method: "POST" })
  .validator((d) => z.object({ id: z.string().uuid(), content: z.string().trim().min(1).max(3000) }).parse(d))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    const account = await requireAccount(getRequest().headers);
    const result = await accountSql(
      `with allowed as (select id from public.bpt_classes where id=$1 and (tutor_user_id=$2 or exists(select 1 from public.bpt_roles where user_id=$2 and role='admin'))), saved as (
        insert into public.bpt_class_progress_notes(class_id,content,updated_by) select id,$3,$2 from allowed
        on conflict(class_id) do update set content=excluded.content,updated_by=excluded.updated_by,updated_at=now() returning class_id
      ), logged as (insert into public.bpt_class_events(class_id,actor_id,action) select class_id,$2,'progress_note_saved' from saved returning id,class_id), targets as (
        select distinct l.id as event_id,l.class_id,r.user_id,c.subject from logged l join public.bpt_classes c on c.id=l.class_id cross join lateral (
          select c.student_user_id as user_id where c.student_user_id is not null
          union all select f.parent_id from public.bpt_family_relationships f where f.student_id=c.student_user_id and f.status='accepted'
          union all select mc.parent_id from public.bpt_managed_children mc where mc.id=c.managed_child_id
        ) r join public.bpt_telegram_account_links link on link.user_id=r.user_id and link.revoked_at is null
      ), notified as (insert into public.bpt_telegram_notification_outbox(user_id,event_type,message_en,message_am,dedupe_key)
        select t.user_id,'progress_note_saved','A tutor added a progress note for '||t.subject||'. Open your Raey Tutors account to read it.','አስተማሪው ስለ'||t.subject||' የእድገት ማስታወሻ አክሏል። ለማንበብ የRaey Tutors መለያዎን ይክፈቱ።','progress:'||t.event_id||':'||t.user_id from targets t on conflict(user_id,dedupe_key) do nothing returning user_id,dedupe_key
      ) select l.class_id,n.user_id from logged l left join notified n on n.dedupe_key like 'progress:'||l.id||':%'`,
      [data.id, account.user.id, data.content],
    );
    if (!result.rows.length) throw new Error("Class not found or tutor/admin access required.");
    const { dispatchTelegramNotifications } = await import("./telegram-notifications.server");
    await Promise.allSettled([...new Set(result.rows.map((r) => r["user_id"]).filter((id): id is string => typeof id === "string"))].map((id) => dispatchTelegramNotifications(id)));
    return { ok: true };
  });
