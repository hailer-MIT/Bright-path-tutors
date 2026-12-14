import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { T, useLang } from "@/lib/i18n";
import { getSupportTicket, listSupportTickets, replyToSupportTicket, setSupportTicketStatus } from "@/lib/support.functions";
import { formatClassTime } from "@/lib/time";

type TicketRow = Awaited<ReturnType<typeof listSupportTickets>>[number];
type TicketThread = Awaited<ReturnType<typeof getSupportTicket>>;

const STATUS_STYLE: Record<string, string> = {
  new: "bg-primary/15 text-primary",
  open: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  waiting: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
  closed: "bg-muted text-muted-foreground",
};

export function SupportInbox() {
  const { t } = useLang();
  const list = useServerFn(listSupportTickets);
  const open = useServerFn(getSupportTicket);
  const reply = useServerFn(replyToSupportTicket);
  const changeStatus = useServerFn(setSupportTicketStatus);

  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [thread, setThread] = useState<TicketThread | null>(null);
  const [body, setBody] = useState("");
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const rows = await list();
      setTickets(rows);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The support inbox could not be loaded.");
    }
  }, [list]);

  const load = useCallback(async (id: string) => {
    try {
      setThread(await open({ data: { id } }));
      setSelectedId(id);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "This ticket could not be opened.");
    }
  }, [open]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function send() {
    if (!selectedId || !body.trim()) return;
    setBusy(true);
    try {
      await reply({ data: { id: selectedId, body: body.trim(), internal } });
      setBody("");
      toast.success(internal ? t("Internal note saved") : t("Reply saved and queued for email delivery"));
      await Promise.all([load(selectedId), refresh()]);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("Unable to save."));
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(status: "open" | "waiting" | "closed") {
    if (!selectedId) return;
    setBusy(true);
    try {
      await changeStatus({ data: { id: selectedId, status } });
      await Promise.all([load(selectedId), refresh()]);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("Unable to save."));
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
          <h2 className="text-2xl font-semibold"><T>Support inbox</T></h2>
          <p className="mt-1 text-sm text-muted-foreground"><T>Messages from the website contact form. Replies are emailed to the visitor with their reference number.</T></p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void refresh()}><T>Refresh</T></Button>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[340px_1fr]">
        <div className="max-h-[70vh] divide-y overflow-y-auto rounded-2xl border">
          {tickets.length === 0 && <p className="p-4 text-sm text-muted-foreground"><T>No messages yet.</T></p>}
          {tickets.map((ticket) => (
            <button key={ticket.id} type="button" onClick={() => void load(ticket.id)}
              className={`block w-full p-3 text-left transition-colors hover:bg-muted/60 ${selectedId === ticket.id ? "bg-muted" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium">{ticket.subject}</span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[ticket.status] ?? ""}`}>{t(ticket.status)}</span>
              </div>
              <p className="mt-1 truncate text-xs text-muted-foreground">{ticket.name} · {ticket.email}</p>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{ticket.lastBody}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">{ticket.reference} · {formatClassTime(ticket.createdAt)}</p>
            </button>
          ))}
        </div>

        <div className="rounded-2xl border p-4">
          {!thread ? (
            <p className="text-sm text-muted-foreground"><T>Choose a message to read it.</T></p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold">{thread.ticket.subject}</h3>
                  <p className="text-sm text-muted-foreground">{thread.ticket.name} · {thread.ticket.email}{thread.ticket.phone ? ` · ${thread.ticket.phone}` : ""}</p>
                  <p className="text-xs text-muted-foreground">{thread.ticket.reference} · {t(thread.ticket.source)} · {formatClassTime(thread.ticket.createdAt)}</p>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void setStatus("open")}><T>Open</T></Button>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void setStatus("waiting")}><T>Waiting</T></Button>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void setStatus("closed")}><T>Close</T></Button>
                </div>
              </div>

              <div className="max-h-[40vh] space-y-3 overflow-y-auto">
                {thread.messages.map((message) => (
                  <article key={message.id} className={`rounded-xl p-3 text-sm ${message.internal ? "border border-dashed bg-muted/30" : message.direction === "in" ? "bg-muted/60" : "border border-primary/30 bg-primary/5"}`}>
                    <p className="mb-1 text-[11px] uppercase tracking-wide text-muted-foreground">
                      {message.internal ? t("Internal note") : message.direction === "in" ? t("Visitor") : t("Team")} · {formatClassTime(message.createdAt)}
                    </p>
                    <p className="whitespace-pre-wrap break-words">{message.body}</p>
                  </article>
                ))}
              </div>

              <div className="space-y-2 border-t pt-4">
                <Label htmlFor="support-reply"><T>Reply</T></Label>
                <Textarea id="support-reply" rows={4} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} />
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
                  <T>Internal note (never emailed to the visitor)</T>
                </label>
                <Button disabled={busy || !body.trim()} onClick={() => void send()}>
                  {internal ? t("Save note") : t("Send reply")}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
