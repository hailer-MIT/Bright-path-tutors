import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PublicPage } from "@/components/site-chrome";
import { getAccountState } from "@/lib/account.functions";
import { accountClient } from "@/lib/account-client";
import { accountHead } from "@/lib/account-meta";
import { safeAccountRedirect } from "@/lib/account-policy";
import { isAtLeast13InAddis } from "@/lib/account-policy";
import { T, useLang } from "@/lib/i18n";
export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: "/account" | "/admin" | "/student" | "/tutor" | "/apply"; signup?: "tutor" | "student" } => ({ ...(s["redirect"] === undefined ? {} : { redirect: safeAccountRedirect(s["redirect"]) }), ...(s["signup"] === "tutor" || s["signup"] === "student" ? { signup: s["signup"] } : {}) }),
  loader: () => getAccountState(), head: () => accountHead("Sign in", "Sign in to your Raey Tutors account."), component: Auth,
});
function Auth() {
  const { t } = useLang();
  const state = Route.useLoaderData(); const search = Route.useSearch(); const router = useRouter(); const queries = useQueryClient();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">(() => search.signup ? "signup" : "login");
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [notice, setNotice] = useState(""); const [accountType, setAccountType] = useState<"parent" | "student" | "tutor_applicant">(() => search.signup === "tutor" ? "tutor_applicant" : search.signup === "student" ? "student" : "parent");
  const title = t(mode === "signup" ? "Create your account" : mode === "forgot" ? "Reset your password" : "Welcome back");
  return <PublicPage><section className="mx-auto max-w-md px-4 py-14">
    <LockKeyhole className="h-8 w-8 text-primary" /><h1 className="mt-5 text-3xl font-semibold">{title}</h1>
    {state.account?.user.emailVerified ? <div className="mt-6 space-y-4"><p>{t("You are signed in as {name}.").replace("{name}", state.account.user.name)}</p><Button asChild><Link to={state.account.roles.includes("admin") ? "/admin" : state.account.roles.includes("tutor") ? "/tutor" : state.account.roles.includes("student") ? "/student" : "/account"}>{state.account.roles.includes("admin") ? t("Administrator page") : state.account.roles.includes("tutor") ? t("Tutor dashboard") : state.account.roles.includes("student") ? t("Student dashboard") : t("My account")}</Link></Button></div> : <>
    {!state.configured && <p role="status" className="mt-5 border-l-2 border-primary bg-muted p-4 text-sm"><T>Account registration is not open yet. Email and security setup is still in progress.</T></p>}
    {notice ? <div role="status" className="mt-6 space-y-4"><Mail className="h-6 w-6 text-primary" /><p>{notice}</p><Button variant="outline" onClick={() => { setNotice(""); setMode("login"); }}><T>Back to sign in</T></Button></div> :
    <form className="mt-8 space-y-5" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setError(""); const form = new FormData(e.currentTarget);
      const email = String(form.get("email")); const password = String(form.get("password") ?? "");
      try {
        if (mode === "forgot") {
          const result = await accountClient.requestPasswordReset({ email, redirectTo: `${window.location.origin}/reset-password` });
          if (result.error) throw new Error(result.error.message);
          setNotice(t("If this email has an account, a password-reset link will arrive shortly."));
        } else if (mode === "signup") {
          const dateOfBirth = String(form.get("dateOfBirth") ?? "");
          if (!isAtLeast13InAddis(dateOfBirth)) throw new Error(t("People under 13 cannot create an independent account. A parent should create and manage the child's account."));
          const callback = search.redirect ? `/auth?redirect=${encodeURIComponent(search.redirect)}` : "/auth";
          const result = await accountClient.signUp.email({ email, password, name: String(form.get("name")), accountType, dateOfBirth, callbackURL: `${window.location.origin}${callback}` });
          if (result.error) throw new Error(result.error.message);
          setNotice(t("Check your email and confirm your account before signing in."));
        } else {
          const result = await accountClient.signIn.email({ email, password });
          if (result.error) throw new Error(result.error.message);
          await queries.invalidateQueries({ queryKey: ["account-state"] }); await router.invalidate(); const current = await getAccountState(); const roleRoute = current.account?.roles.includes("admin") ? "/admin" : current.account?.roles.includes("tutor") ? "/tutor" : current.account?.roles.includes("student") ? "/student" : "/account"; await router.navigate({ to: search.redirect ?? roleRoute });
        }
      } catch (err) { setError(err instanceof Error ? err.message : t("Unable to continue. Try again.")); } finally { setBusy(false); }
    }}>
      {mode === "signup" && <div className="space-y-2"><Label htmlFor="name"><T>Full name</T></Label><Input id="name" name="name" required minLength={2} maxLength={120} autoComplete="name" /></div>}
      {mode === "signup" && <><div className="space-y-2"><Label htmlFor="accountType"><T>Account type</T></Label><select id="accountType" name="accountType" value={accountType} onChange={(e) => setAccountType(e.target.value === "student" ? "student" : e.target.value === "tutor_applicant" ? "tutor_applicant" : "parent")} className="h-10 w-full rounded-md border bg-background px-3"><option value="parent">{t("Parent / family")}</option><option value="student">{t("Student (13 or older)")}</option><option value="tutor_applicant">{t("Tutor applicant")}</option></select>{accountType === "tutor_applicant" && <p className="text-xs text-muted-foreground"><T>This account will not have Tutor access until an administrator approves and links your application.</T></p>}</div><div className="space-y-2"><Label htmlFor="dateOfBirth"><T>Date of birth</T></Label><Input id="dateOfBirth" name="dateOfBirth" type="date" required max={new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Addis_Ababa" })} /><p className="text-xs text-muted-foreground"><T>People under 13 cannot create an independent account. A parent creates and manages the child's account.</T></p></div></>}
      <div className="space-y-2"><Label htmlFor="email"><T>Email</T></Label><Input id="email" name="email" type="email" required maxLength={254} autoComplete="email" /></div>
      {mode !== "forgot" && <div className="space-y-2"><Label htmlFor="password"><T>Password</T></Label><Input id="password" name="password" type="password" required minLength={mode === "signup" ? 12 : 1} maxLength={128} autoComplete={mode === "signup" ? "new-password" : "current-password"} />{mode === "signup" && <p className="text-xs text-muted-foreground"><T>At least 12 characters.</T></p>}</div>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button className="w-full" disabled={busy || !state.configured} type="submit">{t(busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in")}</Button>
      <div className="flex flex-wrap justify-between gap-2"><Button type="button" variant="link" className="px-0" onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setError(""); }}>{t(mode === "signup" ? "Already have an account?" : "Create account")}</Button><Button type="button" variant="link" className="px-0" onClick={() => { setMode(mode === "forgot" ? "login" : "forgot"); setError(""); }}>{t(mode === "forgot" ? "Back to sign in" : "Forgot password?")}</Button></div>
    </form>}</>}
  </section></PublicPage>;
}
