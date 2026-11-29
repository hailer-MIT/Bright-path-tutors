import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageIntro } from "@/components/site-chrome";
import { StatusBadge } from "@/components/dash";
import { LiveBot } from "@/components/live-bot";
import { approveTestimonial, getMe, listApplications, listPendingTestimonials, reviewApplication } from "@/lib/account.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin — Bright Path Tutors" }, { name: "robots", content: "noindex" }] }),
  component: Admin,
});

const err = (e: unknown) => toast.error(e instanceof Error ? e.message : "Something went wrong");

function Admin() {
  const me = useQuery({ queryKey: ["me"], queryFn: useServerFn(getMe) });
  if (me.isLoading) return <p className="mx-auto max-w-6xl px-4 py-16 text-muted-foreground">Loading…</p>;
  if (!me.data?.roles.includes("admin")) return <p className="mx-auto max-w-6xl px-4 py-16">This page is for admins only.</p>;
  return (
    <>
      <PageIntro eyebrow="Admin" title="Recruitment & moderation" text="Review tutor applications, approve testimonials and message linked Telegram chats." />
      <div className="mx-auto max-w-6xl space-y-6 px-4">
        <ApplicationsQueue />
        <PendingTestimonials />
        <LiveBot />
      </div>
    </>
  );
}

function ApplicationsQueue() {
  const qc = useQueryClient();
  const apps = useQuery({ queryKey: ["admin-applications"], queryFn: useServerFn(listApplications) });
  const review = useMutation({ mutationFn: useServerFn(reviewApplication), onSuccess: () => { toast.success("Saved"); qc.invalidateQueries({ queryKey: ["admin-applications"] }); }, onError: err });
  return (
    <section className="rounded-2xl border bg-card p-6">
      <h2 className="text-xl font-semibold">Tutor applications</h2>
      <p className="mt-1 text-sm text-muted-foreground">Approve only after degree, references and background check are verified offline. Approval grants the teacher role.</p>
      <div className="mt-4 space-y-3">
        {apps.data?.length === 0 && <p className="text-sm text-muted-foreground">No applications yet.</p>}
        {apps.data?.map((a) => (
          <div key={a.id} className="rounded-lg border p-4 text-sm">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <p className="min-w-0 truncate font-medium">{a.full_name} · {a.phone}{a.telegram_username ? ` · ${a.telegram_username}` : ""}</p>
              <StatusBadge status={a.status} />
            </div>
            <p className="mt-1 text-muted-foreground">{a.subjects.join(", ")} · {a.years_experience} yrs</p>
            {a.bio && <p className="mt-2">{a.bio}</p>}
            {a.references_text && <p className="mt-2 whitespace-pre-line text-muted-foreground">References: {a.references_text}</p>}
            {a.status === "pending" && (
              <div className="mt-3 flex gap-2">
                <Button size="sm" disabled={review.isPending} onClick={() => review.mutate({ data: { id: a.id, status: "approved" } })}>Approve</Button>
                <Button size="sm" variant="ghost" disabled={review.isPending} onClick={() => review.mutate({ data: { id: a.id, status: "rejected" } })}>Reject</Button>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function PendingTestimonials() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["pending-testimonials"], queryFn: useServerFn(listPendingTestimonials) });
  const approve = useMutation({ mutationFn: useServerFn(approveTestimonial), onSuccess: () => { qc.invalidateQueries({ queryKey: ["pending-testimonials"] }); qc.invalidateQueries({ queryKey: ["testimonials"] }); }, onError: err });
  return (
    <section className="rounded-2xl border bg-card p-6">
      <h2 className="text-xl font-semibold">Testimonials awaiting approval</h2>
      <div className="mt-4 space-y-3">
        {list.data?.length === 0 && <p className="text-sm text-muted-foreground">Nothing to review.</p>}
        {list.data?.map((t) => (
          <div key={t.id} className="rounded-lg border p-4 text-sm">
            <p className="font-medium">{t.author_name}</p>
            {t.body_en && <p className="mt-1">EN: {t.body_en}</p>}
            {t.body_am && <p className="mt-1">AM: {t.body_am}</p>}
            <Button size="sm" className="mt-3" onClick={() => approve.mutate({ data: { id: t.id } })}>Approve</Button>
          </div>
        ))}
      </div>
    </section>
  );
}
