import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { PublicPage } from "@/components/site-chrome";
import { SignOutButton } from "@/components/account-access";
import { Button } from "@/components/ui/button";
import { accountHead } from "@/lib/account-meta";
import { T } from "@/lib/i18n";
import { getMyClasses } from "@/lib/classes.functions";
import { ClassList } from "@/components/class-list";

export const Route = createFileRoute("/_member/student")({
  beforeLoad: ({ context }) => { if (!context.account.roles.includes("student")) throw redirect({ to: "/account" }); },
  loader: () => getMyClasses(),
  head: () => accountHead("Student dashboard", "Your private Raey Tutors learning dashboard."),
  component: StudentDashboard,
});

function StudentDashboard() {
  const classes = Route.useLoaderData();
  return <PublicPage><section className="mx-auto max-w-4xl px-4 py-12"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm text-primary"><T>Learning dashboard</T></p><h1 className="mt-2 text-3xl font-semibold"><T>Student dashboard</T></h1></div><SignOutButton /></div><ClassList classes={classes} /><Button asChild variant="outline" className="mt-6"><Link to="/account"><T>Go to my account</T></Link></Button></section></PublicPage>;
}
