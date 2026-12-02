import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createTelegramLink, revokeTelegramLink } from "@/lib/account.functions";
import { T, useLang } from "@/lib/i18n";

export function TelegramLinkCard({ status }: { status: { linked: boolean; username: string; linkedAt: string } }) {
  const { t } = useLang(); const router = useRouter();
  const createLink = useServerFn(createTelegramLink); const revokeLink = useServerFn(revokeTelegramLink);
  const [url, setUrl] = useState(""); const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    try { await action(); await router.invalidate(); toast.success(t("Saved")); }
    catch (error) { toast.error(error instanceof Error ? t(error.message) : t("Unable to save.")); }
    finally { setBusy(false); }
  }
  return <section className="mt-8 rounded-xl border p-5"><h2 className="text-xl font-semibold"><T>Telegram account link</T></h2>
    {status.linked ? <><p className="mt-2 text-sm text-muted-foreground"><T>Connected Telegram account</T>{status.username ? `: @${status.username}` : ""} · {new Date(status.linkedAt).toLocaleDateString()}</p><Button variant="outline" className="mt-4" disabled={busy} onClick={() => { if (window.confirm(t("Disconnect this Telegram account?"))) void run(async () => { await revokeLink(); setUrl(""); }); }}><T>Disconnect Telegram</T></Button></>
      : <><p className="mt-2 text-sm text-muted-foreground"><T>Create a short-lived link, then open it in your Telegram account. Linking proves control of that chat; it does not grant administrator access.</T></p><Button className="mt-4" disabled={busy} onClick={() => void run(async () => { const result = await createLink(); setUrl(result.url); })}><T>Create Telegram link</T></Button>{url && <div className="mt-4 rounded-lg bg-muted/40 p-3"><p className="text-sm"><T>This link expires in 10 minutes and can be used once.</T></p><a className="mt-2 block break-all text-sm text-primary underline" href={url} target="_blank" rel="noreferrer">{url}</a></div>}</>}
  </section>;
}
