import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck, Star } from "lucide-react";
import { useState, useEffect } from "react";
import { BookingSheet } from "@/components/booking-sheet";
import { Button } from "@/components/ui/button";
import { PageIntro, PublicPage } from "@/components/site-chrome";
import { disciplines, tutors as demoTutors } from "@/lib/demo-data";
import { T, useLang } from "@/lib/i18n";
import { useServerFn } from "@tanstack/react-start";
import { listApprovedTutorProfiles } from "@/lib/tutor-profiles.functions";
import { TutorProfileCard } from "@/components/tutor-profile-card";

type TutorCard = {
  id: string;
  name: string;
  profileText: string;
  subjects: string[];
  gradeBand: string | null;
  priceEtb: number | null;
  bio: string | null;
  verified: boolean;
  demo?: boolean;
};

function toCard(t: typeof demoTutors[number], demo = true): TutorCard {
  return {
    id: `demo-${t.id}`,
    name: t.name,
    profileText: t.bio,
    subjects: t.disciplines,
    gradeBand: t.gradeBand,
    priceEtb: t.priceEtb,
    bio: t.bio,
    verified: t.verified,
    demo,
  };
}

const MIN_SHOWCASE = 3;

export const Route = createFileRoute("/tutors")({
  head: () => ({
    meta: [
      { title: "Find a tutor — Raey Tutors" },
      { name: "description", content: "Browse vetted tutors by subject and grade band." },
      { property: "og:title", content: "Find a tutor — Raey Tutors" },
      { property: "og:description", content: "Browse vetted tutors by subject and grade band." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Tutors,
});

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`rounded-full border px-3 py-1.5 text-sm ${active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary"}`}>{children}</button>
  );
}

function Tutors() {
  const { t: tr } = useLang();
  const [subject, setSubject] = useState<string>("All");
  const [band, setBand] = useState<string>("All");
  const [bookingFor, setBookingFor] = useState<string | null>(null);
  const listProfiles = useServerFn(listApprovedTutorProfiles);
  const [profiles, setProfiles] = useState<TutorCard[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const rows = await listProfiles();
        setProfiles(rows);
      } catch {
        setProfiles([]);
      } finally {
        setLoaded(true);
      }
    })();
  }, [listProfiles]);

  let real: TutorCard[] = profiles;
  let demoFallback: TutorCard[] = [];

  // Showcase rule: if fewer than MIN_SHOWCASE approved tutors exist, fill with
  // demo tutors so families always see 3–4 tutors until real ones are approved.
  if (real.length < MIN_SHOWCASE) {
    demoFallback = demoTutors
      .slice(0, MIN_SHOWCASE - real.length)
      .map((t) => toCard(t, true));
  }

  const all = [...real, ...demoFallback];
  const filtered = all.filter((t) =>
    (subject === "All" || t.subjects.includes(subject)) &&
    (band === "All" || t.gradeBand === band),
  );
  const target = all.find((t) => t.id === bookingFor) ?? null;

  return (
    <PublicPage>
      <PageIntro eyebrow={tr("Tutors")} title={tr("Find the right tutor")} text={tr("Every tutor here passed our checklist: degree, experience, references and a background check.")} />
      <section className="mx-auto max-w-6xl px-4">
        <div className="flex flex-wrap gap-2">
          {["All", ...disciplines].map((d) => <Chip key={d} active={subject === d} onClick={() => setSubject(d)}>{tr(d)}</Chip>)}
        </div>
        <div className="mt-3 flex gap-2">
          {["All", "4–8", "9–12"].map((b) => <Chip key={b} active={band === b} onClick={() => setBand(b)}>{b === "All" ? tr("All grades") : `${tr("Grades")} ${b}`}</Chip>)}
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((t) => (
            <div key={t.id} className="flex flex-col rounded-2xl border bg-card p-6">
              <TutorProfileCard tutor={t} />
              <div className="mt-4 flex items-center justify-between">
                <p className="flex items-center gap-1 text-sm">
                  {t.priceEtb != null ? `${t.priceEtb} {tr("ETB/hr")}` : tr("Contact for pricing")}
                </p>
                <Button size="sm" onClick={() => setBookingFor(t.id)}><T>Book</T></Button>
              </div>
            </div>
          ))}
          {filtered.length === 0 && <p className="text-muted-foreground"><T>No tutors match these filters yet.</T></p>}
        </div>
      </section>
      {target && (
        <BookingSheet
          open={bookingFor !== null}
          onOpenChange={(open) => { if (!open) setBookingFor(null); }}
          tutor={{ slug: target.id, name: target.name, subjects: [...target.subjects], gradeBand: target.gradeBand ?? "" }}
        />
      )}
    </PublicPage>
  );
}
