import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PublicPage } from "@/components/site-chrome";
import { SignOutButton } from "@/components/account-access";
import { getPrivateAdmin, changePrivateApplication, resolvePrivateRequest } from "@/lib/private-admin.functions";
import { listPlans, savePlan } from "@/lib/plans.functions";
import type { Plan } from "@/lib/plans";
import { accountHead } from "@/lib/account-meta";

export const Route = createFileRoute("/_member/admin")({
  beforeLoad: ({ context }) => { if (!context.account.roles.includes("admin")) throw redirect({ to: "/account" }); },
  loader: async () => { const [admin, plans] = await Promise.all([getPrivateAdmin(), listPlans()]); return { ...admin, plans }; },
  head: () => accountHead("Private administration", "Private tutor applications, plans and Telegram requests at Raey Tutors."),
  component: Admin,
});

const DOC_LABEL: Record<string, string> = { cv: "CV", certificate: "Certificate", experience: "Experience letter", conduct: "Conduct / award" };

function PlanEditor({ plan, onSave, busy }: { plan: Plan; onSave: (p: Plan) => void; busy: boolean }) {
  const [p, setP] = useState(plan);
  const lines = (v: string) => v.split("\n").map((x) => x.trim()).filter(Boolean);
  return (
    <form className="space-y-3 rounded-2xl border bg-card p-5" onSubmit={(e) => { e.preventDefault(); onSave(p); }}>
      <p className="text-xs font-semibold uppercase tracking-wider text-primary">{p.id}</p>
      <div className="space-y-1"><Label htmlFor={`${p.id}-name`}>Name</Label><Input id={`${p.id}-name`} value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} required /></div>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1"><Label htmlFor={`${p.id}-price`}>Price (ETB)</Label><Input id={`${p.id}-price`} type="number" min={0} value={p.price_etb} onChange={(e) => setP({ ...p, price_etb: Number(e.target.value) })} required /></div>
        <div className="space-y-1"><Label htmlFor={`${p.id}-period`}>Per</Label><Input id={`${p.id}-period`} value={p.period} onChange={(e) => setP({ ...p, period: e.target.value })} required /></div>
      </div>
      <div className="space-y-1"><Label htmlFor={`${p.id}-summary`}>Summary</Label><Input id={`${p.id}-summary`} value={p.summary} onChange={(e) => setP({ ...p, summary: e.target.value })} /></div>
      <div className="space-y-1"><Label htmlFor={`${p.id}-features`}>Advantages (one per line)</Label><Textarea id={`${p.id}-features`} rows={4} defaultValue={p.features.join("\n")} onChange={(e) => setP({ ...p, features: lines(e.target.value) })} /></div>
      <div className="space-y-1"><Label htmlFor={`${p.id}-perms`}>Permissions (one per line)</Label><Textarea id={`${p.id}-perms`} rows={3} defaultValue={p.permissions.join("\n")} onChange={(e) => setP({ ...p, permissions: lines(e.target.value) })} /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.featured} onChange={(e) => setP({ ...p, featured: e.target.checked })} /> Highlight as recommended</label>
      <Button type="submit" disabled={busy} className="w-full">Save {p.name}</Button>
    </form>
  );
}

function Admin() {
  const data = Route.useLoaderData(); const router = useRouter(); const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<unknown>) { setBusy(true); try { await action(); await router.invalidate(); toast.success("Saved"); } catch (e) { toast.error(e instanceof Error ? e.message : "Unable to save."); } finally { setBusy(false); } }
  return <PublicPage><section className="mx-auto max-w-6xl px-4 py-12"><div className="flex flex-wrap justify-between gap-4"><h1 className="text-3xl font-semibold">Private administration</h1><SignOutButton /></div>
    <section className="mt-10"><h2 className="text-2xl font-semibold">Tutor applications</h2>{!data.applications.length && <p className="mt-5 text-muted-foreground">No applications yet.</p>}<div className="mt-6 divide-y">{data.applications.map((a) => <article key={a.id} className="flex flex-wrap justify-between gap-4 py-5"><div className="min-w-0"><h3 className="font-semibold">{a.name}{a.gender && <span className="ml-2 text-sm font-normal text-muted-foreground">{a.gender}</span>}</h3><p className="mt-1 text-sm text-muted-foreground">{a.subjects.join(", ")} · {a.experience} years</p>{(a.email || a.phone) && <p className="mt-1 break-words text-sm">{[a.email, a.phone].filter(Boolean).join(" · ")}</p>}{a.location && <p className="mt-1 text-sm text-muted-foreground">{a.location}</p>}{a.documents.length > 0 && <p className="mt-2 flex flex-wrap gap-3 text-sm">{a.documents.map((d) => <a key={d.key} className="text-primary underline" href={`/api/admin/document?key=${encodeURIComponent(d.key)}`} target="_blank" rel="noreferrer">{DOC_LABEL[d.kind] ?? d.kind}</a>)}</p>}<p className="mt-1 text-sm">{a.status}</p></div><div className="flex items-center gap-2"><Button disabled={busy || a.status === "approved"} onClick={() => { if (window.confirm(`Approve ${a.name}? Confirm required safeguarding checks are complete.`)) void run(() => changePrivateApplication({ data: { id: a.id, status: "approved" } })); }}>Approve</Button><Button variant="outline" disabled={busy || a.status === "rejected"} onClick={() => { if (window.confirm(`Reject ${a.name}'s application?`)) void run(() => changePrivateApplication({ data: { id: a.id, status: "rejected" } })); }}>Reject</Button></div></article>)}</div></section>
    <section className="mt-12"><h2 className="text-2xl font-semibold">Subscription plans</h2><p className="mt-1 text-sm text-muted-foreground">Changes show on the public pricing page right away.</p><div className="mt-6 grid gap-4 md:grid-cols-3">{data.plans.map((p) => <PlanEditor key={p.id} plan={p} busy={busy} onSave={(np) => void run(() => savePlan({ data: np }))} />)}</div></section>
    <section className="mt-12"><h2 className="text-2xl font-semibold">Telegram requests</h2>{!data.requests.length && <p className="mt-5 text-muted-foreground">No requests yet.</p>}<div className="mt-6 divide-y">{data.requests.map((r) => <article key={r.id} className="flex flex-wrap justify-between gap-4 py-5"><div className="min-w-0 flex-1"><h3 className="font-semibold">{r.name} · {r.kind}</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm">{r.body}</p><p className="mt-2 text-xs text-muted-foreground">{r.status}</p></div><Button variant="outline" disabled={busy || r.status === "resolved"} onClick={() => void run(() => resolvePrivateRequest({ data: { id: r.id } }))}>{r.status === "resolved" ? "Handled" : "Mark handled"}</Button></article>)}</div></section>
  </section></PublicPage>;
}
