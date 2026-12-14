import { useMemo, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { T, useLang } from "@/lib/i18n";
import { addPrivateApplicationNote, changePrivateApplication, linkApprovedTutorAccount } from "@/lib/private-admin.functions";
import { formatClassTime } from "@/lib/time";

type Application = {
  id: string; name: string; subjects: string[]; experience: number; status: string; date: string; email: string; phone: string; telegram: string; gender: string; location: string; bio: string; references: string; accountLinked: boolean;
  documents: { kind: string; key: string; name: string; size: number; type: string }[];
};
type Review = { id: string; applicationId: string; reviewerId: string; type: string; status: string; note: string; date: string };
const docLabels: Record<string, string> = { cv: "CV", certificate: "Certificate", experience: "Experience letter", conduct: "Conduct / award" };

export function ApplicationReviewTable({ applications, reviews }: { applications: Application[]; reviews: Review[] }) {
  const { t, lang } = useLang(); const router = useRouter();
  const [query, setQuery] = useState(""); const [status, setStatus] = useState("all"); const [selectedId, setSelectedId] = useState(""); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  const selected = applications.find((item) => item.id === selectedId);
  const filtered = useMemo(() => applications.filter((item) => {
    const text = `${item.name} ${item.email} ${item.phone} ${item.subjects.join(" ")}`.toLowerCase();
    return (status === "all" || item.status === status) && text.includes(query.trim().toLowerCase());
  }), [applications, query, status]);
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    try { await action(); await router.invalidate(); toast.success(t("Saved")); }
    catch (error) { toast.error(error instanceof Error ? t(error.message) : t("Unable to save.")); }
    finally { setBusy(false); }
  }
  const open = (item: Application) => { setSelectedId(item.id); setNote(""); };
  const actions = (item: Application) => <div className="flex flex-wrap gap-2">
    <Button size="sm" disabled={busy || item.status === "approved"} onClick={() => { if (window.confirm(t("Approve {name}? Confirm required safeguarding checks are complete.").replace("{name}", item.name))) void run(() => changePrivateApplication({ data: { id: item.id, status: "approved" } })); }}><T>Approve</T></Button>
    <Button size="sm" variant="outline" disabled={busy || item.status === "rejected"} onClick={() => { if (window.confirm(t("Reject {name}'s application?").replace("{name}", item.name))) void run(() => changePrivateApplication({ data: { id: item.id, status: "rejected" } })); }}><T>Reject</T></Button>
    {item.status === "approved" && !item.accountLinked && <Button size="sm" variant="outline" disabled={busy || !item.email} onClick={() => { if (window.confirm(t("Link a verified account with this application's email and grant tutor access?"))) void run(() => linkApprovedTutorAccount({ data: { id: item.id } })); }}><T>Link account</T></Button>}
  </div>;
  return <>
    <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
      <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" aria-label={t("Search applications")} placeholder={t("Search name, email, phone, or subject")} value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      <select aria-label={t("Filter applications by status")} className="h-10 rounded-md border bg-background px-3 text-sm" value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">{t("All statuses")}</option><option value="pending">{t("pending")}</option><option value="approved">{t("approved")}</option><option value="rejected">{t("rejected")}</option></select>
    </div>
    <p className="mt-2 text-sm text-muted-foreground">{filtered.length} <T>applications</T></p>
    {!filtered.length ? <p className="mt-5 rounded-lg border p-5 text-sm text-muted-foreground"><T>No applications match this search.</T></p> : <>
      <div className="mt-4 hidden overflow-x-auto rounded-lg border md:block"><table className="w-full min-w-[780px] text-left text-sm"><thead className="bg-muted/50"><tr><th className="p-3 font-medium"><T>Applicant</T></th><th className="p-3 font-medium"><T>Subjects</T></th><th className="p-3 font-medium"><T>Experience</T></th><th className="p-3 font-medium"><T>Submitted</T></th><th className="p-3 font-medium"><T>Status</T></th><th className="p-3 font-medium"><T>Actions</T></th></tr></thead><tbody className="divide-y">{filtered.map((item) => <tr key={item.id} className="cursor-pointer hover:bg-muted/30" onClick={() => open(item)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(item); } }} tabIndex={0}><td className="p-3"><button className="text-left font-medium text-primary underline-offset-4 hover:underline" onClick={(event) => { event.stopPropagation(); open(item); }}>{item.name}</button><span className="block max-w-56 truncate text-xs text-muted-foreground">{item.email}</span></td><td className="max-w-56 p-3">{item.subjects.map(t).join(", ") || "—"}</td><td className="p-3">{item.experience} <T>years</T></td><td className="p-3">{new Date(item.date).toLocaleDateString()}</td><td className="p-3"><span className="rounded-full bg-secondary px-2 py-1 text-xs">{t(item.status)}</span></td><td className="p-3" onClick={(event) => event.stopPropagation()}>{actions(item)}</td></tr>)}</tbody></table></div>
      <div className="mt-4 space-y-3 md:hidden">{filtered.map((item) => <article key={item.id} className="rounded-lg border bg-card p-4"><button className="text-left font-semibold text-primary" onClick={() => open(item)}>{item.name}</button><p className="mt-1 break-all text-sm text-muted-foreground">{item.email}</p><p className="mt-2 text-sm">{item.subjects.map(t).join(", ") || "—"} · {item.experience} <T>years</T></p><div className="mt-3 flex items-center justify-between gap-2"><span className="rounded-full bg-secondary px-2 py-1 text-xs">{t(item.status)}</span><Button variant="outline" size="sm" onClick={() => open(item)}><T>View details</T></Button></div></article>)}</div>
    </>}
    <Dialog open={Boolean(selected)} onOpenChange={(openState) => { if (!openState) setSelectedId(""); }}>
      {selected && <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle>{selected.name}</DialogTitle><DialogDescription>{selected.email} · {selected.phone} · {t(selected.status)} · {formatClassTime(selected.date, { locale: lang === "am" ? "am-ET" : "en-ET" })}</DialogDescription></DialogHeader>
        <dl className="grid gap-4 rounded-lg border bg-muted/20 p-4 text-sm sm:grid-cols-2"><div><dt className="font-medium"><T>Subjects</T></dt><dd className="mt-1">{selected.subjects.map(t).join(", ") || "—"}</dd></div><div><dt className="font-medium"><T>Experience</T></dt><dd className="mt-1">{selected.experience} <T>years</T></dd></div>{selected.gender && <div><dt className="font-medium"><T>Gender</T></dt><dd className="mt-1">{t(selected.gender)}</dd></div>}{selected.location && <div><dt className="font-medium"><T>Location</T></dt><dd className="mt-1">{selected.location}</dd></div>}{selected.telegram && <div><dt className="font-medium"><T>Telegram username</T></dt><dd className="mt-1">{selected.telegram}</dd></div>}{selected.bio && <div className="sm:col-span-2"><dt className="font-medium"><T>Short bio</T></dt><dd className="mt-1 whitespace-pre-wrap">{selected.bio}</dd></div>}{selected.references && <div className="sm:col-span-2"><dt className="font-medium"><T>References</T></dt><dd className="mt-1 whitespace-pre-wrap">{selected.references}</dd></div>}<div className="sm:col-span-2"><dt className="font-medium"><T>Documents</T></dt><dd className="mt-2 flex flex-wrap gap-2">{selected.documents.map((doc) => <a key={doc.key} className="rounded-md border bg-background px-3 py-2 text-primary underline" href={`/api/admin/document?key=${encodeURIComponent(doc.key)}`} target="_blank" rel="noreferrer">{t(docLabels[doc.kind] ?? doc.kind)} · {doc.name || t("Open private document")}</a>)}{!selected.documents.length && <span className="text-muted-foreground"><T>No documents attached.</T></span>}</dd></div></dl>
        <section><h3 className="font-semibold"><T>Review history</T></h3><div className="mt-3 space-y-2">{reviews.filter((event) => event.applicationId === selected.id).map((event) => <article key={event.id} className="rounded-lg bg-muted/50 p-3 text-sm"><p className="font-medium">{event.type === "note" ? t("Reviewer note") : `${t("Status changed to")} ${t(event.status)}`}</p>{event.note && <p className="mt-1 whitespace-pre-wrap">{event.note}</p>}<p className="mt-1 text-xs text-muted-foreground">{formatClassTime(event.date, { locale: lang === "am" ? "am-ET" : "en-ET" })}</p></article>)}{!reviews.some((event) => event.applicationId === selected.id) && <p className="text-sm text-muted-foreground"><T>No review history yet.</T></p>}</div>
          <form className="mt-4 space-y-2" onSubmit={(event) => { event.preventDefault(); const value = note.trim(); if (value) void run(async () => { await addPrivateApplicationNote({ data: { id: selected.id, note: value } }); setNote(""); }); }}><Label htmlFor="application-review-note"><T>Add internal note</T></Label><Textarea id="application-review-note" rows={3} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} /><Button type="submit" variant="outline" disabled={busy || !note.trim()}><T>Save note</T></Button></form>
        </section>
        <div className="border-t pt-4"><div className="flex flex-wrap items-center justify-between gap-3">{selected.accountLinked ? <p className="text-sm text-muted-foreground"><T>Linked to a verified tutor account.</T></p> : selected.status === "approved" ? <p className="text-sm text-muted-foreground"><T>Link a verified tutor account to enable tutor access.</T></p> : <span />}{actions(selected)}</div></div>
      </DialogContent>}
    </Dialog>
  </>;
}
