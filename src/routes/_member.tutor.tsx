import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { SignOutButton } from "@/components/account-access";
import { Button } from "@/components/ui/button";
import { accountHead } from "@/lib/account-meta";
import { T } from "@/lib/i18n";
import { getMyClasses } from "@/lib/classes.functions";
import { ClassList } from "@/components/class-list";

export const Route = createFileRoute("/_member/tutor")({
  beforeLoad: ({ context }) => { if (!context.account.roles.includes("tutor")) throw redirect({ to: "/account" }); },
  loader: () => getMyClasses(),
  head: () => accountHead("Tutor dashboard", "Your private Raey Tutors teaching dashboard."),
  component: TutorDashboard,
});

function TutorDashboard() {
  const classes = Route.useLoaderData();
  return <section id="overview" className="mx-auto max-w-4xl scroll-mt-6 py-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm text-primary"><T>Teaching dashboard</T></p><h1 className="mt-2 text-3xl font-semibold"><T>Tutor dashboard</T></h1></div><SignOutButton /></div><div id="classes" className="scroll-mt-6"><ClassList classes={classes} /></div><Button asChild variant="outline" className="mt-6"><Link to="/account"><T>Go to my account</T></Link></Button></section>;
}
