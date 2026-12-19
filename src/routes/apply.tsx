import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageIntro, PublicPage } from "@/components/site-chrome";
import { SUBJECT_KEYS } from "@/lib/subjects";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { submitApplication } from "@/lib/applications.functions";
import { getAccountState } from "@/lib/account.functions";
import { T, useLang } from "@/lib/i18n";

export const Route = createFileRoute("/apply")({
  loader: () => getAccountState(),
  head: () => ({
    meta: [
      { title: "Become a tutor — Raey Tutors" },
      { name: "description", content: "Apply to teach with Raey Tutors. Get students and guaranteed payment." },
      { property: "og:title", content: "Become a tutor — Raey Tutors" },
      { property: "og:description", content: "Apply to teach with Raey Tutors." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Apply,
});

const DOCS = [
  { name: "cv", label: "CV", required: true },
  { name: "certificate", label: "Degree / diploma certificate", required: true },
  { name: "experience", label: "Experience letter", required: false },
  { name: "conduct", label: "Conduct certificate or award", required: false },
] as const;

function Field({ name, label, saved, keep, ...rest }: { name: string; label: string; saved: Record<string, string>; keep: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void } & React.InputHTMLAttributes<HTMLInputElement>) {
  const { t } = useLang();
  return <div className="space-y-2"><Label htmlFor={name}>{t(label)}</Label><Input id={name} name={name} value={saved[name] ?? ""} onChange={keep} {...rest} placeholder={rest.placeholder ? t(rest.placeholder) : undefined} /></div>;
}

function Apply() {
  const { t } = useLang();
  const accountState = Route.useLoaderData();
  const [step, setStep] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<Record<string, string>>(() => ({
    ...(accountState.account?.user.emailVerified ? { full_name: accountState.account.user.name, email: accountState.account.user.email } : {}),
  }));
  const submit = useServerFn(submitApplication);
  const done = step > 3;
  const keep = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setSaved({ ...saved, [e.target.name]: e.target.value });
  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (step === 2 && !picked.length) return toast.error(t("Pick at least one subject."));
    if (step < 3) return setStep(step + 1);
    const docs = new FormData(e.currentTarget);
    let totalBytes = 0;
    for (const d of DOCS) { const f = docs.get(d.name); if (f instanceof File && f.size > 5 * 1024 * 1024) return toast.error(t("{document} must be 5 MB or smaller.").replace("{document}", t(d.label))); }
    for (const d of DOCS) { const f = docs.get(d.name); if (f instanceof File) totalBytes += f.size; }
    if (totalBytes > 20 * 1024 * 1024) return toast.error(t("All documents together must be 20 MB or smaller."));
    const fd = new FormData();
    for (const [k, v] of Object.entries(saved)) fd.set(k, v);
    for (const s of picked) fd.append("subjects", s);
    for (const [k, v] of docs.entries()) fd.set(k, v);
    setBusy(true);
    try { await submit({ data: fd }); setStep(4); }
    catch (err) { toast.error(err instanceof Error && err.message.length < 160 && !err.message.startsWith("[") ? t(err.message) : t("Couldn't send your application. Please check the fields and try again.")); }
    finally { setBusy(false); }
  };
  return (
    <PublicPage>
      <PageIntro eyebrow={t("Teach with us")} title={t("Apply to become a tutor")} text={t("Three short steps. Our team reviews every application against a checklist: degree, experience, references and a background check.")} />
      <section className="mx-auto max-w-2xl px-4">
        {done ? (
          <div className="rounded-2xl border bg-card p-10 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
            <h2 className="mt-4 text-2xl font-semibold"><T>Application received</T></h2>
            <p className="mt-2 text-muted-foreground"><T>Thank you! Your application is now in our review queue. We'll contact you soon.</T></p>
          </div>
        ) : !accountState.account?.user.emailVerified && accountState.configured ? (
          <div className="space-y-4 rounded-2xl border bg-card p-6">
            <h2 className="text-xl font-semibold"><T>Create an account before applying</T></h2>
            <p className="text-sm text-muted-foreground"><T>Use a Tutor applicant account and the same verified email address on your application. Tutor access is granted only after an administrator approves and links your application.</T></p>
            <div className="flex flex-wrap gap-3">
              <Button asChild><Link to="/auth" search={{ signup: "tutor", redirect: "/apply" }}><T>Create tutor applicant account</T></Link></Button>
              <Button asChild variant="outline"><Link to="/auth" search={{ redirect: "/apply" }}><T>I already have an account</T></Link></Button>
            </div>
          </div>
        ) : (
          <form className="space-y-5 rounded-2xl border bg-card p-6" onSubmit={onSubmit}>
            <div className="flex gap-2">{[1, 2, 3].map((s) => <div key={s} className={`h-1.5 flex-1 rounded-full ${s <= step ? "bg-primary" : "bg-muted"}`} />)}</div>
            {step === 1 && (<>
              <h2 className="text-xl font-semibold"><T>About you</T></h2>
              <Field name="full_name" label="Full name" saved={saved} keep={keep} required />
              <div className="space-y-2"><Label htmlFor="gender"><T>Gender</T></Label>
                <select id="gender" name="gender" value={saved["gender"] ?? ""} onChange={keep} required className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                  <option value="" disabled>{t("Select…")}</option><option value="female">{t("Female")}</option><option value="male">{t("Male")}</option>
                </select></div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field name="email" label="Email" type="email" saved={saved} keep={keep} required readOnly={Boolean(accountState.account?.user.emailVerified)} />
                <Field name="phone" label="Phone" saved={saved} keep={keep} required placeholder="+251…" />
              </div>
              <Field name="telegram" label="Telegram username" saved={saved} keep={keep} placeholder="@username" />
              <p className="pt-2 text-sm font-medium"><T>Location</T></p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field name="kebele" label="Kebele" saved={saved} keep={keep} required />
                <Field name="woreda" label="Woreda" saved={saved} keep={keep} required />
                <Field name="zone" label="Zone / Subcity" saved={saved} keep={keep} required placeholder="e.g. Bole" />
                <Field name="region" label="Region / City" saved={saved} keep={keep} required placeholder="e.g. Addis Ababa" />
              </div>
            </>)}
            {step === 2 && (<>
              <h2 className="text-xl font-semibold"><T>What you teach</T></h2>
              <div className="flex flex-wrap gap-2">{SUBJECT_KEYS.map((d) => (
                <button type="button" key={d} aria-pressed={picked.includes(d)} onClick={() => setPicked(picked.includes(d) ? picked.filter((x) => x !== d) : [...picked, d])} className={`rounded-full border px-3 py-1.5 text-sm ${picked.includes(d) ? "border-primary bg-primary text-primary-foreground" : ""}`}>{t(d)}</button>
              ))}</div>
              <Field name="years_experience" label="Years of experience" type="number" min={0} saved={saved} keep={keep} required />
              <div className="space-y-2"><Label htmlFor="bio"><T>Short bio</T></Label><Textarea id="bio" name="bio" value={saved["bio"] ?? ""} onChange={keep} rows={4} /></div>
            </>)}
            {step === 3 && (<>
              <h2 className="text-xl font-semibold"><T>Documents & references</T></h2>
              <p className="text-sm text-muted-foreground"><T>PDF, JPG or PNG, up to 5 MB each. Files are private and only seen by our review team.</T></p>
              {DOCS.map((d) => <div key={d.name} className="space-y-2"><Label htmlFor={d.name}>{t(d.label)}{d.required ? " *" : ` (${t("optional")})`}</Label><Input id={d.name} name={d.name} type="file" accept=".pdf,.jpg,.jpeg,.png" required={d.required} /></div>)}
              <div className="space-y-2"><Label htmlFor="references_text"><T>Two references (name & phone)</T></Label><Textarea id="references_text" name="references_text" rows={3} /></div>
              <p className="text-xs text-muted-foreground"><T>By submitting you agree to a background check before approval.</T></p>
            </>)}
            <div className="flex justify-between">
              <Button type="button" variant="ghost" disabled={step === 1} onClick={() => setStep(step - 1)}><T>Back</T></Button>
              <Button type="submit" disabled={busy}>{t(busy ? "Sending…" : step === 3 ? "Submit application" : "Continue")}</Button>
            </div>
          </form>
        )}
      </section>
    </PublicPage>
  );
}
