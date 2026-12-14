import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { BadgeCheck, ChevronLeft, Star } from "lucide-react";
import { BookingSheet } from "@/components/booking-sheet";
import { Button } from "@/components/ui/button";
import { PublicPage } from "@/components/site-chrome";
import { tutors as demoTutors } from "@/lib/demo-data";
import { T, useLang } from "@/lib/i18n";
import { canonicalSubjects } from "@/lib/subjects";
import { getTutorProfile } from "@/lib/tutor-profiles.functions";
import type { TutorCard } from "@/components/tutor-profile-card";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Demo cards are addressed as `demo-<id>` so their sample data never hits the database. */
function demoCard(slug: string): TutorCard | null {
  const demo = demoTutors.find((t) => `demo-${t.id}` === slug);
  if (!demo) return null;
  return {
    id: slug,
    name: demo.name,
    profileText: demo.bio,
    subjects: demo.disciplines,
    gradeBand: demo.gradeBand,
    priceEtb: demo.priceEtb,
    bio: demo.bio,
    verified: demo.verified,
    demo: true,
  };
}

export const Route = createFileRoute("/tutors/$slug")({
  loader: async ({ params }): Promise<{ tutor: TutorCard }> => {
    if (params.slug.startsWith("demo-")) {
      const card = demoCard(params.slug);
      if (!card) throw notFound();
      return { tutor: card };
    }
    // Real profiles are addressed by their uuid; anything else is a 404, not a query.
    if (!UUID_RE.test(params.slug)) throw notFound();
    try {
      const profile = await getTutorProfile({ data: { id: params.slug } });
      return { tutor: { ...profile } };
    } catch {
      throw notFound();
    }
  },
  head: ({ loaderData }) => {
    const tutor = loaderData?.tutor;
    const title = tutor ? `${tutor.name} — Raey Tutors` : "Tutor profile — Raey Tutors";
    const description = tutor?.bio || tutor?.profileText || "View this vetted Raey Tutors tutor profile.";
    return {
      meta: [
        { title },
        { name: "description", content: description.slice(0, 160) },
        { property: "og:title", content: title },
        { property: "og:description", content: description.slice(0, 160) },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: TutorDetail,
});

function TutorDetail() {
  const { tutor } = Route.useLoaderData();
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const subjects = canonicalSubjects(tutor.subjects);
  const about = tutor.profileText || tutor.bio || "";

  return (
    <PublicPage>
      <section className="mx-auto max-w-3xl px-4">
        <Link to="/tutors" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-4 w-4" aria-hidden="true" /><T>Back to all tutors</T>
        </Link>

        <div className="mt-4 rounded-2xl border bg-card p-6">
          <div className="flex items-start gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-primary/10 text-lg font-semibold text-primary">
              {tutor.name.split(" ").map((x) => x[0]).join("")}
            </div>
            <div className="min-w-0">
              <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold">
                {tutor.name}
                {tutor.verified && <BadgeCheck className="h-5 w-5 text-primary" aria-label={t("Verified tutor")} />}
                {tutor.demo && <span className="rounded-md bg-secondary px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">{t("Sample profile")}</span>}
              </h1>
              {tutor.gradeBand && <p className="mt-1 text-sm text-muted-foreground"><T>Grades</T> {tutor.gradeBand}</p>}
              <p className="mt-1 flex items-center gap-1 text-sm">
                {tutor.verified && <Star className="h-4 w-4 fill-accent text-accent" aria-hidden="true" />}
                {tutor.priceEtb != null ? `${tutor.priceEtb} ${t("ETB/hr")}` : t("Contact for pricing")}
              </p>
            </div>
          </div>

          {subjects.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1">
              {subjects.map((subject) => (
                <span key={subject} className="rounded-md bg-secondary px-2 py-1 text-xs">{t(subject)}</span>
              ))}
            </div>
          )}

          <h2 className="mt-6 font-semibold"><T>About this tutor</T></h2>
          <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">
            {about ? t(about) : <T>No profile text yet.</T>}
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            <Button onClick={() => setOpen(true)}><T>Book this tutor</T></Button>
            <Button variant="outline" asChild><Link to="/tutors"><T>Browse other tutors</T></Link></Button>
          </div>
        </div>
      </section>

      <BookingSheet
        open={open}
        onOpenChange={setOpen}
        tutor={{ slug: tutor.id, name: tutor.name, subjects, gradeBand: tutor.gradeBand ?? "" }}
      />
    </PublicPage>
  );
}
