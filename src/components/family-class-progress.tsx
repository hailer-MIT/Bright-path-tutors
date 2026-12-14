import { ClassList } from "@/components/class-list";
import { T } from "@/lib/i18n";
import { getFamilyClasses } from "@/lib/classes.functions";

export function FamilyClassProgress({ classes }: { classes: Awaited<ReturnType<typeof getFamilyClasses>> }) {
  return (
    <section className="scroll-mt-6">
      <h2 className="text-2xl font-semibold"><T>Children&apos;s classes and progress</T></h2>
      <p className="mt-2 text-sm text-muted-foreground"><T>View classes, attendance and progress notes for children linked to your parent account. Class scheduling is currently managed by an administrator.</T></p>
      <ClassList classes={classes} />
    </section>
  );
}
