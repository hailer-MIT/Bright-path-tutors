import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { listLessonRequests, updateLessonRequest } from "@/lib/booking.functions";
import { T, useLang } from "@/lib/i18n";
import { formatClassTime, zoneLabel } from "@/lib/time";

type RequestRow = Awaited<ReturnType<typeof listLessonRequests>>[number];
type Status = RequestRow["status"];

const STATUS_STYLE: Record<Status, string> = {
  new: "bg-primary/15 text-primary",
  contacted: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  scheduled: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
  converted: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  declined: "bg-muted text-muted-foreground",
};

const NEXT_ACTIONS: Array<{ status: Status; label: string }> = [
  { status: "contacted", label: "Mark contacted" },
  { status: "scheduled", label: "Mark scheduled" },
  { status: "converted", label: "Mark converted" },
  { status: "declined", label: "Decline" },
];

export function LessonRequestQueue() {
  const { t } = useLang();
  const list = useServerFn(listLessonRequests);
  const update = useServerFn(updateLessonRequest);

  const [rows, setRows] = useState<RequestRow[]>([]);
  const [filter, setFilter] = useState<Status | "all">("all");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      setRows(await list());
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Lesson requests could not be loaded.");
    }
  }, [list]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function move(row: RequestRow, status: Status) {
    const note = (notes[row.id] ?? "").trim();
    if (status === "declined" && note.length < 10) {
      toast.error(t("Add a short reason (10+ characters) before declining."));
      return;
    }
    setBusy(true);
    try {
      await update({ data: { id: row.id, status, note } });
      setNotes((current) => ({ ...current, [row.id]: "" }));
      toast.success(t("Request updated"));
      await refresh();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("Unable to save."));
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return <section className="mt-10 rounded-2xl border border-destructive/40 bg-destructive/5 p-5 text-sm text-destructive">{error}</section>;
  }

  const visible = filter === "all" ? rows : rows.filter((row) => row.status === filter);
  const counts = rows.reduce<Record<string, number>>((acc, row) => ({ ...acc, [row.status]: (acc[row.status] ?? 0) + 1 }), {});

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold"><T>Lesson requests</T></h2>
          <p className="mt-1 text-sm text-muted-foreground">
            <T>Requests from the public tutor pages. Approving here records the decision only — a subscription is still created by the payment review flow.</T>
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void refresh()}><T>Refresh</T></Button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {(["all", "new", "contacted", "scheduled", "converted", "declined"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={`rounded-full border px-3 py-1 text-xs ${filter === value ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}
          >
            {t(value === "all" ? "All" : value)}{value !== "all" && counts[value] ? ` (${counts[value]})` : ""}
          </button>
        ))}
      </div>

      {visible.length === 0 && <p className="mt-6 text-sm text-muted-foreground"><T>No lesson requests in this view yet.</T></p>}

      <div className="mt-6 space-y-4">
        {visible.map((row) => (
          <article key={row.id} className="rounded-2xl border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold">
                  {row.subject}{row.level ? ` · ${row.level}` : ""}
                  <span className="ml-2 font-mono text-xs text-muted-foreground">{row.reference}</span>
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {row.tutorName || t("Any available tutor")} · {row.days.length ? row.days.join(", ") : t("flexible days")} · {t(row.timeBand)} · {zoneLabel(row.timezone)}
                </p>
                <p className="mt-1 text-sm">
                  {row.requesterName} · <span className="break-all">{row.email}</span>{row.phone ? ` · ${row.phone}` : ""}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {row.studentName || t("Student not named")}{row.ageBand ? ` (${t(row.ageBand)})` : ""} · {formatClassTime(row.createdAt)}
                </p>
                {row.notes && <p className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-muted/50 p-3 text-sm">{row.notes}</p>}
                {row.statusNote && <p className="mt-2 text-xs text-muted-foreground"><T>Last note</T>: {row.statusNote}</p>}
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[row.status]}`}>{t(row.status)}</span>
            </div>

            <div className="mt-4 grid gap-3 border-t pt-4 md:grid-cols-[1fr_auto] md:items-end">
              <div className="space-y-1">
                <Label htmlFor={`lr-note-${row.id}`}><T>Internal note (kept with the status change)</T></Label>
                <Textarea
                  id={`lr-note-${row.id}`}
                  rows={2}
                  maxLength={2000}
                  value={notes[row.id] ?? ""}
                  onChange={(event) => setNotes((current) => ({ ...current, [row.id]: event.target.value }))}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {NEXT_ACTIONS.filter((action) => action.status !== row.status).map((action) => (
                  <Button
                    key={action.status}
                    size="sm"
                    variant={action.status === "declined" ? "outline" : "default"}
                    disabled={busy}
                    onClick={() => void move(row, action.status)}
                  >
                    {t(action.label)}
                  </Button>
                ))}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button asChild size="sm" variant="ghost"><a href={`mailto:${row.email}?subject=${encodeURIComponent(`Your Raey Tutors request ${row.reference}`)}`}><T>Email the family</T></a></Button>
              <Input
                readOnly
                value={`https://t.me/BrightPathTutors_bot`}
                className="h-9 max-w-64 text-xs"
                aria-label={t("Telegram contact")}
              />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
