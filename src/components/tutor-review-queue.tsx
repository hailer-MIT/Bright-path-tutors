import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { listTutorProfilesForReview, reviewTutorProfile } from "@/lib/tutor-profiles.functions";
import { T, useLang } from "@/lib/i18n";
import { formatClassTime } from "@/lib/time";

type ReviewRow = Awaited<ReturnType<typeof listTutorProfilesForReview>>[number];

const STATUS_STYLE: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  pending_review: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  approved: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  expired: "bg-muted text-muted-foreground",
  rejected: "bg-destructive/15 text-destructive",
  suspended: "bg-muted text-muted-foreground",
};

export function TutorReviewQueue() {
  const { t } = useLang();
  const list = useServerFn(listTutorProfilesForReview);
  const review = useServerFn(reviewTutorProfile);

  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [decision, setDecision] = useState<Record<string, "approve" | "reject" | "suspend" | "reactivate">>({});
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      setRows(await list());
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Tutor profiles could not be loaded.");
    }
  }, [list]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function decide(row: ReviewRow, decisionValue: "approve" | "reject" | "suspend" | "reactivate") {
    setBusyIds((current) => new Set([...current, row.id]));
    try {
      await review({
        data: {
          id: row.id,
          decision: decisionValue,
          degreeVerified: decisionValue === "approve" ? row.degreeVerified : false,
          experienceVerified: decisionValue === "approve" ? row.experienceVerified : false,
          referencesVerified: decisionValue === "approve" ? row.referencesVerified : false,
          backgroundVerified: decisionValue === "approve" ? row.backgroundVerified : false,
          note: notes[row.id] ?? "",
          expiresInDays: 365,
        },
      });
      toast.success(t("Profile updated"));
      await refresh();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("Unable to save."));
    } finally {
      setBusyIds((current) => { const next = new Set(current); next.delete(row.id); return next; });
    }
  }

  if (error) {
    return <section className="mt-10 rounded-2xl border border-destructive/40 bg-destructive/5 p-5 text-sm text-destructive">{error}</section>;
  }

  const visible = filter === "all" ? rows : rows.filter((row) => row.status === filter);

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold"><T>Tutor profile review</T></h2>
          <p className="mt-1 text-sm text-muted-foreground">
            <T>Review tutor-written profile drafts against the verification checklist. Approving publishes the profile for 1 year; it then expires and needs re-verification.</T>
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void refresh()}><T>Refresh</T></Button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {(["all", "pending_review", "draft", "approved", "expired", "rejected", "suspended"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={`rounded-full border px-3 py-1 text-xs ${filter === value ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}
          >
            {t(value.replace("_", " "))}
          </button>
        ))}
      </div>

      {visible.length === 0 && <p className="mt-6 text-sm text-muted-foreground"><T>No tutor profiles in this view.</T></p>}

      <div className="mt-6 space-y-4">
        {visible.map((row) => (
          <article key={row.id} className="rounded-2xl border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold">{row.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{row.email}</p>
                <p className="mt-1 text-sm">
                  {row.subjects.length ? row.subjects.join(", ") : t("No subjects")} · {row.gradeBand || t("Not set")}
                  {row.priceEtb != null ? ` · ${row.priceEtb} ETB/hr` : ""}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm line-clamp-3">{row.bio || t("No bio")}</p>
                <p className="mt-2 text-[11px] text-muted-foreground">{row.createdAt}</p>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[row.status] ?? "bg-muted text-muted-foreground"}`}>{t(row.status)}</span>
            </div>

            <div className="mt-4 grid gap-3 border-t pt-4 md:grid-cols-4 md:items-end">
              <div className="col-span-3 md:col-span-2 space-y-1">
                <Label htmlFor={`review-note-${row.id}`}><T>Admin note (visible in audit trail)</T></Label>
                <Textarea
                  id={`review-note-${row.id}`}
                  rows={2}
                  maxLength={2000}
                  value={notes[row.id] ?? ""}
                  onChange={(e) => setNotes((current) => ({ ...current, [row.id]: e.target.value }))}
                />
              </div>
              <div className="col-span-1 md:col-span-2 flex flex-wrap gap-2">
                {row.status === "pending_review" || row.status === "rejected" ? (
                  <Button
                    size="sm"
                    disabled={busyIds.has(row.id)}
                    onClick={() => void decide(row, "approve")}
                  >
                    {t("Approve")}
                  </Button>
                ) : null}
                {(row.status === "pending_review" || row.status === "approved") && (
                  <Button variant="outline" size="sm" disabled={busyIds.has(row.id)} onClick={() => void decide(row, "reject")}>
                    {t("Reject")}
                  </Button>
                )}
                {row.status === "approved" && (
                  <Button variant="outline" size="sm" disabled={busyIds.has(row.id)} onClick={() => void decide(row, "suspend")}>
                    {t("Suspend")}
                  </Button>
                )}
                {(row.status === "suspended" || row.status === "expired") && (
                  <Button variant="outline" size="sm" disabled={busyIds.has(row.id)} onClick={() => void decide(row, "reactivate")}>
                    {t("Reactivate")}
                  </Button>
                )}
              </div>
            </div>

            {row.status === "approved" && (
              <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                <p>{t("Verified")}: {row.degreeVerified && row.experienceVerified && row.referencesVerified && row.backgroundVerified ? t("All checks") : t("Partial")}</p>
                {row.verifiedAt && <p>{t("Verified at")}: {formatClassTime(row.verifiedAt)}</p>}
                {row.expiresAt && <p>{t("Expires")}: {formatClassTime(row.expiresAt)}</p>}
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
