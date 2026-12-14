import { createFileRoute, Link, redirect, useLoaderData } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { accountHead } from "@/lib/account-meta";
import { T, useLang } from "@/lib/i18n";
import { formatClassTime } from "@/lib/time";
import { getMyClasses } from "@/lib/classes.functions";
import { ClassList } from "@/components/class-list";
import { getTutorResources, getTutorResourceLearners, getTutorResourceSubjects } from "@/lib/tutor-resources.functions";
import { TutorResourceLibrary } from "@/components/tutor-resource-library";
import { DashboardStatGrid } from "@/components/dashboard-stat-card";

export const Route = createFileRoute("/_member/tutor")({
  validateSearch: (search: Record<string, unknown>): { section?: string } => { const section = search["section"]; return typeof section === "string" ? { section } : {}; },
  beforeLoad: ({ context }) => { if (!context.account.roles.includes("tutor")) throw redirect({ to: "/account" }); },
  loader: async () => { const [classes, resources, learners, subjects] = await Promise.all([getMyClasses(), getTutorResources(), getTutorResourceLearners(), getTutorResourceSubjects()]); return { classes, resources, learners, subjects }; },
  head: () => accountHead("Tutor dashboard", "Your private Raey Tutors teaching dashboard."),
  component: TutorDashboard,
});

function TutorDashboard() {
  const { classes, resources, learners, subjects } = Route.useLoaderData();
  const counts = useLoaderData({ from: "/_member" }).counts?.byRole.tutor ?? {};
  const section = Route.useSearch().section ?? "overview";
  return <section id="overview" className="mx-auto max-w-5xl scroll-mt-6 py-6"><div className="mb-8"><p className="text-sm text-primary"><T>Teaching dashboard</T></p><h1 className="mt-2 text-3xl font-semibold"><T>Tutor dashboard</T></h1></div>{section === "overview" && <><DashboardStatGrid role="tutor" counts={counts} /><div className="mt-6 rounded-xl border bg-card p-5"><h2 className="font-semibold"><T>Welcome to your teaching dashboard</T></h2><p className="mt-2 text-sm text-muted-foreground"><T>Use My students to follow your learners and My classes to manage attendance and progress.</T></p><div className="mt-4 flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/tutor" search={{ section: "students" }}><T>My students</T></Link></Button><Button asChild variant="outline"><Link to="/tutor" search={{ section: "classes" }}><T>My classes</T></Link></Button></div></div></>}<div id="students" hidden={section !== "students"} className="scroll-mt-6"><TutorStudentManager classes={classes} /></div><div id="classes" hidden={section !== "classes"} className="scroll-mt-6"><ClassList classes={classes} /></div><div hidden={section !== "resources"}><TutorResourceLibrary resources={resources} learners={learners} subjects={subjects} canUpload /></div><Button asChild variant="outline" className="mt-6"><Link to="/account" search={{ section: "profile" }}><T>Account details</T></Link></Button></section>;
}

function TutorStudentManager({ classes }: { classes: Awaited<ReturnType<typeof getMyClasses>> }) {
  const { t } = useLang(); const [query, setQuery] = useState("");
  const students = [...classes.reduce((groups, item) => { const current = groups.get(item.learnerId) ?? { id: item.learnerId, name: item.learner, classes: [] as typeof classes }; current.classes.push(item); groups.set(item.learnerId, current); return groups; }, new Map<string, { id: string; name: string; classes: typeof classes }>()).values()]
    .filter((student) => `${student.name} ${student.classes.map((c) => c.subject).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <section><h2 className="text-2xl font-semibold"><T>My students</T></h2><p className="mt-1 text-sm text-muted-foreground"><T>Students assigned to your classes, with class and progress details.</T></p><Input className="mt-4 max-w-md" aria-label={t("Search students")} placeholder={t("Search by student or subject")} value={query} onChange={(event) => setQuery(event.target.value)} />
    {!students.length ? <p className="mt-4 rounded-lg border p-4 text-sm text-muted-foreground"><T>No students match your search.</T></p> : <div className="mt-4 grid gap-4 lg:grid-cols-2">{students.map((student) => <article key={student.id} className="rounded-xl border bg-card p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="text-lg font-semibold">{student.name}</h3><p className="mt-1 text-sm text-muted-foreground">{[...new Set(student.classes.map((item) => item.subject))].map(t).join(", ")}</p></div><span className="rounded-full bg-secondary px-2.5 py-1 text-xs">{student.classes.length} <T>classes</T></span></div><div className="mt-4 space-y-3">{student.classes.slice(0, 3).map((item) => <div key={item.id} className="rounded-lg bg-muted/40 p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><span className="font-medium">{t(item.subject)}</span><span className="text-muted-foreground">{formatClassTime(item.startsAt)}</span></div><p className="mt-1 text-muted-foreground">{t("Attendance")}: {item.attendance ? t(item.attendance) : t("Not recorded")}</p>{item.progressNote && <p className="mt-2 line-clamp-3 whitespace-pre-wrap">{item.progressNote}</p>}</div>)}</div><Button asChild variant="outline" className="mt-4 w-full"><Link to="/tutor" search={{ section: "classes" }}><T>Manage class progress</T></Link></Button></article>)}</div>}
  </section>;
}
