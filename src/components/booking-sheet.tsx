import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createLessonRequest } from "@/lib/booking.functions";
import { canonicalSubject, SUBJECT_KEYS } from "@/lib/subjects";
import { zoneLabel } from "@/lib/time";
import { T, useLang } from "@/lib/i18n";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
type Day = typeof DAYS[number];

const TIME_BANDS = [
  { value: "morning", label: "Morning (8–12)" },
  { value: "afternoon", label: "Afternoon (12–17)" },
  { value: "evening", label: "Evening (17–21)" },
  { value: "weekend", label: "Weekend" },
  { value: "flexible", label: "Flexible" },
] as const;

const AGE_BANDS = [
  { value: "under_8", label: "Under 8" },
  { value: "age_8_12", label: "8–12" },
  { value: "age_13_17", label: "13–17" },
  { value: "adult", label: "Adult" },
] as const;

type TutorTarget = { slug: string; name: string; subjects: string[]; gradeBand: string };

const EMPTY = {
  subject: "",
  level: "",
  days: [] as Day[],
  timeBand: "flexible" as (typeof TIME_BANDS)[number]["value"],
  requesterName: "",
  email: "",
  phone: "",
  studentName: "",
  ageBand: "" as "" | (typeof AGE_BANDS)[number]["value"],
  notes: "",
  company: "",
};

/**
 * Three-step lesson request: what to learn, when, and who to contact.
 * Nothing is promised as booked — the team confirms the tutor by email later.
 */
export function BookingSheet({ tutor, open, onOpenChange }: { tutor: TutorTarget | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t, lang } = useLang();
  const submit = useServerFn(createLessonRequest);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState<string | null>(null);

  function reset() {
    setStep(0);
    setForm(EMPTY);
    setError("");
    setReference(null);
    setBusy(false);
  }

  function close(next: boolean) {
    if (!next) reset();
    onOpenChange(next);
  }

  function patch(values: Partial<typeof EMPTY>) {
    setForm((current) => ({ ...current, ...values }));
  }

  function toggleDay(day: Day) {
    setForm((current) => ({
      ...current,
      days: current.days.includes(day) ? current.days.filter((value) => value !== day) : [...current.days, day],
    }));
  }

  const stepOneValid = form.subject.trim().length > 0;
  const stepThreeValid = form.requesterName.trim().length > 0 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim());

  async function send() {
    if (!stepThreeValid) return;
    setBusy(true);
    setError("");
    try {
      const result = await submit({
        data: {
          tutorSlug: tutor?.slug ?? "",
          tutorName: tutor?.name ?? "",
          requesterName: form.requesterName,
          email: form.email,
          phone: form.phone,
          studentName: form.studentName,
          ageBand: form.ageBand || undefined,
          subject: canonicalSubject(form.subject),
          level: form.level,
          days: form.days,
          timeBand: form.timeBand,
          timezone: "Africa/Addis_Ababa",
          notes: form.notes,
          locale: lang === "am" ? "am" : "en",
          source: "site",
          company: form.company,
        },
      });
      setReference(result.reference);
    } catch (cause) {
      const message = cause instanceof Error ? t(cause.message) : t("Your request could not be sent. Please try again.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {reference ? t("Request received") : tutor ? t("Request a lesson with {name}").replace("{name}", tutor.name) : t("Request a lesson")}
          </DialogTitle>
          <DialogDescription>
            {reference
              ? t("Save your reference — our team replies within one working day.")
              : t("Step {n} of 3").replace("{n}", String(step + 1))}
          </DialogDescription>
        </DialogHeader>

        {reference ? (
          <div className="space-y-4">
            <CheckCircle2 className="h-9 w-9 text-primary" />
            <p className="text-sm text-muted-foreground">
              <T>We saved your request and emailed a copy to</T> <span className="break-all font-medium text-foreground">{form.email}</span>.
            </p>
            <p className="rounded-lg bg-muted px-3 py-2 font-mono text-lg tracking-wide">{reference}</p>
            <p className="text-sm text-muted-foreground">
              <T>A tutor coordinator will confirm the timetable and payment options. If anything is urgent, message us on Telegram and mention the reference.</T>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline"><a href="https://t.me/BrightPathTutors_bot" target="_blank" rel="noreferrer"><T>Open Telegram</T></a></Button>
              <Button variant="ghost" onClick={() => close(false)}><T>Done</T></Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {step === 0 && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="booking-subject"><T>Subject</T></Label>
                  <input
                    id="booking-subject"
                    list="booking-subjects"
                    value={form.subject}
                    onChange={(event) => patch({ subject: event.target.value })}
                    maxLength={80}
                    placeholder={t("e.g. Mathematics")}
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                  />
                  <datalist id="booking-subjects">
                    {(tutor?.subjects.length ? tutor.subjects : [...SUBJECT_KEYS]).map((subject) => <option key={subject} value={subject} />)}
                  </datalist>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="booking-level"><T>Grade or level</T> <span className="text-muted-foreground">(<T>optional</T>)</span></Label>
                  <Input id="booking-level" value={form.level} maxLength={80} placeholder={tutor ? t("Grades {band}").replace("{band}", tutor.gradeBand) : t("e.g. Grade 10")} onChange={(event) => patch({ level: event.target.value })} />
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <div className="space-y-2">
                  <Label><T>Preferred days</T> <span className="text-muted-foreground">(<T>optional</T>)</span></Label>
                  <div className="flex flex-wrap gap-2">
                    {DAYS.map((day) => (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        className={`rounded-full border px-3 py-1.5 text-sm ${form.days.includes(day) ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary"}`}
                      >
                        {t(day)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="booking-time"><T>Preferred time</T></Label>
                  <select id="booking-time" value={form.timeBand} onChange={(event) => patch({ timeBand: event.target.value as typeof form.timeBand })} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                    {TIME_BANDS.map((band) => <option key={band.value} value={band.value}>{t(band.label)}</option>)}
                  </select>
                  <p className="text-xs text-muted-foreground"><T>Times are in Addis Ababa time</T> ({zoneLabel()}).</p>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="booking-name"><T>Your name</T></Label>
                    <Input id="booking-name" value={form.requesterName} maxLength={120} autoComplete="name" onChange={(event) => patch({ requesterName: event.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="booking-email"><T>Email</T></Label>
                    <Input id="booking-email" type="email" value={form.email} maxLength={254} autoComplete="email" onChange={(event) => patch({ email: event.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="booking-phone"><T>Phone (optional)</T></Label>
                    <Input id="booking-phone" type="tel" value={form.phone} maxLength={40} autoComplete="tel" placeholder="+251…" onChange={(event) => patch({ phone: event.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="booking-student"><T>Student name (optional)</T></Label>
                    <Input id="booking-student" value={form.studentName} maxLength={120} onChange={(event) => patch({ studentName: event.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="booking-age"><T>Student age</T> <span className="text-muted-foreground">(<T>optional</T>)</span></Label>
                    <select id="booking-age" value={form.ageBand} onChange={(event) => patch({ ageBand: event.target.value as typeof form.ageBand })} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                      <option value="">{t("Not specified")}</option>
                      {AGE_BANDS.map((band) => <option key={band.value} value={band.value}>{t(band.label)}</option>)}
                    </select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="booking-notes"><T>Anything we should know?</T> <span className="text-muted-foreground">(<T>optional</T>)</span></Label>
                  <Textarea id="booking-notes" rows={3} maxLength={2000} value={form.notes} onChange={(event) => patch({ notes: event.target.value })} />
                </div>
                {/* Bots fill hidden fields; people never see this. */}
                <div aria-hidden="true" className="hidden">
                  <label htmlFor="booking-company">Company</label>
                  <input id="booking-company" tabIndex={-1} autoComplete="off" value={form.company} onChange={(event) => patch({ company: event.target.value })} />
                </div>
                <p className="text-xs text-muted-foreground"><T>This is a request, not a payment. Nothing is charged until you confirm with the coordinator.</T></p>
              </>
            )}

            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

            <div className="flex items-center justify-between gap-2 border-t pt-4">
              <Button variant="ghost" disabled={step === 0 || busy} onClick={() => setStep((current) => Math.max(0, current - 1))}>
                <ChevronLeft className="mr-1 h-4 w-4" /><T>Back</T>
              </Button>
              {step < 2 ? (
                <Button disabled={(step === 0 && !stepOneValid) || busy} onClick={() => setStep((current) => Math.min(2, current + 1))}>
                  <T>Continue</T><ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              ) : (
                <Button disabled={busy || !stepThreeValid} onClick={() => void send()}>
                  {busy ? t("Sending…") : t("Send request")}
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
