import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useServerFn } from "@tanstack/react-start";
import { createTutorProfileDraft, submitTutorProfileForReview } from "@/lib/tutor-profiles.functions";
import { canonicalSubject, SUBJECT_KEYS } from "@/lib/subjects";
import { accountHead } from "@/lib/account-meta";
import { T, useLang } from "@/lib/i18n";
import { toast } from "sonner";

export const Route = createFileRoute("/_member/tutor-profile")({
  beforeLoad: ({ context }) => {
    if (!context.account?.user) throw redirect({ to: "/auth" });
  },
  head: () => accountHead("Tutor profile", "Write your public tutor profile. Our team verifies it before families can see it."),
  component: TutorProfile,
});

function TutorProfile() {
  const { t, lang } = useLang();
  const createDraft = useServerFn(createTutorProfileDraft);
  const submitForReview = useServerFn(submitTutorProfileForReview);
  const [draft, setDraft] = useState<{ id: string | null; profileText: string; subjects: string[]; gradeBand: string | null; priceEtb: string; bio: string; status: string }>({
    id: null, profileText: "", subjects: [], gradeBand: null, priceEtb: "", bio: "", status: "draft",
  });
  const [busy, setBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function keep(field: "profileText" | "subjects" | "gradeBand" | "priceEtb" | "bio", value: string | string[] | null) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  async function save() {
    if (!draft.profileText.trim()) { toast.error(t("Please write your profile text.")); return; }
    setBusy(true);
    try {
      const result = await createDraft({
        data: {
          profileText: draft.profileText,
          subjects: draft.subjects,
          gradeBand: draft.gradeBand,
          priceEtb: draft.priceEtb,
          bio: draft.bio,
        },
      });
      setDraft((current) => ({ ...current, id: result.id, status: "draft" }));
      toast.success(t("Profile draft saved."));
    } catch (err) {
      toast.error(err instanceof Error ? t(err.message) : t("Could not save. Try again."));
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!draft.id) { toast.error(t("Save your draft first.")); return; }
    setSubmitting(true);
    try {
      await submitForReview({ data: { id: draft.id } });
      setDraft((current) => ({ ...current, status: "pending_review" }));
      toast.success(t("Submitted for review. Our team will verify your profile."));
    } catch (err) {
      toast.error(err instanceof Error ? t(err.message) : t("Could not submit. Try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-3xl px-4">
      <div className="mb-8">
        <p className="text-sm text-primary">{t("Tutor profile")}</p>
        <h1 className="mt-2 text-3xl font-semibold">{t("Write your public profile")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("You write your own profile. An admin verifies it against our checklist before families can see it.")}</p>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); void save(); }} className="rounded-2xl border bg-card p-6 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="tutor-profile-text">{t("Your profile text")} <span className="text-muted-foreground">(10–3000 characters)</span></Label>
          <Textarea id="tutor-profile-text" rows={6} value={draft.profileText} onChange={(e) => keep("profileText", e.target.value)} placeholder={t("Tell families about your teaching style, experience and what you offer.")} />
          <p className="text-xs text-muted-foreground">{t("This is what parents will read. Write it yourself — we do not review raw documents.")}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="tutor-subjects">{t("Subjects you teach")}</Label>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_KEYS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => keep("subjects", draft.subjects.includes(s) ? draft.subjects.filter((x) => x !== s) : [...draft.subjects, s])}
                  className={`rounded-full border px-3 py-1.5 text-sm ${draft.subjects.includes(s) ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary"}`}
                >
                  {t(s)}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{t("Pick the subjects you are qualified to teach.")}</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="tutor-grade-band">{t("Grade band")}</Label>
            <Select onValueChange={(value) => keep("gradeBand", value || null)}>
              <SelectTrigger id="tutor-grade-band" className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                <SelectValue placeholder={t("Select…")} />
              </SelectTrigger>
              <SelectContent>
                {["4–8", "9–12"].map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="tutor-price">{t("Hourly rate (ETB, optional)")}</Label>
            <Input id="tutor-price" type="number" min={0} max={100000} value={draft.priceEtb} onChange={(e) => keep("priceEtb", e.target.value)} placeholder={t("e.g. 400")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tutor-bio">{t("Short bio (optional)")}</Label>
            <Textarea id="tutor-bio" rows={3} value={draft.bio} onChange={(e) => keep("bio", e.target.value)} placeholder={t("A one-line summary for the tutor card.")} />
          </div>
        </div>

        <Button type="submit" disabled={busy || !draft.profileText.trim()}>
          {busy ? t("Saving…") : t("Save draft")}
        </Button>
      </form>

      {draft.id && (
        <div className="mt-6 rounded-2xl border bg-card p-6">
          <h3 className="font-semibold mb-2">{t("Your draft")}</h3>
          <p className="text-sm text-muted-foreground">{t("Status")}: {draft.status === "draft" ? t("Not yet submitted") : t("Pending review")}</p>
          {draft.status === "draft" && (
            <Button onClick={() => void submit()} disabled={submitting} className="mt-3">
              {submitting ? t("Submitting…") : t("Submit for review")}
            </Button>
          )}
          <p className="mt-3 text-xs text-muted-foreground">{t("An admin will verify your degree, experience, references and background check before your profile goes live.")}</p>
        </div>
      )}
    </section>
  );
}
