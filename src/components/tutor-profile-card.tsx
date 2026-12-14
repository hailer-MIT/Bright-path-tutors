import { BadgeCheck, Star } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { T, useLang } from "@/lib/i18n";
import { canonicalSubjects } from "@/lib/subjects";

export type TutorCard = {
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

/**
 * Tutor summary card. "View profile" navigates to the public `/tutors/$slug` page and "Book"
 * opens the lesson-request sheet supplied by the parent view.
 */
export function TutorProfileCard({ tutor, onBook }: { tutor: TutorCard; onBook?: () => void }) {
  const { t } = useLang();
  const subjects = canonicalSubjects(tutor.subjects);
  return (
    <div className="flex flex-col rounded-2xl border bg-card p-6">
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 font-semibold text-primary">
          {tutor.name.split(" ").map((x) => x[0]).join("")}
        </div>
        <div>
          <p className="flex items-center gap-1 font-medium">
            {tutor.name}
            {tutor.demo && <span className="ml-1 text-[10px] uppercase tracking-wider text-muted-foreground">{t("demo")}</span>}
            {tutor.verified && <BadgeCheck className="h-4 w-4 text-primary" aria-label={t("Verified tutor")} />}
          </p>
          {tutor.gradeBand && <p className="text-xs text-muted-foreground"><T>Grades</T> {tutor.gradeBand}</p>}
        </div>
      </div>
      {subjects.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1">
          {subjects.map((subject) => <span key={subject} className="rounded-md bg-secondary px-2 py-0.5 text-xs">{t(subject)}</span>)}
        </div>
      )}
      <p className="mt-3 flex-1 text-sm text-muted-foreground line-clamp-3">{t(tutor.profileText || tutor.bio || "")}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1 text-sm">
          {tutor.verified && <Star className="h-4 w-4 fill-accent text-accent" aria-hidden="true" />}
          {tutor.priceEtb != null ? `${tutor.priceEtb} ${t("ETB/hr")}` : t("Contact for pricing")}
        </p>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" asChild>
            <Link to="/tutors/$slug" params={{ slug: tutor.id }}><T>View profile</T></Link>
          </Button>
          <Button size="sm" onClick={onBook} disabled={!onBook}><T>Book</T></Button>
        </div>
      </div>
    </div>
  );
}
