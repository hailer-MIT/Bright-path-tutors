import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Mail, MapPin, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageIntro, PublicPage } from "@/components/site-chrome";
import { T, useLang } from "@/lib/i18n";
import { submitSupportMessage } from "@/lib/support.functions";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — Raey Tutors" },
      { name: "description", content: "Get in touch with Raey Tutors by email or Telegram. We reply within one working day." },
      { property: "og:title", content: "Contact — Raey Tutors" },
      { property: "og:description", content: "Get in touch with Raey Tutors." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Contact,
});

function Contact() {
  const { t, lang } = useLang();
  const submit = useServerFn(submitSupportMessage);
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const f = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const result = await submit({
        data: {
          name: String(f.get("name") ?? ""),
          email: String(f.get("email") ?? ""),
          phone: String(f.get("phone") ?? ""),
          subject: String(f.get("subject") ?? ""),
          message: String(f.get("message") ?? ""),
          company: String(f.get("company") ?? ""),
          locale: lang === "am" ? "am" : "en",
          source: "contact",
        },
      });
      setReference(result.reference);
      form.reset();
    } catch (cause) {
      const message = cause instanceof Error ? t(cause.message) : t("Your message could not be sent. Please try again.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PublicPage>
      <PageIntro eyebrow="Contact" title="Talk to us" text="Questions about tutors, pricing or partnerships — we reply within one working day." />
      <section className="mx-auto grid max-w-6xl gap-10 px-4 md:grid-cols-2">
        <div className="space-y-4 text-sm">
          <p className="flex gap-3"><Mail className="h-5 w-5 shrink-0 text-primary" /> <a href="mailto:support@raeytutors.com" className="break-all hover:underline">support@raeytutors.com</a></p>
          <p className="flex gap-3"><Send className="h-5 w-5 shrink-0 text-primary" /> <a href="https://t.me/BrightPathTutors_bot" target="_blank" rel="noreferrer" className="hover:underline">@BrightPathTutors_bot</a></p>
          <p className="flex gap-3"><MapPin className="h-5 w-5 shrink-0 text-primary" /> <T>Megenagna, Addis Ababa, Ethiopia</T></p>
          <p className="rounded-xl border bg-muted/40 p-4 text-muted-foreground">
            <T>Every message gets a reference number, so you can follow it up by email or Telegram without repeating yourself.</T>
          </p>
        </div>

        {reference ? (
          <div role="status" className="space-y-4 rounded-2xl border bg-card p-6">
            <CheckCircle2 className="h-8 w-8 text-primary" />
            <h2 className="text-xl font-semibold"><T>Message received</T></h2>
            <p className="text-sm text-muted-foreground"><T>We saved your message and notified the team. Keep this reference for follow-ups:</T></p>
            <p className="rounded-lg bg-muted px-3 py-2 font-mono text-lg tracking-wide">{reference}</p>
            <p className="text-sm text-muted-foreground"><T>If it is urgent, message us on Telegram and mention the reference.</T></p>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline"><a href="https://t.me/BrightPathTutors_bot" target="_blank" rel="noreferrer"><T>Open Telegram</T></a></Button>
              <Button variant="ghost" onClick={() => setReference(null)}><T>Send another message</T></Button>
            </div>
          </div>
        ) : (
          <form className="space-y-4 rounded-2xl border bg-card p-6" onSubmit={send}>
            <div className="space-y-2">
              <Label htmlFor="contact-name"><T>Your name</T></Label>
              <Input id="contact-name" name="name" required minLength={1} maxLength={120} autoComplete="name" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact-email"><T>Email</T></Label>
              <Input id="contact-email" name="email" type="email" required maxLength={254} autoComplete="email" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact-phone"><T>Phone (optional)</T></Label>
              <Input id="contact-phone" name="phone" type="tel" maxLength={40} autoComplete="tel" placeholder="+251…" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact-subject"><T>Subject</T></Label>
              <Input id="contact-subject" name="subject" required minLength={1} maxLength={200} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact-message"><T>How can we help?</T></Label>
              <Textarea id="contact-message" name="message" required minLength={1} maxLength={4000} rows={6} />
            </div>
            {/* Hidden from people, tempting for bots. */}
            <div aria-hidden="true" className="hidden">
              <label htmlFor="contact-company">Company</label>
              <input id="contact-company" name="company" tabIndex={-1} autoComplete="off" />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? t("Sending…") : t("Send message")}
            </Button>
            <p className="text-xs text-muted-foreground"><T>By sending this you agree that we may reply by email or Telegram.</T></p>
          </form>
        )}
      </section>
    </PublicPage>
  );
}
