import { useState } from "react";
import { BadgeCheck, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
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
 * Tutor summary card. The profile action opens full public details; booking stays in the parent view.
 */
export function TutorProfileCard({ tutor, onBook }: { tutor: TutorCard; onBook?: () => void }) {
  const { t } = useLang();
  const [profileOpen, setProfileOpen] = useState(false);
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
          <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
            <DialogTrigger asChild><Button size="sm" variant="outline"><T>View profile</T></Button></DialogTrigger>
            <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 pr-7">{tutor.name}{tutor.verified && <BadgeCheck className="h-5 w-5 text-primary" aria-label={t("Verified tutor")} />}</DialogTitle>
                <DialogDescription>{tutor.demo ? t("Sample tutor profile") : t("Tutor profile")}</DialogDescription>
              </DialogHeader>
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {tutor.gradeBand && <span className="rounded-md bg-secondary px-2 py-1"><T>Grades</T> {tutor.gradeBand}</span>}
                  {tutor.priceEtb != null ? <span className="rounded-md bg-secondary px-2 py-1">{tutor.priceEtb} {t("ETB/hr")}</span> : <span className="rounded-md bg-secondary px-2 py-1"><T>Contact for pricing</T></span>}
                  {tutor.verified && <span className="inline-flex items-center gap-1 text-primary"><Star className="h-4 w-4 fill-current" aria-hidden="true" /><T>Verified tutor</T></span>}
                </div>
                <div><h3 className="text-sm font-semibold"><T>Subjects</T></h3><div className="mt-2 flex flex-wrap gap-2">{subjects.map((subject) => <span key={subject} className="rounded-md bg-secondary px-2 py-1 text-sm">{t(subject)}</span>)}</div></div>
                {(tutor.profileText || tutor.bio) && <div><h3 className="text-sm font-semibold"><T>About the tutor</T></h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{t(tutor.profileText || tutor.bio || "")}</p></div>}
                {tutor.bio && tutor.profileText && tutor.bio !== tutor.profileText && <div><h3 className="text-sm font-semibold"><T>Teaching approach</T></h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{t(tutor.bio)}</p></div>}
                {onBook && <Button className="w-full sm:w-auto" onClick={() => { setProfileOpen(false); onBook(); }}><T>Request a lesson</T></Button>}
              </div>
            </DialogContent>
          </Dialog>
          <Button size="sm" onClick={onBook} disabled={!onBook}><T>Book</T></Button>
        </div>
      </div>
    </div>
  );
}
