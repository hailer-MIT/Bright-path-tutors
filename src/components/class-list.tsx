import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { T, useLang } from "@/lib/i18n";
import { getMyClasses, saveClassAttendance, saveClassProgressNote } from "@/lib/classes.functions";

export function ClassList({ classes }: { classes: Awaited<ReturnType<typeof getMyClasses>> }) {
  const { t } = useLang(); const router = useRouter();
  const saveAttendance = useServerFn(saveClassAttendance); const saveNote = useServerFn(saveClassProgressNote);
  const [busy, setBusy] = useState<string | null>(null); const [notes, setNotes] = useState<Record<string, string>>({});
  async function run(id: string, operation: () => Promise<unknown>) {
    setBusy(id);
    try { await operation(); await router.invalidate(); toast.success(t("Saved")); }
    catch (error) { toast.error(error instanceof Error ? t(error.message) : t("Unable to save.")); }
    finally { setBusy(null); }
  }
  return <section className="mt-8"><h2 className="text-2xl font-semibold"><T>My classes</T></h2>
    {!classes.length && <p className="mt-4 rounded-lg border p-4 text-sm text-muted-foreground"><T>No classes are scheduled yet.</T></p>}
    <div className="mt-4 space-y-4">{classes.map((c) => <article key={c.id} className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{c.subject}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Addis_Ababa" }).format(new Date(c.startsAt))} · {c.durationMinutes} <T>minutes</T> · <T>Africa/Addis_Ababa time</T></p>
        <p className="mt-1 text-sm text-muted-foreground"><T>Tutor</T>: {c.tutor} · <T>Learner</T>: {c.learner} · {t(c.status)}</p></div>
        {c.status === "scheduled" && <a className="text-sm font-medium text-primary underline" href={c.meetingUrl} target="_blank" rel="noreferrer"><T>Join class</T> · {c.provider === "zoom" ? "Zoom" : "Google Meet"}</a>}
      </div>
      {c.attendance && <p className="mt-3 text-sm"><T>Attendance</T>: {t(c.attendance)}{c.attendanceNote ? ` · ${c.attendanceNote}` : ""}</p>}
      {c.progressNote && <div className="mt-3 rounded-lg bg-muted/40 p-3 text-sm"><p className="font-medium"><T>Progress note</T></p><p className="mt-1 whitespace-pre-wrap">{c.progressNote}</p></div>}
      {c.canManage && <div className="mt-4 grid gap-4 border-t pt-4 md:grid-cols-2"><div className="space-y-2"><label className="text-sm font-medium" htmlFor={`attendance-${c.id}`}><T>Record attendance</T></label><select id={`attendance-${c.id}`} defaultValue={c.attendance || "present"} className="h-10 w-full rounded-md border bg-background px-3"><option value="present">{t("present")}</option><option value="absent">{t("absent")}</option><option value="late">{t("late")}</option><option value="excused">{t("excused")}</option></select><Textarea aria-label={t("Attendance note")} id={`attendance-note-${c.id}`} defaultValue={c.attendanceNote} maxLength={1000} rows={2} placeholder={t("Attendance note")} /><Button variant="outline" disabled={busy === c.id} onClick={() => { const status = (document.getElementById(`attendance-${c.id}`) as HTMLSelectElement).value as "present" | "absent" | "late" | "excused"; const note = (document.getElementById(`attendance-note-${c.id}`) as HTMLTextAreaElement).value; void run(c.id, () => saveAttendance({ data: { id: c.id, status, note } })); }}><T>Save attendance</T></Button></div>
        <div className="space-y-2"><label className="text-sm font-medium" htmlFor={`progress-${c.id}`}><T>Progress note</T></label><Textarea id={`progress-${c.id}`} maxLength={3000} rows={3} value={notes[c.id] ?? c.progressNote} onChange={(e) => setNotes((old) => ({ ...old, [c.id]: e.target.value }))} placeholder={t("Progress note")} /><Button variant="outline" disabled={busy === c.id || !(notes[c.id] ?? c.progressNote).trim()} onClick={() => void run(c.id, () => saveNote({ data: { id: c.id, content: notes[c.id] ?? c.progressNote } }))}><T>Save progress note</T></Button></div></div>}
    </article>)}</div>
  </section>;
}
