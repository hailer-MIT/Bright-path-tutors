import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createTelegramLink, revokeTelegramLink } from "@/lib/account.functions";
import { T, useLang } from "@/lib/i18n";

/**
 * Telegram link card. Telegram-provided data (username) and account data (email, verified phone)
 * are shown in separate blocks so it is obvious which source each value came from. A phone number
 * is displayed only when a verified one is stored — never inferred.
 */
export function TelegramLinkCard({
  status,
  accountEmail,
  accountPhone,
}: {
  status: { linked: boolean; username: string; linkedAt: string };
  accountEmail?: string | null;
  /** Verified phone only. This app stores none yet, so the card shows "Not on file". */
  accountPhone?: string | null;
}) {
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
    {status.linked ? <>
      <p className="mt-2 text-sm text-muted-foreground"><T>Connected Telegram account</T>{status.username ? `: @${status.username}` : ""}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"><T>From Telegram</T></p>
          <p className="mt-1 break-all text-sm"><T>Telegram username</T>: {status.username ? `@${status.username}` : t("Username not provided")}</p>
          <p className="mt-1 text-xs text-muted-foreground"><T>Connected on</T>: {new Date(status.linkedAt).toLocaleDateString()}</p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"><T>From your account</T></p>
          <p className="mt-1 break-all text-sm"><T>Account email</T>: {accountEmail || "—"}</p>
          <p className="mt-1 text-sm"><T>Verified phone</T>: {accountPhone ? accountPhone : t("Not on file")}</p>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground"><T>A phone number appears here only when a verified number is stored on your account; it is never guessed or copied from Telegram.</T></p>
      <Button variant="outline" className="mt-4" disabled={busy} onClick={() => { if (window.confirm(t("Disconnect this Telegram account?"))) void run(async () => { await revokeLink(); setUrl(""); }); }}><T>Disconnect Telegram</T></Button>
    </>
      : <><p className="mt-2 text-sm text-muted-foreground"><T>Create a short-lived link, then open it in your Telegram account. Linking proves control of that chat; it does not grant administrator access.</T></p><Button className="mt-4" disabled={busy} onClick={() => void run(async () => { const result = await createLink(); setUrl(result.url); })}><T>Create Telegram link</T></Button>{url && <div className="mt-4 rounded-lg bg-muted/40 p-3"><p className="text-sm"><T>This link expires in 10 minutes and can be used once.</T></p><a className="mt-2 block break-all text-sm text-primary underline" href={url} target="_blank" rel="noreferrer">{url}</a></div>}</>}
  </section>;
}
