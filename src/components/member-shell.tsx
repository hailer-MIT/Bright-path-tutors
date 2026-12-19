import { Activity, BookOpen, CalendarDays, ClipboardCheck, CreditCard, FileText, LayoutDashboard, Mail, MessageCircle, Settings2, Star, UserRound, Users, FolderOpen, Menu, X, ShieldCheck } from "lucide-react";
import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Logo, LanguageSwitch, ProfileMenu } from "@/components/site-chrome";
import { T, useLang } from "@/lib/i18n";
import type { DashboardRole } from "@/lib/dashboard-counts.functions";

type MemberAccount = { user: { name: string; email: string; createdAt?: string }; roles: string[] };
type NavIcon = typeof LayoutDashboard;
/** Section links carry `?section=…`; plain links need no query string. */
type NavItem =
  | { kind: "section"; path: "/admin" | "/student" | "/tutor" | "/account"; section: string; label: string; icon: NavIcon }
  | { kind: "plain"; path: "/tutor-profile"; label: string; icon: NavIcon };

const parentNav: NavItem[] = [
  { kind: "section", path: "/account", section: "overview", label: "Overview", icon: LayoutDashboard },
  { kind: "section", path: "/account", section: "profile", label: "Personal details", icon: UserRound },
  { kind: "section", path: "/account", section: "family", label: "Family and children", icon: Users },
  { kind: "section", path: "/account", section: "telegram", label: "Telegram link", icon: MessageCircle },
  { kind: "section", path: "/account", section: "classes", label: "Classes and progress", icon: BookOpen },
  { kind: "section", path: "/account", section: "resources", label: "Course resources", icon: FolderOpen },
  { kind: "section", path: "/account", section: "testimonials", label: "Testimonials", icon: Star },
  { kind: "section", path: "/account", section: "payments", label: "Payments and plans", icon: CreditCard },
];

const studentNav: NavItem[] = [
  { kind: "section", path: "/student", section: "overview", label: "Overview", icon: LayoutDashboard },
  { kind: "section", path: "/student", section: "classes", label: "My classes and progress", icon: BookOpen },
  { kind: "section", path: "/student", section: "resources", label: "Course resources", icon: FolderOpen },
  { kind: "section", path: "/account", section: "profile", label: "Account details", icon: UserRound },
  { kind: "section", path: "/account", section: "testimonials", label: "Testimonials", icon: Star },
  { kind: "section", path: "/account", section: "payments", label: "Payments and plans", icon: CreditCard },
  { kind: "section", path: "/account", section: "telegram", label: "Telegram link", icon: MessageCircle },
];

const tutorNav: NavItem[] = [
  { kind: "section", path: "/tutor", section: "overview", label: "Overview", icon: LayoutDashboard },
  { kind: "plain", path: "/tutor-profile", label: "My profile", icon: UserRound },
  { kind: "section", path: "/tutor", section: "students", label: "My students", icon: Users },
  { kind: "section", path: "/tutor", section: "classes", label: "My classes", icon: CalendarDays },
  { kind: "section", path: "/tutor", section: "resources", label: "Course resources", icon: FolderOpen },
  { kind: "section", path: "/account", section: "profile", label: "Account details", icon: UserRound },
  { kind: "section", path: "/account", section: "telegram", label: "Telegram link", icon: MessageCircle },
];

const adminNav: NavItem[] = [
  { kind: "section", path: "/admin", section: "overview", label: "Overview", icon: LayoutDashboard },
  { kind: "section", path: "/admin", section: "audit-log", label: "Audit log", icon: Activity },
  { kind: "section", path: "/admin", section: "applications", label: "Tutor applications", icon: ClipboardCheck },
  { kind: "section", path: "/admin", section: "tutor-profiles", label: "Tutor profiles", icon: UserRound },
  { kind: "section", path: "/admin", section: "email-alerts", label: "Email alerts", icon: Mail },
  { kind: "section", path: "/admin", section: "policies", label: "Policies", icon: FileText },
  { kind: "section", path: "/admin", section: "lesson-requests", label: "Lesson requests", icon: BookOpen },
  { kind: "section", path: "/admin", section: "support", label: "Support inbox", icon: MessageCircle },
  { kind: "section", path: "/admin", section: "telegram-users", label: "Telegram users", icon: Users },
  { kind: "section", path: "/admin", section: "classes", label: "Class calendar", icon: CalendarDays },
  { kind: "section", path: "/admin", section: "plans", label: "Subscription plans", icon: FileText },
  { kind: "section", path: "/admin", section: "billing", label: "Billing settings", icon: Settings2 },
  { kind: "section", path: "/admin", section: "payments", label: "Payment review", icon: CreditCard },
  { kind: "section", path: "/admin", section: "requests", label: "Telegram requests", icon: MessageCircle },
  { kind: "section", path: "/admin", section: "testimonials", label: "Testimonial moderation", icon: Star },
  { kind: "section", path: "/admin", section: "resources", label: "Course resources", icon: FolderOpen },
  { kind: "section", path: "/admin", section: "roles", label: "Account roles", icon: ShieldCheck },
  { kind: "section", path: "/account", section: "profile", label: "Account details", icon: UserRound },
];

function navGroupsFor(roles: string[]) {
  return [
    ...(roles.includes("parent") ? [{ label: "Parent", items: parentNav }] : []),
    ...(roles.includes("student") ? [{ label: "Student", items: studentNav }] : []),
    ...(roles.includes("tutor") ? [{ label: "Tutor", items: tutorNav }] : []),
    ...(roles.includes("admin") ? [{ label: "Admin", items: adminNav }] : []),
  ];
}

const NAV_SCROLL_KEY = "raey-sidebar-scroll";

/** Stable key for a nav destination: "path?section" or just "path". */
function navKey(item: NavItem): string {
  return item.kind === "section" ? `${item.path}?section=${item.section}` : item.path;
}

function isActive(item: NavItem, pathname: string, section: string): boolean {
  if (pathname !== item.path) return false;
  return item.kind === "section" ? section === item.section : true;
}

function NavLink({ item, active, badge, onNavigate }: { item: NavItem; active: boolean; badge?: number | undefined; onNavigate: () => void }) {
  const { t } = useLang();
  const className = `flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-sidebar-accent ${active ? "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary" : ""}`;
  const count = typeof badge === "number" && badge > 0 ? badge : 0;
  const label = count > 0 ? `${t(item.label)} — ${count}` : t(item.label);
  const content = <>
    <item.icon className="h-4 w-4 shrink-0" />
    <span className="truncate">{t(item.label)}</span>
    {count > 0 && (
      <span className="ml-auto shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-semibold leading-none text-primary-foreground" aria-hidden="true">
        {count > 99 ? "99+" : count}
      </span>
    )}
  </>;
  return item.kind === "section" ? (
    <Link to={item.path} search={{ section: item.section }} onClick={onNavigate} aria-current={active ? "page" : undefined} aria-label={label} className={className}>
      {content}
    </Link>
  ) : (
    <Link to={item.path} onClick={onNavigate} aria-current={active ? "page" : undefined} aria-label={label} className={className}>
      {content}
    </Link>
  );
}

export function MemberShell({ account, counts, children }: { account: MemberAccount; counts?: { byRole: Partial<Record<DashboardRole, Record<string, number | null>>> } | null; children: React.ReactNode }) {
  const groups = navGroupsFor(account.roles);
  const location = useLocation();
  const { t } = useLang();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const currentSection = (location.search as { section?: string }).section ?? "overview";

  // Restore the sidebar scroll position after a route change instead of jumping to the top.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    try {
      const saved = window.sessionStorage.getItem(NAV_SCROLL_KEY);
      if (saved) nav.scrollTop = Number(saved) || 0;
    } catch {
      /* Private mode: scroll position simply is not remembered. */
    }
    const onScroll = () => {
      try {
        window.sessionStorage.setItem(NAV_SCROLL_KEY, String(nav.scrollTop));
      } catch {
        /* Ignore storage failures. */
      }
    };
    nav.addEventListener("scroll", onScroll, { passive: true });
    return () => nav.removeEventListener("scroll", onScroll);
  }, []);

  // Keep the clicked item visible without scrolling the page itself.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const current = nav.querySelector<HTMLElement>('[aria-current="page"]');
    if (!current) return;
    const navBox = nav.getBoundingClientRect();
    const box = current.getBoundingClientRect();
    if (box.top < navBox.top) nav.scrollTop -= navBox.top - box.top + 8;
    else if (box.bottom > navBox.bottom) nav.scrollTop += box.bottom - navBox.bottom + 8;
  }, [location.pathname, currentSection]);

  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 z-40 bg-sidebar text-sidebar-foreground md:fixed md:inset-y-0 md:left-0 md:flex md:w-64 md:flex-col md:overflow-hidden">
        <div className="flex items-center justify-between gap-3 p-3 md:p-4">
          <div className="rounded-lg bg-background px-2 py-1"><Logo /></div>
          <div className="flex items-center gap-2 md:hidden"><LanguageSwitch /><button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={t(mobileOpen ? "Close navigation" : "Open navigation")} aria-expanded={mobileOpen} onClick={() => setMobileOpen((open) => !open)}>{mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button></div>
        </div>
      <nav ref={navRef} aria-label={t("Dashboard navigation")} className={`${mobileOpen ? "flex" : "hidden"} max-h-[70vh] flex-col gap-1 overflow-y-auto px-2 pb-2 md:flex md:max-h-none md:min-h-0 md:flex-1 md:pb-2`}>
          {groups.map((group) => {
            const roleCounts = counts?.byRole[group.label.toLowerCase() as DashboardRole];
            return <div key={group.label} className="space-y-1">
            <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/60">{t(group.label)}</p>
            {group.items.map((item) => (
              <NavLink
                key={`${group.label}-${navKey(item)}`}
                item={item}
                active={isActive(item, location.pathname, currentSection)}
                badge={item.kind === "section" ? roleCounts?.[item.section] ?? undefined : undefined}
                onNavigate={() => setMobileOpen(false)}
              />
            ))}
          </div>;
          })}
        </nav>
        <div className="hidden shrink-0 border-t border-sidebar-border px-3 py-2 md:block"><LanguageSwitch /></div>
      </aside>
      <div className="min-w-0 flex-1 md:ml-64"><header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background/90 px-4 backdrop-blur md:px-8"><p className="font-medium"><T>Dashboard</T></p><ProfileMenu name={account.user.name || account.user.email} email={account.user.email} isAdmin={account.roles.includes("admin")} /></header><main className="p-4 md:p-8">{children}</main></div>
    </div>
  );
}
