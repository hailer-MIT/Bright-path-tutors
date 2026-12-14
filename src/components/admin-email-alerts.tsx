import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { T, useLang } from "@/lib/i18n";
import { addAdminNotificationEmail, getEmailDeliveryIssueCount, listAdminNotificationEmails, removeAdminNotificationEmail } from "@/lib/notify.server";

export function AdminEmailAlerts() {
  const { t } = useLang();
  const list = useServerFn(listAdminNotificationEmails);
  const getIssues = useServerFn(getEmailDeliveryIssueCount);
  const add = useServerFn(addAdminNotificationEmail);
  const remove = useServerFn(removeAdminNotificationEmail);

  const [emails, setEmails] = useState<Array<{ email: string; isLocked: boolean }>>([]);
  const [newEmail, setNewEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deliveryIssues, setDeliveryIssues] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [emailResult, issueResult] = await Promise.allSettled([list(), getIssues()]);
      if (emailResult.status === "rejected") throw emailResult.reason;
      setEmails(emailResult.value);
      setDeliveryIssues(issueResult.status === "fulfilled" ? issueResult.value : null);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Email addresses could not be loaded.");
    }
  }, [list]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function addEmail() {
    const value = newEmail.trim();
    if (!value) return;
    setBusy(true);
    try {
      const result = (await add({ data: { email: value } })) as { ok: true } | { error: string };
      if ("error" in result) {
        toast.error(t(result.error));
      } else {
        setNewEmail("");
        toast.success(t("Email added."));
        await refresh();
      }
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("Could not add email."));
    } finally {
      setBusy(false);
    }
  }

  async function removeEmail(email: string) {
    setBusy(true);
    try {
      const result = (await remove({ data: { email } })) as { ok: true } | { error: string };
      if ("error" in result) {
        toast.error(t(result.error));
      } else {
        toast.success(t("Email removed."));
        await refresh();
      }
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("Could not remove email."));
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return <section className="mt-10 rounded-2xl border border-destructive/40 bg-destructive/5 p-5 text-sm text-destructive">{error}</section>;
  }

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold"><T>Admin email alerts</T></h2>
          <p className="mt-1 text-sm text-muted-foreground">
            <T>Addresses that receive every new support message and booking request. The default address is locked and cannot be changed.</T>
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void refresh()}><T>Refresh</T></Button>
      </div>

      <div className="mt-6 rounded-2xl border bg-card p-5">
        <p className="mb-4 text-sm" role="status">
          {deliveryIssues === null ? <T>Email delivery status is unavailable.</T> : deliveryIssues > 0 ? <><T>Email deliveries needing attention</T>: <strong>{deliveryIssues}</strong></> : <T>No failed email deliveries.</T>}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Input
            id="admin-email-input"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder={t("name@example.com")}
            className="max-w-md"
          />
          <Button disabled={busy || !newEmail.trim()} onClick={() => void addEmail()}>
            {busy ? t("Adding…") : t("Add")}
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{t("Add another admin address to receive alerts.")}</p>
      </div>

      <div className="mt-6">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr>
              <th className="pb-3 text-xs font-semibold text-muted-foreground">{t("Email address")}</th>
              <th className="pb-3 text-xs font-semibold text-muted-foreground">{t("Type")}</th>
              <th className="pb-3 text-xs font-semibold text-muted-foreground text-right">{t("Action")}</th>
            </tr>
          </thead>
          <tbody>
            {emails.map((item) => (
              <tr key={item.email} className="border-b">
                <td className="py-4 text-sm">{item.email}</td>
                <td className="py-4 text-xs">
                  {item.isLocked
                    ? <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] text-primary">{t("Default (locked)")}</span>
                    : <span className="rounded-full bg-secondary/50 px-2 py-0.5 text-[10px] text-muted-foreground">{t("Editable")}</span>}
                </td>
                <td className="py-4 text-right">
                  {!item.isLocked && (
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => void removeEmail(item.email)}>
                      {t("Remove")}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
            {emails.length === 0 && (
              <tr>
                <td colSpan={3} className="py-8 text-center text-sm text-muted-foreground">{t("No email addresses configured.")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs text-muted-foreground">
        {t("Changes take effect immediately. Alerts are queued through the notification outbox and delivered by email or Telegram.")}
      </p>
    </section>
  );
}
