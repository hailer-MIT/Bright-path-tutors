import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { accountHead } from "@/lib/account-meta";
import { T } from "@/lib/i18n";
import { getMyClasses } from "@/lib/classes.functions";
import { ClassList } from "@/components/class-list";

export const Route = createFileRoute("/_member/student")({
  validateSearch: (search: Record<string, unknown>) => ({ section: typeof search.section === "string" ? search.section : "overview" }),
  beforeLoad: ({ context }) => { if (!context.account.roles.includes("student")) throw redirect({ to: "/account" }); },
  loader: () => getMyClasses(),
  head: () => accountHead("Student dashboard", "Your private Raey Tutors learning dashboard."),
  component: StudentDashboard,
});

function StudentDashboard() {
  const classes = Route.useLoaderData();
  const { section } = Route.useSearch();
  return <section id="overview" className="mx-auto max-w-4xl scroll-mt-6 py-6"><div className="mb-8"><p className="text-sm text-primary"><T>Learning dashboard</T></p><h1 className="mt-2 text-3xl font-semibold"><T>Student dashboard</T></h1></div>{section === "overview" && <div className="rounded-xl border bg-card p-5"><h2 className="font-semibold"><T>Welcome to your learning dashboard</T></h2><p className="mt-2 text-sm text-muted-foreground"><T>Use My classes and progress in the sidebar to see your upcoming sessions.</T></p></div>}<div id="classes" hidden={section !== "classes"} className="scroll-mt-6"><ClassList classes={classes} /></div><Button asChild variant="outline" className="mt-6"><Link to="/account" search={{ section: "profile" }}><T>Account details</T></Link></Button></section>;
}
