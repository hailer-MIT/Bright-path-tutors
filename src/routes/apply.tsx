import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useSession } from "@/hooks/use-session";
import { submitApplication } from "@/lib/account.functions";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageIntro, PublicPage } from "@/components/site-chrome";
import { disciplines } from "@/lib/demo-data";

export const Route = createFileRoute("/apply")({
  head: () => ({
    meta: [
      { title: "Become a tutor — Bright Path Tutors" },
      { name: "description", content: "Apply to teach with Bright Path Tutors. Get students and guaranteed payment." },
      { property: "og:title", content: "Become a tutor — Bright Path Tutors" },
      { property: "og:description", content: "Apply to teach with Bright Path Tutors." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Apply,
});

function Apply() {
  const [step, setStep] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);
  const [fields, setFields] = useState<Record<string, string>>({});
  const { session, ready } = useSession();
  const submit = useMutation({ mutationFn: useServerFn(submitApplication), onSuccess: () => setStep(4), onError: (e) => toast.error(e instanceof Error ? e.message : "Could not submit") });
  const done = step > 3;
  const capture = (form: HTMLFormElement) => {
    const next = { ...fields };
    new FormData(form).forEach((v, k) => { if (typeof v === "string") next[k] = v; });
    setFields(next);
    return next;
  };
  return (
    <PublicPage>
      <PageIntro eyebrow="Teach with us" title="Apply to become a tutor" text="Three short steps. Our team reviews every application against a checklist: degree, experience, references and a background check." />
      <section className="mx-auto max-w-2xl px-4">
        {done ? (
          <div className="rounded-2xl border bg-card p-10 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
            <h2 className="mt-4 text-2xl font-semibold">Application received</h2>
            <p className="mt-2 text-muted-foreground">It is now in the admin's recruitment queue. Track its status on <Link to="/account" className="text-primary underline">your account</Link>.</p>
          </div>
        ) : (
          <form className="space-y-5 rounded-2xl border bg-card p-6" onSubmit={(e) => {
            e.preventDefault();
            const f = capture(e.currentTarget);
            if (step === 2 && picked.length === 0) { toast.error("Pick at least one subject"); return; }
            if (step < 3) { setStep(step + 1); return; }
            const tg = (f["telegram"] ?? "").trim(); const bio = (f["bio"] ?? "").trim(); const refs = (f["references"] ?? "").trim();
            submit.mutate({ data: {
              fullName: f["fullName"] ?? "", phone: f["phone"] ?? "", subjects: picked,
              yearsExperience: Number(f["years"] ?? 0),
              ...(tg ? { telegramUsername: tg } : {}), ...(bio ? { bio } : {}), ...(refs ? { references: refs } : {}),
            } });
          }}>
            <div className="flex gap-2">{[1, 2, 3].map((s) => <div key={s} className={`h-1.5 flex-1 rounded-full ${s <= step ? "bg-primary" : "bg-muted"}`} />)}</div>
            {step === 1 && (<>
              <h2 className="text-xl font-semibold">About you</h2>
              <div className="space-y-2"><Label htmlFor="fullName">Full name</Label><Input id="fullName" name="fullName" defaultValue={fields["fullName"]} required /></div>
              <div className="space-y-2"><Label htmlFor="phone">Phone</Label><Input id="phone" name="phone" defaultValue={fields["phone"]} required placeholder="+251…" /></div>
              <div className="space-y-2"><Label htmlFor="telegram">Telegram username</Label><Input id="telegram" name="telegram" defaultValue={fields["telegram"]} placeholder="@username" /></div>
            </>)}
            {step === 2 && (<>
              <h2 className="text-xl font-semibold">What you teach</h2>
              <div className="flex flex-wrap gap-2">{disciplines.map((d) => (
                <button type="button" key={d} onClick={() => setPicked(picked.includes(d) ? picked.filter((x) => x !== d) : [...picked, d])} className={`rounded-full border px-3 py-1.5 text-sm ${picked.includes(d) ? "border-primary bg-primary text-primary-foreground" : ""}`}>{d}</button>
              ))}</div>
              <div className="space-y-2"><Label htmlFor="years">Years of experience</Label><Input id="years" name="years" defaultValue={fields["years"]} type="number" min={0} max={60} required /></div>
              <div className="space-y-2"><Label htmlFor="bio">Short bio</Label><Textarea id="bio" name="bio" defaultValue={fields["bio"]} rows={4} /></div>
            </>)}
            {step === 3 && (<>
              <h2 className="text-xl font-semibold">Documents & references</h2>
              <div className="space-y-2"><Label>Degree / certificate</Label><Input type="file" /></div>
              <div className="space-y-2"><Label>CV</Label><Input type="file" /></div>
              <div className="space-y-2"><Label htmlFor="references">Two references (name & phone)</Label><Textarea id="references" name="references" rows={3} /></div>
              <p className="text-xs text-muted-foreground">By submitting you agree to a background check before approval. File uploads are collected by the team after review.</p>
              {ready && !session && <p className="rounded-lg bg-secondary p-3 text-sm"><Link to="/auth" className="font-medium text-primary underline">Sign in or create an account</Link> to submit your application.</p>}
            </>)}
            <div className="flex justify-between">
              <Button type="button" variant="ghost" disabled={step === 1} onClick={() => setStep(step - 1)}>Back</Button>
              <Button type="submit" disabled={submit.isPending || (step === 3 && !session)}>{step === 3 ? (submit.isPending ? "Submitting…" : "Submit application") : "Continue"}</Button>
            </div>
          </form>
        )}
      </section>
    </PublicPage>
  );
}
