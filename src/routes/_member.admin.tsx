import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PublicPage } from "@/components/site-chrome";
import { SignOutButton } from "@/components/account-access";
import { getPrivateAdmin, changePrivateApplication, addPrivateApplicationNote, linkApprovedTutorAccount, resolvePrivateRequest } from "@/lib/private-admin.functions";
import { listPlans, savePlan } from "@/lib/plans.functions";
import type { Plan } from "@/lib/plans";
import { getPrivateBillingSetup, savePrivateBillingSettings, savePrivatePaymentDestination } from "@/lib/billing.functions";
import { reviewManualPayment } from "@/lib/payments.functions";
import { getClassSchedulingOptions, getMyClasses, scheduleClass } from "@/lib/classes.functions";
import { ClassList } from "@/components/class-list";
import { accountHead } from "@/lib/account-meta";
import { T, useLang } from "@/lib/i18n";

export const Route = createFileRoute("/_member/admin")({
  beforeLoad: ({ context }) => { if (!context.account.roles.includes("admin")) throw redirect({ to: "/account" }); },
  loader: async () => { const [admin, plans, billing, scheduleOptions, classes] = await Promise.all([getPrivateAdmin(), listPlans(), getPrivateBillingSetup(), getClassSchedulingOptions(), getMyClasses()]); return { ...admin, plans, billing, scheduleOptions, classes }; },
  head: () => accountHead("Private administration", "Private tutor applications, plans and Telegram requests at Raey Tutors."),
  component: Admin,
});

const DOC_LABEL: Record<string, string> = { cv: "CV", certificate: "Certificate", experience: "Experience letter", conduct: "Conduct / award" };

function PlanEditor({ plan, onSave, busy }: { plan: Plan; onSave: (p: Plan) => void; busy: boolean }) {
  const { t } = useLang();
  const [p, setP] = useState(plan);
  const lines = (v: string) => v.split("\n").map((x) => x.trim()).filter(Boolean);
  return (
    <form className="space-y-3 rounded-2xl border bg-card p-5" onSubmit={(e) => { e.preventDefault(); onSave(p); }}>
      <p className="text-xs font-semibold uppercase tracking-wider text-primary">{t(p.name)}</p>
      <div className="space-y-1"><Label htmlFor={`${p.id}-name`}><T>Name</T></Label><Input id={`${p.id}-name`} value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} required /></div>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1"><Label htmlFor={`${p.id}-price`}><T>Price (ETB)</T></Label><Input id={`${p.id}-price`} type="number" min={0} value={p.price_etb} onChange={(e) => setP({ ...p, price_etb: Number(e.target.value) })} required /></div>
        <div className="space-y-1"><Label htmlFor={`${p.id}-period`}><T>Per</T></Label><Input id={`${p.id}-period`} value={p.period} onChange={(e) => setP({ ...p, period: e.target.value })} required /></div>
      </div>
      <div className="space-y-1"><Label htmlFor={`${p.id}-duration`}><T>Access duration (days)</T></Label><Input id={`${p.id}-duration`} type="number" min={1} max={366} value={p.duration_days ?? ""} onChange={(e) => setP({ ...p, duration_days: e.target.value ? Number(e.target.value) : null })} /><p className="text-xs text-muted-foreground"><T>Required before manual payments can be enabled.</T></p></div>
      <div className="space-y-1"><Label htmlFor={`${p.id}-sessions`}><T>Included sessions</T></Label><Input id={`${p.id}-sessions`} type="number" min={1} max={200} value={p.sessions_included ?? ""} onChange={(e) => setP({ ...p, sessions_included: e.target.value ? Number(e.target.value) : null })} /><p className="text-xs text-muted-foreground"><T>Required before manual payments can be enabled.</T></p></div>
      <div className="space-y-1"><Label htmlFor={`${p.id}-summary`}><T>Summary</T></Label><Input id={`${p.id}-summary`} value={p.summary} onChange={(e) => setP({ ...p, summary: e.target.value })} /></div>
      <div className="space-y-1"><Label htmlFor={`${p.id}-features`}><T>Advantages (one per line)</T></Label><Textarea id={`${p.id}-features`} rows={4} defaultValue={p.features.join("\n")} onChange={(e) => setP({ ...p, features: lines(e.target.value) })} /></div>
      <div className="space-y-1"><Label htmlFor={`${p.id}-perms`}><T>Permissions (one per line)</T></Label><Textarea id={`${p.id}-perms`} rows={3} defaultValue={p.permissions.join("\n")} onChange={(e) => setP({ ...p, permissions: lines(e.target.value) })} /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.featured} onChange={(e) => setP({ ...p, featured: e.target.checked })} /> <T>Highlight as recommended</T></label>
      <Button type="submit" disabled={busy} className="w-full">{t("Save {name}").replace("{name}", t(p.name))}</Button>
    </form>
  );
}

type PaymentDestination = { id: string; provider: "telebirr" | "cbe_birr"; accountLabel: string; accountNumber: string; active: boolean; sort: number };
function DestinationEditor({ destination, onSave, busy }: { destination?: PaymentDestination; onSave: (d: Omit<PaymentDestination, "sort"> & { id?: string }) => void; busy: boolean }) {
  const { t } = useLang();
  return <form className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); onSave({ ...(destination ? { id: destination.id } : {}), provider: f.get("provider") === "cbe_birr" ? "cbe_birr" : "telebirr", accountLabel: String(f.get("accountLabel")), accountNumber: String(f.get("accountNumber")), active: f.get("active") === "on" }); }}>
    <div className="space-y-1"><Label><T>Payment service</T></Label><select name="provider" defaultValue={destination?.provider ?? "telebirr"} className="h-10 w-full rounded-md border bg-background px-3"><option value="telebirr">Telebirr</option><option value="cbe_birr">CBE Birr</option></select></div>
    <div className="space-y-1"><Label><T>Account display name</T></Label><Input name="accountLabel" defaultValue={destination?.accountLabel ?? ""} minLength={2} maxLength={100} required /></div>
    <div className="space-y-1"><Label><T>Payment phone or account number</T></Label><Input name="accountNumber" defaultValue={destination?.accountNumber ?? ""} minLength={5} maxLength={40} required /></div>
    <label className="flex items-center gap-2 text-sm"><input name="active" type="checkbox" defaultChecked={destination?.active ?? true} /> <T>Active destination</T></label>
    <Button className="sm:col-span-2" type="submit" variant="outline" disabled={busy}>{t(destination ? "Save destination" : "Add destination")}</Button>
  </form>;
}

function BillingEditor({ settings, destinations, onSave, onDestinationSave, busy }: { settings: { agreementVersion: string; agreementText: string; agreementTextAm: string; refundPolicy: string; refundPolicyAm: string; activationAfterApproval: boolean; enabled: boolean }; destinations: PaymentDestination[]; onSave: (data: typeof settings) => void; onDestinationSave: (d: Omit<PaymentDestination, "sort"> & { id?: string }) => void; busy: boolean }) {
  const { t } = useLang();
  return <div className="space-y-6"><div className="grid gap-4 md:grid-cols-2">{destinations.map((d) => <DestinationEditor key={d.id} destination={d} onSave={onDestinationSave} busy={busy} />)}</div><DestinationEditor onSave={onDestinationSave} busy={busy} />
    <form className="space-y-4 rounded-2xl border bg-card p-5" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); onSave({ agreementVersion: String(f.get("agreementVersion")), agreementText: String(f.get("agreementText")), agreementTextAm: String(f.get("agreementTextAm")), refundPolicy: String(f.get("refundPolicy")), refundPolicyAm: String(f.get("refundPolicyAm")), activationAfterApproval: f.get("activationAfterApproval") === "on", enabled: f.get("enabled") === "on" }); }}>
      <div className="space-y-1"><Label htmlFor="agreementVersion"><T>Agreement version</T></Label><Input id="agreementVersion" name="agreementVersion" defaultValue={settings.agreementVersion} maxLength={40} /></div>
      <div className="space-y-1"><Label htmlFor="agreementText"><T>Plan agreement (English)</T></Label><Textarea id="agreementText" name="agreementText" rows={5} defaultValue={settings.agreementText} maxLength={5000} /></div>
      <div className="space-y-1"><Label htmlFor="agreementTextAm"><T>Plan agreement (Amharic)</T></Label><Textarea id="agreementTextAm" name="agreementTextAm" rows={5} defaultValue={settings.agreementTextAm} maxLength={5000} /></div>
      <div className="space-y-1"><Label htmlFor="refundPolicy"><T>Cancellation and refund policy (English)</T></Label><Textarea id="refundPolicy" name="refundPolicy" rows={4} defaultValue={settings.refundPolicy} maxLength={5000} /></div>
      <div className="space-y-1"><Label htmlFor="refundPolicyAm"><T>Cancellation and refund policy (Amharic)</T></Label><Textarea id="refundPolicyAm" name="refundPolicyAm" rows={4} defaultValue={settings.refundPolicyAm} maxLength={5000} /></div>
      <label className="flex items-start gap-2 text-sm"><input className="mt-1" name="activationAfterApproval" type="checkbox" defaultChecked={settings.activationAfterApproval} /><span><T>The plan starts when an administrator approves payment; its end date is calculated from the saved duration.</T></span></label>
      <label className="flex items-center gap-2 text-sm"><input name="enabled" type="checkbox" defaultChecked={settings.enabled} /> <T>Enable manual payments</T></label>
      <p className="text-xs text-muted-foreground"><T>Payments can only be enabled after bilingual terms and refund rules, all plan prices, durations and session allowances, and at least one active destination are saved.</T></p>
      <Button type="submit" disabled={busy}><T>Save billing setup</T></Button>
    </form>
  </div>;
}

function ClassScheduler({ options, onSave, busy }: { options: Awaited<ReturnType<typeof getClassSchedulingOptions>>; onSave: (data: { learnerKind: "student" | "managed_child"; learnerId: string; tutorUserId: string; planSubscriptionId: string; subject: string; startsAt: string; durationMinutes: 45 | 60 | 90; meetingProvider: "zoom" | "google_meet"; meetingUrl: string }) => void; busy: boolean }) {
  const { t } = useLang();
  return <form className="mt-5 grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-2" onSubmit={(e) => {
    e.preventDefault(); const f = new FormData(e.currentTarget); const subscription = options.subscriptions.find((x) => x.id === String(f.get("subscription")));
    const raw = String(f.get("startsAt")); if (!subscription || !raw) return;
    const startsAt = new Date(`${raw}:00+03:00`).toISOString();
    onSave({ learnerKind: subscription.learnerKind, learnerId: subscription.learnerId, planSubscriptionId: subscription.id, tutorUserId: String(f.get("tutor")), subject: String(f.get("subject")), startsAt, durationMinutes: Number(f.get("duration")) as 45 | 60 | 90, meetingProvider: f.get("provider") === "zoom" ? "zoom" : "google_meet", meetingUrl: String(f.get("meetingUrl")) });
  }}>
    <div className="space-y-1"><Label htmlFor="class-subscription"><T>Active learner plan</T></Label><select id="class-subscription" name="subscription" required disabled={!options.subscriptions.length} className="h-10 w-full rounded-md border bg-background px-3">{options.subscriptions.map((s) => <option key={s.id} value={s.id}>{s.learner} · {t(s.plan)} · {new Date(s.endsAt).toLocaleDateString()}</option>)}</select></div>
    <div className="space-y-1"><Label htmlFor="class-tutor"><T>Linked tutor</T></Label><select id="class-tutor" name="tutor" required disabled={!options.tutors.length} className="h-10 w-full rounded-md border bg-background px-3">{options.tutors.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
    <div className="space-y-1"><Label htmlFor="class-subject"><T>Subject</T></Label><Input id="class-subject" name="subject" required minLength={1} maxLength={80} /></div>
    <div className="space-y-1"><Label htmlFor="class-start"><T>Start time (Africa/Addis_Ababa)</T></Label><Input id="class-start" name="startsAt" type="datetime-local" required /></div>
    <div className="space-y-1"><Label htmlFor="class-duration"><T>Duration</T></Label><select id="class-duration" name="duration" defaultValue="60" className="h-10 w-full rounded-md border bg-background px-3"><option value="45">45 <T>minutes</T></option><option value="60">60 <T>minutes</T></option><option value="90">90 <T>minutes</T></option></select></div>
    <div className="space-y-1"><Label htmlFor="class-provider"><T>Meeting provider</T></Label><select id="class-provider" name="provider" className="h-10 w-full rounded-md border bg-background px-3"><option value="google_meet">Google Meet</option><option value="zoom">Zoom</option></select></div>
    <div className="space-y-1 md:col-span-2"><Label htmlFor="class-link"><T>Private meeting URL</T></Label><Input id="class-link" name="meetingUrl" type="url" required pattern="https://.*" placeholder="https://" /></div>
    <Button className="md:col-span-2" disabled={busy || !options.subscriptions.length || !options.tutors.length}><T>Schedule class</T></Button>
    {(!options.subscriptions.length || !options.tutors.length) && <p className="text-sm text-muted-foreground md:col-span-2"><T>An active subscription and a linked tutor are required before scheduling.</T></p>}
  </form>;
}

function Admin() {
  const { t } = useLang();
  const data = Route.useLoaderData(); const router = useRouter(); const [busy, setBusy] = useState(false); const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({}); const [paymentNotes, setPaymentNotes] = useState<Record<string, string>>({});
  async function run(action: () => Promise<unknown>) { setBusy(true); try { await action(); await router.invalidate(); toast.success(t("Saved")); } catch (e) { toast.error(e instanceof Error ? e.message : t("Unable to save.")); } finally { setBusy(false); } }
  return <PublicPage><section className="mx-auto max-w-6xl px-4 py-12"><div className="flex flex-wrap justify-between gap-4"><h1 className="text-3xl font-semibold"><T>Private administration</T></h1><SignOutButton /></div>
    <section className="mt-10"><h2 className="text-2xl font-semibold"><T>Class calendar</T></h2><p className="mt-1 text-sm text-muted-foreground"><T>Schedule active-plan sessions in Africa/Addis_Ababa time. Meeting links are private to assigned accounts.</T></p><ClassScheduler options={data.scheduleOptions} busy={busy} onSave={(payload) => void run(() => scheduleClass({ data: payload }))} /><ClassList classes={data.classes} /></section>
    <section className="mt-10"><h2 className="text-2xl font-semibold"><T>Tutor applications</T></h2>{!data.applications.length && <p className="mt-5 text-muted-foreground"><T>No applications yet.</T></p>}<div className="mt-6 divide-y">{data.applications.map((a) => <article key={a.id} className="flex flex-wrap justify-between gap-4 py-5"><div className="min-w-0 flex-1"><h3 className="font-semibold">{a.name}{a.gender && <span className="ml-2 text-sm font-normal text-muted-foreground">{t(a.gender)}</span>}</h3><p className="mt-1 text-sm text-muted-foreground">{a.subjects.map((s) => t(s)).join(", ")} · {a.experience} {t("years")}</p>{(a.email || a.phone) && <p className="mt-1 break-words text-sm">{[a.email, a.phone].filter(Boolean).join(" · ")}</p>}{a.location && <p className="mt-1 text-sm text-muted-foreground">{a.location}</p>}<p className="mt-1 text-sm">{t(a.status)}</p>
      <details className="mt-4 rounded-lg border bg-muted/30 p-3"><summary className="cursor-pointer text-sm font-medium"><T>Full application details</T></summary><dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        {a.telegram && <div><dt className="font-medium"><T>Telegram username</T></dt><dd className="mt-1 break-all text-muted-foreground">{a.telegram}</dd></div>}
        {a.bio && <div className="sm:col-span-2"><dt className="font-medium"><T>Short bio</T></dt><dd className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">{a.bio}</dd></div>}
        {a.references && <div className="sm:col-span-2"><dt className="font-medium"><T>References</T></dt><dd className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">{a.references}</dd></div>}
        {a.documents.map((d) => <div key={d.key}><dt className="font-medium">{t(DOC_LABEL[d.kind] ?? d.kind)}</dt><dd className="mt-1 flex flex-col gap-1"><a className="break-all text-primary underline" href={`/api/admin/document?key=${encodeURIComponent(d.key)}`} target="_blank" rel="noreferrer">{d.name || t("Open private document")}</a>{d.size > 0 && <span className="text-xs text-muted-foreground">{(d.size / (1024 * 1024)).toFixed(2)} MB · {d.type.replace("application/", "").replace("image/", "").toUpperCase()}</span>}</dd></div>)}
        {!a.documents.length && <div><dt className="font-medium"><T>Documents</T></dt><dd className="mt-1 text-muted-foreground"><T>No documents attached.</T></dd></div>}
      </dl><div className="mt-5 border-t pt-4"><h4 className="text-sm font-semibold"><T>Review history</T></h4><div className="mt-2 space-y-3">{data.reviews.filter((event) => event.applicationId === a.id).map((event) => <div key={event.id} className="rounded-md bg-background p-3 text-sm"><p className="font-medium">{event.type === "note" ? t("Reviewer note") : `${t("Status changed to")} ${t(event.status)}`}</p>{event.note && <p className="mt-1 whitespace-pre-wrap break-words">{event.note}</p>}<p className="mt-1 text-xs text-muted-foreground"><T>Reviewer ID</T>: {event.reviewerId} · {new Date(event.date).toLocaleString()}</p></div>)}{!data.reviews.some((event) => event.applicationId === a.id) && <p className="text-sm text-muted-foreground"><T>No review history yet.</T></p>}</div><form className="mt-4 space-y-2" onSubmit={(e) => { e.preventDefault(); const note = reviewNotes[a.id]?.trim(); if (note) void run(async () => { await addPrivateApplicationNote({ data: { id: a.id, note } }); setReviewNotes((current) => ({ ...current, [a.id]: "" })); }); }}><Label htmlFor={`review-note-${a.id}`}><T>Add internal note</T></Label><Textarea id={`review-note-${a.id}`} rows={3} maxLength={2000} value={reviewNotes[a.id] ?? ""} onChange={(e) => setReviewNotes((current) => ({ ...current, [a.id]: e.target.value }))} placeholder={t("Private note for other reviewers")} /><Button type="submit" variant="outline" disabled={busy || !reviewNotes[a.id]?.trim()}><T>Save note</T></Button></form></div></details></div><div className="flex flex-col items-end gap-2"><div className="flex items-center gap-2"><Button disabled={busy || a.status === "approved"} onClick={() => { if (window.confirm(t("Approve {name}? Confirm required safeguarding checks are complete.").replace("{name}", a.name))) void run(() => changePrivateApplication({ data: { id: a.id, status: "approved" } })); }}><T>Approve</T></Button><Button variant="outline" disabled={busy || a.status === "rejected"} onClick={() => { if (window.confirm(t("Reject {name}'s application?").replace("{name}", a.name))) void run(() => changePrivateApplication({ data: { id: a.id, status: "rejected" } })); }}><T>Reject</T></Button></div>{a.accountLinked ? <p className="text-xs text-muted-foreground"><T>Linked to a verified tutor account.</T></p> : <Button variant="outline" disabled={busy || a.status !== "approved" || !a.email} onClick={() => { if (window.confirm(t("Link a verified account with this application's email and grant tutor access?"))) void run(() => linkApprovedTutorAccount({ data: { id: a.id } })); }}><T>Link verified tutor account</T></Button>}</div></article>)}</div></section>
    <section className="mt-12"><h2 className="text-2xl font-semibold"><T>Subscription plans</T></h2><p className="mt-1 text-sm text-muted-foreground"><T>Changes show on the public pricing page right away.</T></p><div className="mt-6 grid gap-4 md:grid-cols-3">{data.plans.map((p) => <PlanEditor key={p.id} plan={p} busy={busy} onSave={(np) => void run(() => savePlan({ data: np }))} />)}</div></section>
    <section className="mt-12"><h2 className="text-2xl font-semibold"><T>Manual billing setup</T></h2><p className="mt-1 text-sm text-muted-foreground"><T>Payment collection stays off until complete owner-approved settings are saved.</T></p><div className="mt-6"><BillingEditor settings={data.billing.settings} destinations={data.billing.destinations} busy={busy} onSave={(settings) => void run(() => savePrivateBillingSettings({ data: settings }))} onDestinationSave={(destination) => void run(() => savePrivatePaymentDestination({ data: destination }))} /></div></section>
    <section className="mt-12"><h2 className="text-2xl font-semibold"><T>Telegram requests</T></h2>{!data.requests.length && <p className="mt-5 text-muted-foreground"><T>No requests yet.</T></p>}<div className="mt-6 divide-y">{data.requests.map((r) => <article key={r.id} className="flex flex-wrap justify-between gap-4 py-5"><div className="min-w-0 flex-1"><h3 className="font-semibold">{r.name} · {t(r.kind)}</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm">{r.body}</p><p className="mt-2 text-xs text-muted-foreground">{t(r.status)}</p></div><Button variant="outline" disabled={busy || r.status === "resolved"} onClick={() => void run(() => resolvePrivateRequest({ data: { id: r.id } }))}>{t(r.status === "resolved" ? "Handled" : "Mark handled")}</Button></article>)}</div></section>
    <section className="mt-12"><h2 className="text-2xl font-semibold"><T>Manual payment review</T></h2>{!data.payments.length && <p className="mt-5 text-muted-foreground"><T>No payment requests yet.</T></p>}<div className="mt-6 divide-y">{data.payments.map((p) => <article key={p.id} className="space-y-3 py-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{p.reference} · {p.amount.toLocaleString()} ETB</h3><p className="text-sm text-muted-foreground">{p.payer} ({p.payerEmail}) · {t("Learner")}: {p.learner} · {t(p.plan)} · {p.destination}</p><p className="mt-1 text-xs text-muted-foreground">{t(p.status)} · {new Date(p.createdAt).toLocaleString()}</p></div><a className="text-sm text-primary underline" href={`/api/account/payment-proof?id=${encodeURIComponent(p.id)}`}><T>Download payment proof</T></a></div>{p.status === "pending" && <div className="flex flex-wrap items-end gap-3"><div className="min-w-64 flex-1 space-y-1"><Label htmlFor={`payment-note-${p.id}`}><T>Rejection reason (required to reject)</T></Label><Textarea id={`payment-note-${p.id}`} rows={2} maxLength={2000} value={paymentNotes[p.id] ?? ""} onChange={(e) => setPaymentNotes((current) => ({ ...current, [p.id]: e.target.value }))} /></div><Button disabled={busy} onClick={() => { if (window.confirm(t("Approve this payment and activate the plan?"))) void run(() => reviewManualPayment({ data: { id: p.id, status: "approved", note: "" } })); }}><T>Approve payment</T></Button><Button variant="outline" disabled={busy || (paymentNotes[p.id]?.trim().length ?? 0) < 10} onClick={() => void run(() => reviewManualPayment({ data: { id: p.id, status: "rejected", note: paymentNotes[p.id] ?? "" } }))}><T>Reject payment</T></Button></div>}</article>)}</div></section>
  </section></PublicPage>;
}
