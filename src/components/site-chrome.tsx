import { Link, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GraduationCap, LogOut, Menu, Moon, ShieldCheck, Sun, User } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { BRAND } from "@/lib/demo-data";
import { getAccountState } from "@/lib/account.functions";
import { accountClient } from "@/lib/account-client";
import { T, useLang } from "@/lib/i18n";
import { ThemeToggle } from "@/components/theme-toggle";
import { useTheme } from "@/lib/theme";

const nav = [
  { to: "/tutors", label: "Find a tutor" },
  { to: "/how-it-works", label: "How it works" },
  { to: "/pricing", label: "Pricing" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
] as const;

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-display text-lg font-semibold text-primary">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground">
        <GraduationCap className="h-4 w-4" />
      </span>
      {BRAND}
    </Link>
  );
}

export function LanguageSwitch({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useLang();
  return (
    <div role="group" aria-label={t("Language")} className={`inline-flex shrink-0 rounded-full border bg-card p-0.5 text-xs font-medium ${className}`}>
      {(["en", "am"] as const).map((l) => (
        <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l}
          className={`rounded-full px-2.5 py-1 transition-colors ${lang === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
          {l === "en" ? "EN" : "አማ"}
        </button>
      ))}
    </div>
  );
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase() ?? "").join("") || "?";
}

export function ProfileMenu({ name, email, isAdmin }: { name: string; email: string; isAdmin: boolean }) {
  const client = useQueryClient();
  const router = useRouter();
  const { t } = useLang();
  const { theme, toggleTheme } = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={t("My account")} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground ring-offset-2 ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
          {initials(name)}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-sm font-medium">{name}</p>
          <p className="truncate text-xs text-muted-foreground">{email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link to="/account"><User className="h-4 w-4" /><T>Account details</T></Link></DropdownMenuItem>
        {isAdmin && <DropdownMenuItem asChild><Link to="/admin"><ShieldCheck className="h-4 w-4" /><T>Admin</T></Link></DropdownMenuItem>}
        <DropdownMenuItem onSelect={() => toggleTheme()}>{theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}<T>{theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}</T></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={async () => {
          await client.cancelQueries(); client.clear();
          const result = await accountClient.signOut();
          if (result.error) return;
          await router.invalidate();
          await router.navigate({ to: "/auth", replace: true });
        }}><LogOut className="h-4 w-4" /><T>Sign out</T></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { t } = useLang();
  const state = useQuery({ queryKey: ["account-state"], queryFn: () => getAccountState(), retry: false, staleTime: 30_000 });
  const user = state.data?.account?.user;
  const signedIn = Boolean(user?.emailVerified);
  const roles = state.data?.account?.roles ?? [];
  const isAdmin = roles.includes("admin");
  const dashboardTo = isAdmin ? "/admin" : roles.includes("tutor") ? "/tutor" : roles.includes("student") ? "/student" : "/account";
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Logo />
        <nav className="hidden items-center gap-5 lg:flex">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} className="text-sm text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>
              {t(n.label)}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 lg:flex">
            <Button variant="ghost" asChild><Link to="/apply"><T>Teach with us</T></Link></Button>
            <Button asChild><Link to={signedIn ? dashboardTo : "/auth"}><T>{signedIn ? "My dashboard" : "Sign in"}</T></Link></Button>
          </div>
          <LanguageSwitch />
          {!signedIn && <ThemeToggle className="hidden px-2 sm:inline-flex" />}
          {signedIn && user && <ProfileMenu name={user.name || user.email} email={user.email} isAdmin={isAdmin} />}
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("Menu")} aria-expanded={open} onClick={() => setOpen(!open)}><Menu /></Button>
        </div>
      </div>
      {open && (
        <div className="border-t px-4 py-3 lg:hidden">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="block py-2 text-sm">{t(n.label)}</Link>
          ))}
          {!signedIn && <div className="py-2"><ThemeToggle /></div>}
          <Link to="/apply" onClick={() => setOpen(false)} className="block py-2 text-sm"><T>Teach with us</T></Link>
          <Button asChild className="mt-2 w-full"><Link to={signedIn ? dashboardTo : "/auth"} onClick={() => setOpen(false)}><T>{signedIn ? "My dashboard" : "Sign in"}</T></Link></Button>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t bg-secondary/50">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-3 max-w-sm text-sm text-muted-foreground"><T>Vetted tutors, safe payments, and progress parents can actually see. Grades 4–12, Addis Ababa.</T></p>
        </div>
        <div className="text-sm">
          <p className="mb-2 font-medium"><T>Platform</T></p>
          <Link to="/tutors" className="block py-1 text-muted-foreground"><T>Find a tutor</T></Link>
          <Link to="/pricing" className="block py-1 text-muted-foreground"><T>Pricing</T></Link>
          <Link to="/apply" className="block py-1 text-muted-foreground"><T>Become a tutor</T></Link>
        </div>
        <div className="text-sm">
          <p className="mb-2 font-medium"><T>Company</T></p>
          <Link to="/about" className="block py-1 text-muted-foreground"><T>About</T></Link>
          <Link to="/contact" className="block py-1 text-muted-foreground"><T>Contact</T></Link>
          <Link to="/demo" className="block py-1 text-muted-foreground"><T>Demo dashboards</T></Link>
        </div>
      </div>
      <p className="pb-8 text-center text-xs text-muted-foreground">© 2026 {BRAND} · <T>Demo build</T></p>
    </footer>
  );
}

export function PublicPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}

export function PageIntro({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  const { t } = useLang();
  eyebrow = t(eyebrow); title = t(title); text = t(text);
  return (
    <section className="mx-auto max-w-6xl px-4 pt-16 pb-10">
      <p className="text-sm font-medium uppercase tracking-wider text-primary">{eyebrow}</p>
      <h1 className="mt-2 max-w-3xl text-4xl font-semibold md:text-5xl">{title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{text}</p>
    </section>
  );
}
