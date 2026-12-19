import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, CalendarCheck, LineChart, Send, ShieldCheck, Star, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicPage } from "@/components/site-chrome";
import { T, useLang } from "@/lib/i18n";
import { testimonials, tutors } from "@/lib/demo-data";
import { getPublicTestimonials } from "@/lib/testimonials.functions";
import hero from "@/assets/hero-raey-classroom.png";

export const Route = createFileRoute("/")({
  loader: () => getPublicTestimonials(),
  head: () => ({
    meta: [
      { title: "Raey Tutors — Vetted tutors for grades 4–12" },
      { name: "description", content: "Book vetted tutors, pay safely, and follow your child's progress. Grades 4–12 in Addis Ababa." },
      { property: "og:title", content: "Raey Tutors — Vetted tutors for grades 4–12" },
      { property: "og:description", content: "Book vetted tutors, pay safely, and follow your child's progress." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const pillars = [
  { icon: ShieldCheck, title: "Vetted tutors", text: "Degree, experience, references and background check — before anyone teaches your child." },
  { icon: Wallet, title: "Safe payments", text: "Pay with Telebirr or CBE Birr. Tutors are paid after the session happens." },
  { icon: LineChart, title: "Visible progress", text: "Attendance, scores and tutor notes after every session." },
  { icon: Send, title: "Telegram updates", text: "Reminders, receipts and weekly reports straight to Telegram." },
];

function Home() {
  const { t: tr } = useLang();
  const testimonialData = Route.useLoaderData();
  const testimonialItems = testimonialData.configured
    ? testimonialData.items.map((item) => ({ id: item.id, name: item.name, english: item.english, amharic: item.amharic, role: "" }))
    : testimonials.map((item) => ({ id: item.name, name: item.name, english: item.text, amharic: item.textAm ?? "", role: item.role }));
  return (
    <PublicPage>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-12 pb-16 md:grid-cols-2 md:pt-20">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
            <BadgeCheck className="h-3.5 w-3.5 text-primary" /> <T>Every tutor background-checked</T>
          </span>
          <h1 className="mt-5 text-4xl font-semibold leading-tight md:text-6xl">
            <T>Tutoring you can</T> <em className="text-primary"><T>trust</T></em> <T>— and actually see.</T>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted-foreground">
            <T>Vetted tutors for grades 4–12, online or at home. Pay safely, get session reminders on Telegram, and follow your child's progress week by week.</T>
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" asChild><Link to="/tutors"><T>Find a tutor</T></Link></Button>
            <Button size="lg" variant="outline" asChild><Link to="/how-it-works"><T>How it works</T></Link></Button>
          </div>
          <div className="mt-8 flex gap-8 text-sm">
            <div><p className="font-display text-2xl font-semibold">120+</p><p className="text-muted-foreground"><T>Vetted tutors</T></p></div>
            <div><p className="font-display text-2xl font-semibold">4.8★</p><p className="text-muted-foreground"><T>Avg. rating</T></p></div>
            <div><p className="font-display text-2xl font-semibold">6</p><p className="text-muted-foreground"><T>Subjects</T></p></div>
          </div>
        </div>
        <div className="relative">
          <img src={hero} alt={tr("A teacher and student studying together at a shared table")} width={1448} height={1088} className="aspect-[4/3] w-full rounded-3xl object-cover shadow-xl" />
          <div className="absolute -bottom-5 left-4 rounded-2xl border bg-card p-4 shadow-lg">
            <p className="text-xs text-muted-foreground"><T>Weekly report · Ruth, Grade 11</T></p>
            <p className="mt-1 font-medium"><T>Attendance 92% · Avg score 81</T> <span className="text-success">↑ 23</span></p>
          </div>
        </div>
      </section>

      <section className="bg-secondary/50 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-3xl font-semibold"><T>Why parents choose us</T></h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {pillars.map((p) => (
              <div key={p.title} className="rounded-2xl border bg-card p-6">
                <p.icon className="h-6 w-6 text-primary" />
                <h3 className="mt-4 text-lg font-semibold">{tr(p.title)}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{tr(p.text)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex items-end justify-between">
          <h2 className="text-3xl font-semibold"><T>Featured tutors</T></h2>
          <Link to="/tutors" className="text-sm font-medium text-primary"><T>See all →</T></Link>
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {tutors.slice(0, 3).map((t) => (
            <div key={t.id} className="rounded-2xl border bg-card p-6">
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 font-semibold text-primary">{t.name.split(" ").map((x) => x[0]).join("")}</div>
                <div>
                  <p className="font-medium">{t.name}</p>
                  <p className="text-xs text-muted-foreground">{t.disciplines.join(", ")} · {tr("Grades")} {t.gradeBand}</p>
                </div>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">{t.bio}</p>
              <p className="mt-4 flex items-center gap-1 text-sm"><Star className="h-4 w-4 fill-accent text-accent" /> {t.rating} · {t.sessions} {tr("sessions")} · <span className="font-medium">{t.priceEtb} {tr("ETB/hr")}</span></p>
            </div>
          ))}
        </div>
      </section>

      {testimonialItems.length > 0 && <section className="mx-auto max-w-6xl px-4 py-8">
        <h2 className="text-3xl font-semibold">{testimonialData.configured ? <T>What families say</T> : <T>Demo: What families say</T>}</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {testimonialItems.map((item) => (
            <figure key={item.id} className="rounded-2xl bg-primary p-6 text-primary-foreground">
              <blockquote className="font-display text-lg leading-snug">“{tr(item.amharic || item.english)}”</blockquote>
              {item.amharic && item.english && <p className="mt-2 text-sm leading-snug opacity-75">{tr(item.english)}</p>}
              <figcaption className="mt-4 text-sm opacity-80">{item.name}{item.role ? ` · ${item.role}` : ""}</figcaption>
            </figure>
          ))}
        </div>
      </section>}

      <section className="mx-auto mt-16 max-w-6xl px-4">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-accent p-10 text-accent-foreground md:flex-row md:items-center">
          <div>
            <h2 className="text-3xl font-semibold"><T>Are you a great teacher?</T></h2>
            <p className="mt-2 opacity-80"><T>Get students, guaranteed payment, and less admin.</T></p>
          </div>
          <Button size="lg" asChild><Link to="/apply"><CalendarCheck /> <T>Apply to teach</T></Link></Button>
        </div>
      </section>
    </PublicPage>
  );
}
