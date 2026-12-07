import { BookOpen, CalendarDays, ClipboardCheck, CreditCard, FileText, LayoutDashboard, MessageCircle, Settings2, Star, UserRound, Users, FolderOpen } from "lucide-react";
import { useLocation } from "@tanstack/react-router";
import { Logo, LanguageSwitch, ProfileMenu } from "@/components/site-chrome";
import { T, useLang } from "@/lib/i18n";

type Role = "parent" | "student" | "tutor" | "admin";
type MemberAccount = { user: { name: string; email: string }; roles: string[] };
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
  { href: "/tutor?section=classes", label: "My classes", icon: CalendarDays },
  { href: "/tutor?section=resources", label: "Course resources", icon: FolderOpen },
  { href: "/account?section=profile", label: "Account details", icon: UserRound },
  { href: "/account?section=telegram", label: "Telegram link", icon: MessageCircle },
];

const adminNav: NavItem[] = [
  { href: "/admin?section=overview", label: "Overview", icon: LayoutDashboard },
  { href: "/admin?section=applications", label: "Tutor applications", icon: ClipboardCheck },
  { href: "/admin?section=classes", label: "Class calendar", icon: CalendarDays },
  { href: "/admin?section=plans", label: "Subscription plans", icon: FileText },
  { href: "/admin?section=billing", label: "Billing settings", icon: Settings2 },
  { href: "/admin?section=payments", label: "Payment review", icon: CreditCard },
  { href: "/admin?section=requests", label: "Telegram requests", icon: MessageCircle },
  { href: "/admin?section=testimonials", label: "Testimonial moderation", icon: Star },
  { href: "/admin?section=resources", label: "Course resources", icon: FolderOpen },
  { href: "/account?section=profile", label: "Account details", icon: UserRound },
];

function getRole(roles: string[]): Role {
  if (roles.includes("admin")) return "admin";
  if (roles.includes("tutor")) return "tutor";
  if (roles.includes("student")) return "student";
  return "parent";
}

function navFor(role: Role) {
  if (role === "admin") return adminNav;
  if (role === "tutor") return tutorNav;
  if (role === "student") return studentNav;
  return parentNav;
}

export function MemberShell({ account, children }: { account: MemberAccount; children: React.ReactNode }) {
  const role = getRole(account.roles);
  const items = navFor(role);
  const location = useLocation();
  const { t } = useLang();
  const currentSection = (location.search as { section?: string }).section ?? "overview";

  return (
    <div className="min-h-screen md:flex">
      <aside className="bg-sidebar text-sidebar-foreground md:fixed md:inset-y-0 md:flex md:w-64 md:flex-col md:overflow-y-auto">
        <div className="flex items-center justify-between gap-3 p-4">
          <div className="rounded-lg bg-background px-2 py-1"><Logo /></div>
          <div className="flex items-center gap-2 md:hidden"><LanguageSwitch /></div>
        </div>
        <div className="px-4 pb-4">
          <p className="truncate text-sm font-semibold">{account.user.name}</p>
          <p className="truncate text-xs opacity-70">{account.user.email}</p>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-xs opacity-70"><T>Your role</T>:</span>
            {account.roles.map((item) => <span key={item} className="rounded-full bg-sidebar-accent px-2 py-0.5 text-xs">{t(item.charAt(0).toUpperCase() + item.slice(1))}</span>)}
          </div>
        </div>
        <nav aria-label={t("Dashboard navigation")} className="flex gap-1 overflow-x-auto px-2 pb-3 md:flex-1 md:flex-col md:overflow-x-visible md:pb-4">
          {items.map((item) => {
            const [targetPath, targetQuery = ""] = item.href.split("?");
            const targetSection = new URLSearchParams(targetQuery).get("section") ?? "overview";
            const active = location.pathname === targetPath && currentSection === targetSection;
            return <a key={item.href} href={item.href} aria-current={active ? "page" : undefined}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-sidebar-accent ${active ? "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary" : ""}`}>
              <item.icon className="h-4 w-4" /> {t(item.label)}
            </a>;
          })}
        </nav>
        <div className="hidden border-t border-sidebar-border p-3 md:block"><LanguageSwitch /></div>
      </aside>
      <div className="min-w-0 flex-1 md:ml-64"><header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background/90 px-4 backdrop-blur md:px-8"><p className="font-medium"><T>Dashboard</T></p><ProfileMenu name={account.user.name || account.user.email} email={account.user.email} isAdmin={account.roles.includes("admin")} /></header><main className="p-4 md:p-8">{children}</main></div>
    </div>
  );
}

