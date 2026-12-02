import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageIntro, PublicPage } from "@/components/site-chrome";
import { useLang } from "@/lib/i18n";
import { listPlans } from "@/lib/plans.functions";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing — Raey Tutors" },
      { name: "description", content: "Simple per-session and monthly package pricing in ETB." },
      { property: "og:title", content: "Pricing — Raey Tutors" },
      { property: "og:description", content: "Simple per-session and monthly package pricing in ETB." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: () => listPlans(),
  errorComponent: () => <PublicPage><p className="mx-auto max-w-6xl px-4 py-16">Plans could not load. Please refresh.</p></PublicPage>,
  notFoundComponent: () => <PublicPage><p className="mx-auto max-w-6xl px-4 py-16">Not found.</p></PublicPage>,
  component: Pricing,
});

function Pricing() {
  const { t } = useLang();
  const plans = Route.useLoaderData();
  return (
    <PublicPage>
      <PageIntro eyebrow="Pricing" title="Choose a monthly plan" text="Three plans with more support at each level. Families accept the plan agreement when subscribing." />
      <section className="mx-auto grid max-w-6xl gap-5 px-4 md:grid-cols-3">
        {plans.map((p) => (
          <div key={p.id} className={`flex flex-col rounded-2xl border p-8 ${p.featured ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
            <h3 className="text-xl font-semibold">{t(p.name)}</h3>
            <p className="mt-1 text-sm opacity-80">{t(p.summary)}</p>
            <p className="mt-4 font-display text-4xl font-semibold">{p.price_etb.toLocaleString()} <span className="text-base font-normal">ETB</span></p>
            <p className="text-sm opacity-75">/ {t(p.period)}</p>
            <p className="mt-6 text-xs font-semibold uppercase tracking-wider opacity-75">{t("What you get")}</p>
            <ul className="mt-2 space-y-2 text-sm">
              {p.features.map((f) => <li key={f} className="flex gap-2"><Check className="h-4 w-4 shrink-0" />{t(f)}</li>)}
            </ul>
            <p className="mt-5 text-xs font-semibold uppercase tracking-wider opacity-75">{t("Permissions")}</p>
            <ul className="mt-2 flex-1 space-y-2 text-sm">
              {p.permissions.map((f) => <li key={f} className="flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0" />{t(f)}</li>)}
            </ul>
            <Button className="mt-8" variant={p.featured ? "secondary" : "default"} asChild><Link to="/tutors">{t("Find a tutor")}</Link></Button>
          </div>
        ))}
      </section>
    </PublicPage>
  );
}
