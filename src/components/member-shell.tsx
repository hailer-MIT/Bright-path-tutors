import { Activity, BookOpen, CalendarDays, ClipboardCheck, CreditCard, FileText, LayoutDashboard, Mail, MessageCircle, Settings2, Star, UserRound, Users, FolderOpen, Menu, X } from "lucide-react";
import { useLocation } from "@tanstack/react-router";
import { useState } from "react";
import { Logo, LanguageSwitch, ProfileMenu } from "@/components/site-chrome";
import { T, useLang } from "@/lib/i18n";

type MemberAccount = { user: { name: string; email: string; createdAt?: string }; roles: string[] };
type NavItem = { href: string; label: string; icon: typeof LayoutDashboard };

const parentNav: NavItem[] = [
  { href: "/account?section=overview", label: "Overview", icon: LayoutDashboard },
  { href: "/account?section=profile", label: "Personal details", icon: UserRound },
  { href: "/account?section=family", label: "Family and children", icon: Users },
  { href: "/account?section=telegram", label: "Telegram link", icon: MessageCircle },
  { href: "/account?section=classes", label: "Classes and progress", icon: BookOpen },
  { href: "/account?section=resources", label: "Course resources", icon: FolderOpen },
  { href: "/account?section=testimonials", label: "Testimonials", icon: Star },
  { href: "/account?section=payments", label: "Payments and plans", icon: CreditCard },
];

const studentNav: NavItem[] = [
  { href: "/student?section=overview", label: "Overview", icon: LayoutDashboard },
  { href: "/student?section=classes", label: "My classes and progress", icon: BookOpen },
  { href: "/student?section=resources", label: "Course resources", icon: FolderOpen },
  { href: "/account?section=profile", label: "Account details", icon: UserRound },
  { href: "/account?section=testimonials", label: "Testimonials", icon: Star },
  { href: "/account?section=payments", label: "Payments and plans", icon: CreditCard },
  { href: "/account?section=telegram", label: "Telegram link", icon: MessageCircle },
];

const tutorNav: NavItem[] = [
  { href: "/tutor?section=overview", label: "Overview", icon: LayoutDashboard },
  { href: "/_member/tutor-profile", label: "My profile", icon: UserRound },
  { href: "/tutor?section=students", label: "My students", icon: Users },
  { href: "/tutor?section=classes", label: "My classes", icon: CalendarDays },
  { href: "/tutor?section=resources", label: "Course resources", icon: FolderOpen },
  { href: "/account?section=profile", label: "Account details", icon: UserRound },
  { href: "/account?section=telegram", label: "Telegram link", icon: MessageCircle },
];

const adminNav: NavItem[] = [
  { href: "/admin?section=overview", label: "Overview", icon: LayoutDashboard },
  { href: "/admin?section=audit-log", label: "Audit log", icon: Activity },
  { href: "/admin?section=applications", label: "Tutor applications", icon: ClipboardCheck },
  { href: "/admin?section=tutor-profiles", label: "Tutor profiles", icon: UserRound },
  { href: "/admin?section=email-alerts", label: "Email alerts", icon: Mail },
  { href: "/admin?section=policies", label: "Policies", icon: FileText },
  { href: "/admin?section=lesson-requests", label: "Lesson requests", icon: BookOpen },
  { href: "/admin?section=support", label: "Support inbox", icon: MessageCircle },
  { href: "/admin?section=classes", label: "Class calendar", icon: CalendarDays },
  { href: "/admin?section=plans", label: "Subscription plans", icon: FileText },
  { href: "/admin?section=billing", label: "Billing settings", icon: Settings2 },
  { href: "/admin?section=payments", label: "Payment review", icon: CreditCard },
  { href: "/admin?section=requests", label: "Telegram requests", icon: MessageCircle },
  { href: "/admin?section=testimonials", label: "Testimonial moderation", icon: Star },
  { href: "/admin?section=resources", label: "Course resources", icon: FolderOpen },
  { href: "/account?section=profile", label: "Account details", icon: UserRound },
];

function navGroupsFor(roles: string[]) {
  return [
    ...(roles.includes("parent") ? [{ label: "Parent", items: parentNav }] : []),
    ...(roles.includes("student") ? [{ label: "Student", items: studentNav }] : []),
    ...(roles.includes("tutor") ? [{ label: "Tutor", items: tutorNav }] : []),
    ...(roles.includes("admin") ? [{ label: "Admin", items: adminNav }] : []),
  ];
}

export function MemberShell({ account, children }: { account: MemberAccount; children: React.ReactNode }) {
  const groups = navGroupsFor(account.roles);
  const location = useLocation();
  const { t } = useLang();
  const [mobileOpen, setMobileOpen] = useState(false);
  const currentSection = (location.search as { section?: string }).section ?? "overview";

  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 z-40 bg-sidebar text-sidebar-foreground md:fixed md:inset-y-0 md:left-0 md:flex md:w-64 md:flex-col md:overflow-y-auto">
        <div className="flex items-center justify-between gap-3 p-3 md:p-4">
          <div className="rounded-lg bg-background px-2 py-1"><Logo /></div>
          <div className="flex items-center gap-2 md:hidden"><LanguageSwitch /><button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={t(mobileOpen ? "Close navigation" : "Open navigation")} aria-expanded={mobileOpen} onClick={() => setMobileOpen((open) => !open)}>{mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button></div>
        </div>
        <nav aria-label={t("Dashboard navigation")} className={`${mobileOpen ? "flex" : "hidden"} max-h-[70vh] flex-col gap-1 overflow-y-auto px-2 pb-3 md:flex md:flex-1 md:pb-4`}>
          {groups.map((group) => <div key={group.label} className="space-y-1">
            <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/60">{t(group.label)}</p>
            {group.items.map((item) => {
              const [targetPath, targetQuery = ""] = item.href.split("?");
              const targetSection = new URLSearchParams(targetQuery).get("section") ?? "overview";
              const active = location.pathname === targetPath && currentSection === targetSection;
              return <a key={`${group.label}-${item.href}`} href={item.href} onClick={() => setMobileOpen(false)} aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-sidebar-accent ${active ? "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary" : ""}`}>
                <item.icon className="h-4 w-4" /> {t(item.label)}
              </a>;
            })}
          </div>)}
        </nav>
        <div className="hidden border-t border-sidebar-border p-3 md:block"><LanguageSwitch /></div>
      </aside>
      <div className="min-w-0 flex-1 md:ml-64"><header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background/90 px-4 backdrop-blur md:px-8"><p className="font-medium"><T>Dashboard</T></p><ProfileMenu name={account.user.name || account.user.email} email={account.user.email} isAdmin={account.roles.includes("admin")} /></header><main className="p-4 md:p-8">{children}</main></div>
    </div>
  );
}
