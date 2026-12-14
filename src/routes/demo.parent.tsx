import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DashHeader, Panel, Stat, StatusBadge, Trend } from "@/components/dash";
import { children, payments, sessionNotes, upcomingSessions } from "@/lib/demo-data";
import { T, useLang } from "@/lib/i18n";

export const Route = createFileRoute("/demo/parent")({
  head: () => ({ meta: [
    { title: "Parent Demo | Raey Tutors" },
    { name: "description", content: "Review sample family bookings, payments, and student progress." },
    { property: "og:title", content: "Parent Demo | Raey Tutors" },
    { property: "og:description", content: "Review sample family bookings, payments, and student progress." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Parent,
});

function Parent() {
  const { t } = useLang();
  const [idx, setIdx] = useState(0);
  const c = children[idx]!;
  const mine = upcomingSessions.filter((s) => s.student === c.name);
  return (
    <div className="space-y-6">
      <DashHeader title="Hello, Almaz" text="Follow each child's progress, sessions and payments." />
      <div className="flex gap-2">
        {children.map((ch, i) => (
          <Button key={ch.name} variant={i === idx ? "default" : "outline"} onClick={() => setIdx(i)}>{ch.name.split(" ")[0]} · <T>Grade</T> {ch.grade}</Button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Attendance" value={`${c.attendance}%`} />
        <Stat label="Average score" value={`${c.avgScore}`} hint={t("+{change} since start").replace("{change}", String(c.trend.at(-1)! - c.trend[0]!))} />
        <Stat label="Grade band" value={t(c.band)} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Score trend (6 weeks)"><Trend values={c.trend} /></Panel>
        <Panel title="Upcoming sessions">
          <ul className="divide-y">
            {mine.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-3 text-sm">
              <span>{t(s.when)} · {t(s.subject)}<br /><span className="text-muted-foreground">{s.tutor}</span></span>
                {s.status === "Awaiting payment" ? <Button size="sm" onClick={() => toast(t("Demo only: payment flow preview; no payment request was sent."))}><T>Pay now</T></Button> : <StatusBadge status={s.status} />}
              </li>
            ))}
            {mine.length === 0 && <li className="py-3 text-sm text-muted-foreground"><T>Nothing booked.</T></li>}
          </ul>
        </Panel>
      </div>
      <Panel title="Tutor notes">
        <ul className="space-y-3">
          {sessionNotes.map((n) => (
            <li key={n.date} className="rounded-xl bg-muted/50 p-3 text-sm">
              <p className="font-medium">{t(n.date)} · {t(n.subject)} · {n.attended ? <>{t("Attended")} · {n.score}/100</> : t("Missed")}</p>
              <p className="text-muted-foreground">{t(n.note)}</p>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Payment history">
        <ul className="divide-y text-sm">
          {payments.filter((p) => p.parent === "Almaz Kebede").map((p) => (
            <li key={p.id} className="flex justify-between py-3"><span>{t(p.date)} · {p.tutor} · {t(p.method)}</span><span>{p.amount.toLocaleString()} ETB <StatusBadge status={p.status} /></span></li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
