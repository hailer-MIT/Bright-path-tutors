import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageIntro } from "@/components/site-chrome";
import { StatusBadge } from "@/components/dash";
import { supabase } from "@/integrations/supabase/client";
import {
  getMe, listInvitations, myApplications, respondInvitation, sendInvitation, submitTestimonial, updateProfile,
} from "@/lib/account.functions";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [{ title: "My account — Bright Path Tutors" }, { name: "robots", content: "noindex" }] }),
  component: Account,
});

const err = (e: unknown) => toast.error(e instanceof Error ? e.message : "Something went wrong");

function Account() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const me = useQuery({ queryKey: ["me"], queryFn: useServerFn(getMe) });
  const save = useMutation({ mutationFn: useServerFn(updateProfile), onSuccess: () => { toast.success("Profile saved"); qc.invalidateQueries({ queryKey: ["me"] }); }, onError: err });

  const signOut = async () => {
    await qc.cancelQueries(); qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  if (me.isLoading) return <p className="mx-auto max-w-3xl px-4 py-16 text-muted-foreground">Loading…</p>;
  if (me.error || !me.data) return <p className="mx-auto max-w-3xl px-4 py-16">Could not load your account.</p>;
  const m = me.data;
  return (
    <>
      <PageIntro eyebrow="Account" title={`Hi ${m.displayName ?? "there"}`} text={`${m.email ?? ""} · roles: ${m.roles.join(", ") || "none"}`} />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-2">
        <section className="space-y-4 rounded-2xl border bg-card p-6">
          <h2 className="text-xl font-semibold">Profile</h2>
          <form key={m.displayName ?? ""} className="space-y-4" onSubmit={(e) => {
            e.preventDefault(); const f = new FormData(e.currentTarget);
            save.mutate({ data: { displayName: String(f.get("displayName")), language: String(f.get("language")) as "en" | "am" } });
          }}>
            <div className="space-y-2"><Label htmlFor="displayName">Display name</Label><Input id="displayName" name="displayName" defaultValue={m.displayName ?? ""} required maxLength={80} /></div>
            <div className="space-y-2"><Label htmlFor="language">Preferred language</Label>
              <select id="language" name="language" defaultValue={m.language} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                <option value="en">English</option><option value="am">አማርኛ (Amharic)</option>
              </select></div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={save.isPending}>Save</Button>
              {m.roles.includes("admin") && <Button variant="secondary" asChild><Link to="/admin">Open admin</Link></Button>}
              <Button type="button" variant="ghost" onClick={signOut}>Sign out</Button>
            </div>
          </form>
        </section>
        <Family />
        <Applications />
        <Testimonial />
      </div>
    </>
  );
}

function Family() {
  const qc = useQueryClient();
  const inv = useQuery({ queryKey: ["invitations"], queryFn: useServerFn(listInvitations) });
  const send = useMutation({ mutationFn: useServerFn(sendInvitation), onSuccess: () => { toast.success("Invitation sent"); qc.invalidateQueries({ queryKey: ["invitations"] }); }, onError: err });
  const respond = useMutation({ mutationFn: useServerFn(respondInvitation), onSuccess: () => { qc.invalidateQueries({ queryKey: ["invitations"] }); qc.invalidateQueries({ queryKey: ["me"] }); }, onError: err });
  return (
    <section className="space-y-4 rounded-2xl border bg-card p-6">
      <h2 className="text-xl font-semibold">Family</h2>
      <p className="text-sm text-muted-foreground">Invite your child or the other parent by email. They accept after signing in with that email.</p>
      <form className="grid grid-cols-[minmax(0,1fr)_auto] gap-2" onSubmit={(e) => {
        e.preventDefault(); const form = e.currentTarget; const f = new FormData(form);
        send.mutate({ data: { email: String(f.get("email")), relation: String(f.get("relation")) as "student" | "parent" } }, { onSuccess: () => form.reset() });
      }}>
        <Input name="email" type="email" required placeholder="email@example.com" aria-label="Invitee email" />
        <select name="relation" aria-label="Relation" className="h-10 rounded-md border bg-background px-2 text-sm"><option value="student">Child</option><option value="parent">Parent</option></select>
        <Button type="submit" className="col-span-2" disabled={send.isPending}>Send invitation</Button>
      </form>
      <ul className="space-y-2 text-sm">
        {inv.data?.length === 0 && <li className="text-muted-foreground">No invitations yet.</li>}
        {inv.data?.map((i) => (
          <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border p-3">
            <span className="min-w-0 truncate">{i.sentByMe ? `To ${i.invitee_email} (${i.relation})` : `You're invited as ${i.relation}`}</span>
            {!i.sentByMe && i.status === "pending" ? (
              <span className="flex gap-1">
                <Button size="sm" onClick={() => respond.mutate({ data: { id: i.id, accept: true } })}>Accept</Button>
                <Button size="sm" variant="ghost" onClick={() => respond.mutate({ data: { id: i.id, accept: false } })}>Decline</Button>
              </span>
            ) : <StatusBadge status={i.status} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Applications() {
  const apps = useQuery({ queryKey: ["my-applications"], queryFn: useServerFn(myApplications) });
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-6">
      <h2 className="text-xl font-semibold">Tutor applications</h2>
      {apps.data?.length === 0 && <p className="text-sm text-muted-foreground">None yet. <Link to="/apply" className="text-primary underline">Apply to teach</Link></p>}
      {apps.data?.map((a) => (
        <div key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border p-3 text-sm">
          <span className="min-w-0 truncate">{a.subjects.join(", ")} · {new Date(a.created_at).toLocaleDateString()}</span>
          <StatusBadge status={a.status} />
        </div>
      ))}
    </section>
  );
}

function Testimonial() {
  const send = useMutation({ mutationFn: useServerFn(submitTestimonial), onSuccess: () => toast.success("Thanks! An admin will review it."), onError: err });
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-6">
      <h2 className="text-xl font-semibold">Share a testimonial</h2>
      <form className="space-y-3" onSubmit={(e) => {
        e.preventDefault(); const form = e.currentTarget; const f = new FormData(form);
        const bodyEn = String(f.get("bodyEn") ?? "").trim(); const bodyAm = String(f.get("bodyAm") ?? "").trim();
        send.mutate({ data: { authorName: String(f.get("authorName")), ...(bodyEn ? { bodyEn } : {}), ...(bodyAm ? { bodyAm } : {}) } }, { onSuccess: () => form.reset() });
      }}>
        <div className="space-y-2"><Label htmlFor="authorName">Shown as</Label><Input id="authorName" name="authorName" required placeholder="Almaz T., parent" /></div>
        <div className="space-y-2"><Label htmlFor="bodyEn">In English</Label><Textarea id="bodyEn" name="bodyEn" rows={3} maxLength={600} /></div>
        <div className="space-y-2"><Label htmlFor="bodyAm">በአማርኛ (Amharic)</Label><Textarea id="bodyAm" name="bodyAm" rows={3} maxLength={600} /></div>
        <Button type="submit" disabled={send.isPending}>Submit</Button>
      </form>
    </section>
  );
}
