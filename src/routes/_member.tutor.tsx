import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { accountHead } from "@/lib/account-meta";
import { T } from "@/lib/i18n";
import { getMyClasses } from "@/lib/classes.functions";
import { ClassList } from "@/components/class-list";
import { getTutorResources } from "@/lib/tutor-resources.functions";
import { TutorResourceLibrary } from "@/components/tutor-resource-library";

export const Route = createFileRoute("/_member/tutor")({
  validateSearch: (search: Record<string, unknown>) => ({ section: typeof search.section === "string" ? search.section : "overview" }),
  beforeLoad: ({ context }) => { if (!context.account.roles.includes("tutor")) throw redirect({ to: "/account" }); },
  loader: async () => { const [classes, resources] = await Promise.all([getMyClasses(), getTutorResources()]); return { classes, resources }; },
  head: () => accountHead("Tutor dashboard", "Your private Raey Tutors teaching dashboard."),
  component: TutorDashboard,
});

function TutorDashboard() {
  const { classes, resources } = Route.useLoaderData();
  const { section } = Route.useSearch();
  return <section id="overview" className="mx-auto max-w-4xl scroll-mt-6 py-6"><div className="mb-8"><p className="text-sm text-primary"><T>Teaching dashboard</T></p><h1 className="mt-2 text-3xl font-semibold"><T>Tutor dashboard</T></h1></div>{section === "overview" && <div className="rounded-xl border bg-card p-5"><h2 className="font-semibold"><T>Welcome to your teaching dashboard</T></h2><p className="mt-2 text-sm text-muted-foreground"><T>Use My classes in the sidebar to view your assigned sessions.</T></p></div>}<div id="classes" hidden={section !== "classes"} className="scroll-mt-6"><ClassList classes={classes} /></div><div hidden={section !== "resources"}><TutorResourceLibrary resources={resources} canUpload /></div><Button asChild variant="outline" className="mt-6"><Link to="/account" search={{ section: "profile" }}><T>Account details</T></Link></Button></section>;
}

