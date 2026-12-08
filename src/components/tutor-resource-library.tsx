import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { T, useLang } from "@/lib/i18n";
import { reviewTutorResource, type TutorResource, type TutorResourceLearner } from "@/lib/tutor-resources.functions";

export function TutorResourceLibrary({ resources, learners = [], subjects = [], canUpload = false, canReview = false }: { resources: TutorResource[]; learners?: TutorResourceLearner[]; subjects?: string[]; canUpload?: boolean; canReview?: boolean }) {
  const { t } = useLang();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [visibility, setVisibility] = useState<"all_students" | "selected_students">("all_students");
  const [selectedLearners, setSelectedLearners] = useState<string[]>([]);

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    try {
      const body = new FormData(form);
      body.set("visibility", visibility);
      body.set("recipients", JSON.stringify(selectedLearners.map((value) => { const [kind, id] = value.split(":"); return { kind, id }; })));
      const response = await fetch("/api/account/tutor-resource", { method: "POST", body });
      if (!response.ok) throw new Error(await response.text());
      form.reset(); setVisibility("all_students"); setSelectedLearners([]);
      await router.invalidate();
      toast.success(t("PDF submitted for admin review."));
    } catch (error) {
      toast.error(error instanceof Error ? t(error.message) : t("Unable to save."));
    } finally { setBusy(false); }
  }

  async function review(item: TutorResource, status: "published" | "rejected" | "archived") {
    setBusy(true);
    try {
      await reviewTutorResource({ data: { id: item.id, status, note: notes[item.id] ?? "" } });
      await router.invalidate();
      toast.success(t("Resource review saved."));
    } catch (error) {
      toast.error(error instanceof Error ? t(error.message) : t("Unable to save."));
    } finally { setBusy(false); }
  }

  return <section className="mt-8 rounded-xl border bg-card p-5">
    <h2 className="text-2xl font-semibold"><T>Course resources</T></h2>
    {canUpload && <form className="mt-5 grid gap-3 rounded-lg border p-4 sm:grid-cols-2" onSubmit={upload}>
      <div className="space-y-2"><Label htmlFor="resource-title"><T>Resource name</T></Label><Input id="resource-title" name="title" minLength={2} maxLength={120} required /></div>
      <div className="space-y-2"><Label htmlFor="resource-subject"><T>Subject</T></Label>{subjects.length ? <select id="resource-subject" name="subject" required className="h-10 w-full rounded-md border bg-background px-3">{subjects.map((subject) => <option key={subject} value={subject}>{t(subject)}</option>)}</select> : <Input id="resource-subject" name="subject" maxLength={80} required />}</div>
      <div className="space-y-2"><Label htmlFor="resource-grade"><T>Grade or level</T></Label><select id="resource-grade" name="grade" required className="h-10 w-full rounded-md border bg-background px-3">{Array.from({ length: 9 }, (_, index) => index + 4).map((grade) => <option key={grade} value={`Grade ${grade}`}>{t("Grade {number}").replace("{number}", String(grade))}</option>)}</select></div>
      <div className="space-y-2"><Label htmlFor="resource-kind"><T>Resource type</T></Label><select id="resource-kind" name="type" required className="h-10 w-full rounded-md border bg-background px-3"><option value="lesson">{t("Lesson")}</option><option value="exam_exercise">{t("Exam exercise")}</option><option value="exam_answer">{t("Exam answers")}</option><option value="notes">{t("Notes")}</option><option value="practice">{t("Practice")}</option></select></div>
      <div className="space-y-2"><Label htmlFor="resource-language"><T>Language</T></Label><select id="resource-language" name="language" required className="h-10 w-full rounded-md border bg-background px-3"><option value="en">{t("English")}</option><option value="am">አማርኛ</option></select></div>
      <div className="space-y-2"><Label htmlFor="resource-visibility"><T>Who can access this resource?</T></Label><select id="resource-visibility" value={visibility} onChange={(event) => setVisibility(event.target.value === "selected_students" ? "selected_students" : "all_students")} className="h-10 w-full rounded-md border bg-background px-3"><option value="all_students">{t("All students with an active plan")}</option><option value="selected_students">{t("Only selected students I teach")}</option></select></div>
      {visibility === "selected_students" && <fieldset className="space-y-2 rounded-md border p-3 sm:col-span-2"><legend className="px-1 text-sm font-medium"><T>Select students</T></legend>{learners.length ? <div className="grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2">{learners.map((learner) => <label key={learner.id} className="flex items-start gap-2 rounded-md bg-muted/40 p-2 text-sm"><input className="mt-1" type="checkbox" checked={selectedLearners.includes(learner.id)} onChange={(event) => setSelectedLearners((current) => event.target.checked ? [...current, learner.id] : current.filter((value) => value !== learner.id))} /><span>{learner.name}</span></label>)}</div> : <p className="text-sm text-muted-foreground"><T>No students on an active plan are assigned to your classes yet.</T></p>}</fieldset>}
      <div className="space-y-2 sm:col-span-2"><Label htmlFor="resource-notes"><T>Additional notes</T></Label><Textarea id="resource-notes" name="notes" maxLength={1200} rows={3} placeholder={t("Explain what students should focus on.")} /></div>
      <div className="space-y-2"><Label htmlFor="resource-file"><T>PDF file</T></Label><Input id="resource-file" name="file" type="file" accept="application/pdf,.pdf" required /><p className="text-xs text-muted-foreground"><T>PDF only, up to 20 MB. Admin approval is required before students can view it.</T></p></div>
      <Button className="sm:col-span-2" type="submit" disabled={busy}><T>Submit PDF for review</T></Button>
    </form>}
    <div className="mt-5 divide-y">
      {!resources.length && <p className="py-4 text-sm text-muted-foreground"><T>No course resources are available yet.</T></p>}
      {resources.map((item) => <article key={item.id} className="py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0"><h3 className="font-semibold">{item.title}</h3><p className="mt-1 text-sm text-muted-foreground">{item.subject} · {t(item.grade)} · {t(item.type === "exam_answer" || item.type === "answer_key" ? "Exam answers" : item.type === "exam_exercise" ? "Exam exercise" : item.type === "lesson" ? "Lesson" : item.type === "practice" ? "Practice" : "Notes")} · {item.language === "am" ? "አማርኛ" : t("English")}</p><p className="mt-1 text-xs text-muted-foreground">{item.tutorName} · {(item.size / (1024 * 1024)).toFixed(1)} MB · {t(item.status)} · {t(item.visibility === "all_students" ? "All active-plan students" : item.visibility === "selected_students" ? "Selected students" : "Assigned students")}</p>{item.notes && <p className="mt-2 whitespace-pre-wrap text-sm">{item.notes}</p>}{item.reviewNote && <p className="mt-2 text-sm">{item.reviewNote}</p>}</div>
          {(item.status === "published" || canUpload || canReview) && <a className="text-sm text-primary underline" href={`/api/account/tutor-resource/${encodeURIComponent(item.id)}`}><T>Download PDF</T></a>}
        </div>
        {canReview && (item.status === "pending" || item.status === "published" || item.status === "archived") && <div className="mt-3 flex flex-wrap items-end gap-2"><div className="min-w-64 flex-1 space-y-2"><Label htmlFor={`resource-note-${item.id}`}><T>Review note</T></Label><Input id={`resource-note-${item.id}`} maxLength={1000} value={notes[item.id] ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [item.id]: event.target.value }))} /></div>{item.status === "pending" && <><Button disabled={busy} onClick={() => void review(item, "published")}><T>Approve</T></Button><Button variant="outline" disabled={busy} onClick={() => void review(item, "rejected")}><T>Reject</T></Button></>}{item.status === "published" && <Button variant="outline" disabled={busy} onClick={() => { if (window.confirm(t("Archive this course resource?"))) void review(item, "archived"); }}><T>Archive resource</T></Button>}{item.status === "archived" && <Button disabled={busy} onClick={() => void review(item, "published")}><T>Republish resource</T></Button>}</div>}
      </article>)}
    </div>
  </section>;
}
