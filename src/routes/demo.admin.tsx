import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DashHeader, Panel, Stat, StatusBadge } from "@/components/dash";
import { applications, COMMISSION, demoLessonRequests, payments } from "@/lib/demo-data";
import { T, useLang } from "@/lib/i18n";

export const Route = createFileRoute("/demo/admin")({
  head: () => ({ meta: [
    { title: "Admin Demo | Raey Tutors" },
    { name: "description", content: "Sample tutor recruitment and payment administration for Raey Tutors." },
    { property: "og:title", content: "Admin Demo | Raey Tutors" },
    { property: "og:description", content: "Sample tutor recruitment and payment administration for Raey Tutors." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Admin,
});

const checkLabels = { degree: "Degree", experience: "Experience", references: "References", background: "Background check" } as const;

function Admin() {
  const { t } = useLang();
  const [selected, setSelected] = useState(applications[0]);
  const [pays, setPays] = useState(payments);
  const revenue = pays.filter((p) => p.status === "Confirmed").reduce((s, p) => s + p.amount, 0);
  if (!selected) return null;
  const bgOk = selected.checks.background;
  return (
    <div className="space-y-6">
      <DashHeader title="Admin overview" text="Trust and money — the two things the admin must control." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Active tutors" value="124" hint="+8 this month" />
        <Stat label="Active families" value="318" hint="+21 this month" />
        <Stat label="Sessions this week" value="642" />
        <Stat label="Platform commission" value={`${Math.round(revenue * COMMISSION).toLocaleString()} ETB`} hint={`${COMMISSION * 100}% of confirmed`} />
      </div>

      <Panel title="Teacher recruitment">
        <div className="grid gap-4 md:grid-cols-[1fr_1.4fr]">
          <ul className="space-y-2">
            {applications.map((a) => (
              <li key={a.id}>
                <button onClick={() => setSelected(a)} className={`w-full rounded-xl border p-3 text-left ${selected.id === a.id ? "border-primary bg-primary/5" : ""}`}>
                  <p className="font-medium">{a.name}</p>
                  <p className="text-xs text-muted-foreground">{t(a.discipline)} · {t(a.experience)} · {t(a.submitted)}</p>
                </button>
              </li>
            ))}
          </ul>
          <div className="rounded-xl bg-muted/50 p-4">
            <p className="font-semibold">{selected.name}</p>
            <p className="text-sm text-muted-foreground">{t(selected.discipline)}</p>
            <ul className="mt-4 space-y-2">
              {(Object.keys(checkLabels) as (keyof typeof checkLabels)[]).map((k) => (
                <li key={k} className="flex items-center gap-2 text-sm">
                  {selected.checks[k] ? <Check className="h-4 w-4 text-success" /> : <X className="h-4 w-4 text-destructive" />} {t(checkLabels[k])}
                </li>
              ))}
            </ul>
            <div className="mt-5 flex gap-2">
              <Button disabled={!bgOk} onClick={() => toast.success(t("{name} approved").replace("{name}", selected.name), { description: t("Telegram message sent to the applicant.") })}><T>Approve</T></Button>
              <Button variant="outline" onClick={() => toast(t("{name} rejected").replace("{name}", selected.name))}><T>Reject</T></Button>
            </div>
            {!bgOk && <p className="mt-2 text-xs text-muted-foreground"><T>Approve is locked until the background check clears.</T></p>}
          </div>
        </div>
      </Panel>

      <Panel title="Sample lesson requests">
        <p className="mb-3 text-sm text-muted-foreground"><T>Static demo records only. They are not real family requests and do not send email or Telegram notifications.</T></p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted-foreground"><tr><th className="py-2"><T>Reference</T></th><th><T>Family</T></th><th><T>Tutor</T></th><th><T>Subject</T></th><th><T>Grade</T></th><th><T>Preferred time</T></th><th><T>Status</T></th></tr></thead>
            <tbody>{demoLessonRequests.map((request) => <tr key={request.reference} className="border-t"><td className="py-3 font-mono">{request.reference}</td><td>{t(request.requester)}</td><td>{t(request.tutor)}</td><td>{t(request.subject)}</td><td>{t(request.grade)}</td><td>{t(request.preferredTime)}</td><td>{t(request.status)}</td></tr>)}</tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Real applications and Telegram requests">
        <p className="text-sm text-muted-foreground"><T>Private records are locked until secure administrator accounts are available.</T></p>
      </Panel>

      <Panel title="Payments & disputes">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground"><tr><th className="py-2"><T>Date</T></th><th><T>Parent</T></th><th><T>Tutor</T></th><th><T>Method</T></th><th className="text-right">ETB</th><th><T>Status</T></th><th></th></tr></thead>
            <tbody>
              {pays.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="py-3">{t(p.date)}</td><td>{p.parent}</td><td>{p.tutor}</td><td>{t(p.method)}</td>
                  <td className="text-right">{p.amount.toLocaleString()}</td>
                  <td className="pl-3"><StatusBadge status={p.status} /></td>
                  <td className="text-right">
                    {p.status !== "Confirmed" && <Button size="sm" variant="outline" onClick={() => { setPays(pays.map((x) => x.id === p.id ? { ...x, status: "Confirmed" } : x)); toast.success(t("Demo only: sample status changed; no payment was verified and no receipt was sent.")); }}>{t(p.status === "Disputed" ? "Resolve" : "Confirm")}</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

