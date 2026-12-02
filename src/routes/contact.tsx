import { createFileRoute } from "@tanstack/react-router";
import { Mail, MapPin, Phone, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageIntro, PublicPage } from "@/components/site-chrome";
import { T, useLang } from "@/lib/i18n";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — Raey Tutors" },
      { name: "description", content: "Get in touch with Raey Tutors by phone, email or Telegram." },
      { property: "og:title", content: "Contact — Raey Tutors" },
      { property: "og:description", content: "Get in touch with Raey Tutors." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Contact,
});

function Contact() {
  const { t } = useLang();
  return (
    <PublicPage>
      <PageIntro eyebrow="Contact" title="Talk to us" text="Questions about tutors, pricing or partnerships — we reply within a day." />
      <section className="mx-auto grid max-w-6xl gap-10 px-4 md:grid-cols-2">
        <div className="space-y-4 text-sm">
          <p className="flex gap-3"><MapPin className="h-5 w-5 text-primary" /> <T>Megenagna, Addis Ababa, Ethiopia</T></p>
          <p className="flex gap-3"><Phone className="h-5 w-5 text-primary" /> <a href="tel:+251944133668" className="hover:underline">+251 94 413 3668</a></p>
          <p className="flex gap-3"><Mail className="h-5 w-5 text-primary" /> <a href="mailto:support@raeytutors.com" className="hover:underline">support@raeytutors.com</a></p>
          <p className="flex gap-3"><Send className="h-5 w-5 text-primary" /> <a href="https://t.me/BrightPathTutors_Bot" target="_blank" rel="noreferrer" className="hover:underline">@BrightPathTutors_Bot</a></p>
        </div>
        <form className="space-y-3 rounded-2xl border bg-card p-6" onSubmit={(e) => { e.preventDefault(); toast.success(t("Demo: message sent")); (e.target as HTMLFormElement).reset(); }}>
          <Input placeholder={t("Your name")} required />
          <Input placeholder={t("Phone or email")} required />
          <Textarea placeholder={t("How can we help?")} rows={5} required />
          <Button type="submit" className="w-full"><T>Send message</T></Button>
        </form>
      </section>
    </PublicPage>
  );
}
