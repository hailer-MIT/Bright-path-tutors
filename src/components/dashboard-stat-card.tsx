import { BookOpen, CalendarDays, ClipboardCheck, CreditCard, FolderOpen, MessageCircle, Star, UserRound, Users } from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { DashboardRole } from "@/lib/dashboard-counts.functions";
import { T, useLang } from "@/lib/i18n";

type Counts = Record<string, number | null>;
type StatIcon = typeof CalendarDays;
type StatLink = { path: "/admin" | "/student" | "/tutor" | "/account"; section: string };

type Stat = { key: string; label: string; icon: StatIcon; link: StatLink; hint?: string };

const adminStats: Stat[] = [
  { key: "applications", label: "Pending applications", icon: ClipboardCheck, link: { path: "/admin", section: "applications" } },
  { key: "approved-applications", label: "Approved applications", icon: ClipboardCheck, link: { path: "/admin", section: "applications" } },
  { key: "tutor-profiles", label: "Profiles to review", icon: UserRound, link: { path: "/admin", section: "tutor-profiles" } },
  { key: "lesson-requests", label: "New lesson requests", icon: BookOpen, link: { path: "/admin", section: "lesson-requests" } },
  { key: "support", label: "Open support tickets", icon: MessageCircle, link: { path: "/admin", section: "support" } },
  { key: "payments", label: "Payments to review", icon: CreditCard, link: { path: "/admin", section: "payments" } },
  { key: "requests", label: "Open Telegram requests", icon: MessageCircle, link: { path: "/admin", section: "requests" } },
  { key: "testimonials", label: "Testimonials to moderate", icon: Star, link: { path: "/admin", section: "testimonials" } },
  { key: "resources", label: "Resources to review", icon: FolderOpen, link: { path: "/admin", section: "resources" } },
  { key: "email-alerts", label: "Email delivery issues", icon: MessageCircle, link: { path: "/admin", section: "email-alerts" } },
];

const tutorStats: Stat[] = [
  { key: "classes", label: "Upcoming classes", icon: CalendarDays, link: { path: "/tutor", section: "classes" } },
  { key: "students", label: "Students", icon: Users, link: { path: "/tutor", section: "students" } },
  { key: "resources", label: "Resources awaiting review", icon: FolderOpen, link: { path: "/tutor", section: "resources" } },
];

const studentStats: Stat[] = [
  { key: "classes", label: "Upcoming classes", icon: CalendarDays, link: { path: "/student", section: "classes" } },
  { key: "payments", label: "Pending payments", icon: CreditCard, link: { path: "/account", section: "payments" } },
];

const parentStats: Stat[] = [
  { key: "family", label: "Children", icon: Users, link: { path: "/account", section: "family" } },
  { key: "classes", label: "Upcoming classes", icon: CalendarDays, link: { path: "/account", section: "classes" } },
  { key: "payments", label: "Pending payments", icon: CreditCard, link: { path: "/account", section: "payments" } },
];

const STATS: Record<DashboardRole, Stat[]> = { admin: adminStats, tutor: tutorStats, student: studentStats, parent: parentStats };

/**
 * Single overview tile. `value === null` means the count could not be loaded, which is shown
 * as "Unavailable" instead of a misleading zero. The whole tile is a link to the filtered list.
 */
export function DashboardStatCard({ stat, value }: { stat: Stat; value: number | null }) {
  const { t } = useLang();
  const unavailable = value === null;
  return (
    <Link
      to={stat.link.path}
      search={{ section: stat.link.section }}
      className="group flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/60 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="rounded-lg bg-secondary p-2 text-secondary-foreground" aria-hidden="true"><stat.icon className="h-5 w-5" /></span>
      <span className="min-w-0">
        <span className="block truncate text-sm text-muted-foreground">{t(stat.label)}</span>
        <span className="block text-2xl font-semibold tabular-nums" aria-label={unavailable ? t("Unavailable") : `${t(stat.label)}: ${value}`}>
          {unavailable ? <span className="text-base font-medium text-muted-foreground">{t("Unavailable")}</span> : value}
        </span>
      </span>
    </Link>
  );
}

/** Role-scoped overview grid: only the signed-in role's counters are rendered. */
export function DashboardStatGrid({ role, counts }: { role: DashboardRole; counts: Counts }) {
  const stats = STATS[role] ?? [];
  if (!stats.length) return null;
  return (
    <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat) => <DashboardStatCard key={stat.key} stat={stat} value={counts[stat.key] ?? null} />)}
    </div>
  );
}
