import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageIntro, PublicPage } from "@/components/site-chrome";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Sign in — Bright Path Tutors" }, { name: "robots", content: "noindex" }] }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/account" });
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: window.location.origin, data: { display_name: String(f.get("name") ?? "").trim() } },
        });
        if (error) throw error;
        setSent(`We sent a confirmation link to ${email}. Open it to activate your account.`);
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setSent(`If ${email} has an account, a reset link is on its way.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally { setBusy(false); }
  };

  const title = mode === "signin" ? "Sign in" : mode === "signup" ? "Create your account" : "Reset your password";
  return (
    <PublicPage>
      <PageIntro eyebrow="Account" title={title} text="Parents, students, tutors and admins all sign in here." />
      <section className="mx-auto max-w-md px-4">
        {sent ? (
          <div className="rounded-2xl border bg-card p-6 text-center">
            <p>{sent}</p>
            <Button variant="ghost" className="mt-4" onClick={() => { setSent(null); setMode("signin"); }}>Back to sign in</Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border bg-card p-6">
            {mode === "signup" && <div className="space-y-2"><Label htmlFor="name">Your name</Label><Input id="name" name="name" required maxLength={80} /></div>}
            <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" required autoComplete="email" /></div>
            {mode !== "forgot" && <div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" name="password" type="password" required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} /></div>}
            <Button type="submit" className="w-full" disabled={busy}>{busy ? "Please wait…" : title}</Button>
            <div className="flex justify-between text-sm">
              {mode === "signin" ? <>
                <button type="button" className="text-primary underline" onClick={() => setMode("signup")}>Create account</button>
                <button type="button" className="text-muted-foreground underline" onClick={() => setMode("forgot")}>Forgot password?</button>
              </> : <button type="button" className="text-primary underline" onClick={() => setMode("signin")}>I already have an account</button>}
            </div>
          </form>
        )}
      </section>
    </PublicPage>
  );
}
