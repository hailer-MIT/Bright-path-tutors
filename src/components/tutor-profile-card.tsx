import { BadgeCheck, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { T, useLang } from "@/lib/i18n";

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

export function TutorProfileCard({ tutor }: { tutor: TutorCard }) {
  const { t } = useLang();
  return (
    <div className="flex flex-col rounded-2xl border bg-card p-6">
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 font-semibold text-primary">
          {tutor.name.split(" ").map((x) => x[0]).join("")}
        </div>
        <div>
          <p className="flex items-center gap-1 font-medium">
            {tutor.name}
            {tutor.demo && <span className="ml-2 text-[10px] uppercase tracking-wider text-muted-foreground">demo</span>}
            {tutor.verified && <BadgeCheck className="h-4 w-4 text-primary" aria-label="Verified" />}
          </p>
          {tutor.gradeBand && <p className="text-xs text-muted-foreground"><T>Grades</T> {tutor.gradeBand}</p>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1">{tutor.subjects.map((d) => <span key={d} className="rounded-md bg-secondary px-2 py-0.5 text-xs">{t(d)}</span>)}</div>
      <p className="mt-3 flex-1 text-sm text-muted-foreground line-clamp-3">{t(tutor.profileText || tutor.bio || "")}</p>
      <div className="mt-4 flex items-center justify-between">
        <p className="flex items-center gap-1 text-sm">
          {tutor.verified && <Star className="h-4 w-4 fill-accent text-accent" />}
          {tutor.priceEtb != null ? `${tutor.priceEtb} {t("ETB/hr")}` : t("Contact for pricing")}
        </p>
        <Button size="sm" asChild><a href={`/tutors/${tutor.id}`}><T>View profile</T></a></Button>
      </div>
    </div>
  );
}
