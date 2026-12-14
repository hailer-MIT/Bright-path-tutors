import { createServerFn } from "@tanstack/react-start";

/**
 * Role-aware dashboard counters.
 *
 * This module is read-only and computes each number for the *signed-in* role only, so a
 * multi-role account gets a separate map per role and cannot be shown counters for an
 * unassigned role. Each count is fetched independently: a
 * failing query returns `null` ("unavailable") instead of a misleading zero.
 */

export type DashboardRole = "admin" | "tutor" | "student" | "parent";

export type DashboardCounts = {
  /** Separate count map per role so multi-role accounts never see another role's counters. */
  byRole: Partial<Record<DashboardRole, Record<string, number | null>>>;
};

type Query = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

async function count(run: Query, sql: string, params: unknown[] = []): Promise<number | null> {
  try {
    const result = await run(sql, params);
    return Number(result.rows[0]?.["n"] ?? 0);
  } catch {
    // Never render a false zero: surface "unavailable" in the UI instead.
    return null;
  }
}

export const getDashboardCounts = createServerFn({ method: "GET" }).handler(async (): Promise<DashboardCounts> => {
  const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
  const { requireAccount } = await import("./accounts.server");
  const { accountSql } = await import("./account-db.server");
  const account = await requireAccount(getRequest().headers);
  setResponseHeader("Cache-Control", "private, no-store");
  const roles = account.roles.filter((value): value is DashboardRole =>
    value === "admin" || value === "tutor" || value === "student" || value === "parent",
  );
  const me = account.user.id;
  const byRole: DashboardCounts["byRole"] = {};

  if (roles.includes("admin")) {
    const [applications, approvedApplications, tutorProfiles, lessonRequests, support, payments, requests, testimonials, resources, emailAlerts] =
      await Promise.all([
        count(accountSql, "select count(*)::int as n from public.tutor_applications where status not in ('approved','rejected')"),
        count(accountSql, "select count(*)::int as n from public.tutor_applications where status='approved'"),
        count(accountSql, "select count(*)::int as n from public.bpt_tutor_profiles where status='pending_review'"),
        count(accountSql, "select count(*)::int as n from public.bpt_lesson_requests where status in ('new','contacted','scheduled')"),
        count(accountSql, "select count(*)::int as n from public.bpt_support_tickets where status in ('new','open','waiting')"),
        count(accountSql, "select count(*)::int as n from public.bpt_payment_requests where status='pending'"),
        count(accountSql, "select count(*)::int as n from public.bot_requests where status<>'resolved'"),
        count(accountSql, "select count(*)::int as n from public.bpt_testimonials where status='pending'"),
        count(accountSql, "select count(*)::int as n from public.bpt_tutor_resources where status='pending'"),
        count(accountSql, "select count(*)::int as n from public.bpt_notification_deliveries where channel='email' and status in ('failed','dead')"),
      ]);
    byRole.admin = {
        applications,
        "approved-applications": approvedApplications,
        "tutor-profiles": tutorProfiles,
        "lesson-requests": lessonRequests,
        support,
        payments,
        requests,
        testimonials,
        resources,
        "email-alerts": emailAlerts,
      };
  }

  if (roles.includes("tutor")) {
    const [classes, students, resources] = await Promise.all([
      count(
        accountSql,
        "select count(*)::int as n from public.bpt_classes where tutor_user_id=$1 and status='scheduled' and starts_at>=now()",
        [me],
      ),
      count(
        accountSql,
        "select count(distinct coalesce(student_user_id,managed_child_id))::int as n from public.bpt_classes where tutor_user_id=$1",
        [me],
      ),
      count(accountSql, "select count(*)::int as n from public.bpt_tutor_resources where tutor_user_id=$1 and status='pending'", [me]),
    ]);
    byRole.tutor = { classes, students, resources };
  }

  if (roles.includes("student")) {
    const [classes, payments] = await Promise.all([
      count(
        accountSql,
        "select count(*)::int as n from public.bpt_classes where student_user_id=$1 and status='scheduled' and starts_at>=now()",
        [me],
      ),
      count(
        accountSql,
        "select count(*)::int as n from public.bpt_payment_requests where (payer_id=$1 or student_id=$1) and status='pending'",
        [me],
      ),
    ]);
    byRole.student = { classes, payments };
  }

  // Parent counts include only the parent's active managed children and accepted links.
  if (roles.includes("parent")) {
    const [classes, payments, children] = await Promise.all([
      count(
        accountSql,
        `select count(*)::int as n from public.bpt_classes c
          where c.status='scheduled' and c.starts_at>=now()
            and (exists(select 1 from public.bpt_family_relationships f where f.parent_id=$1 and f.student_id=c.student_user_id and f.status='accepted')
                 or exists(select 1 from public.bpt_managed_children mc where mc.id=c.managed_child_id and mc.parent_id=$1 and mc.active=true))`,
        [me],
      ),
      count(accountSql, "select count(*)::int as n from public.bpt_payment_requests where payer_id=$1 and status='pending'", [me]),
      count(
        accountSql,
        `select (count(*) + coalesce((select count(*) from public.bpt_family_relationships where parent_id=$1 and status='accepted'),0))::int as n
           from public.bpt_managed_children where parent_id=$1 and active=true`,
        [me],
      ),
    ]);
    byRole.parent = { classes, payments, family: children };
  }
  return { byRole };
});
