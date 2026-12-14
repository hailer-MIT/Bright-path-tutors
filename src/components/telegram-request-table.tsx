import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { T, useLang } from "@/lib/i18n";
import { formatClassTime } from "@/lib/time";

export type TelegramRequestReply = {
  id: string;
  body: string;
  createdAt: string;
  sent: boolean;
  delivery: "sent" | "pending" | "failed";
  adminName: string | null;
};

export type TelegramRequest = {
  id: string;
  kind: string;
  body: string;
  status: string;
  name: string;
  date: string;
  chatId: number | null;
  messageId: number | null;
  resolvedAt: string | null;
  resolvedByName: string | null;
  replies: TelegramRequestReply[];
};

type Props = {
  requests: TelegramRequest[];
  busy: boolean;
  /** Returns true only when the server confirmed the send; the draft is kept otherwise. */
  onReply: (id: string, body: string) => Promise<boolean>;
  onResolve: (id: string) => Promise<boolean>;
};

function when(value: string): string {
  return formatClassTime(value) || value;
}

function RequestDetails({
  request,
  busy,
  draft,
  onDraft,
  onSend,
  onResolve,
  sending,
}: {
  request: TelegramRequest;
  busy: boolean;
  draft: string;
  onDraft: (value: string) => void;
  onSend: () => void;
  onResolve: () => void;
  sending: boolean;
}) {
  const { t } = useLang();
  const resolved = request.status === "resolved";
  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-sm font-semibold"><T>Original request</T></h4>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">{request.body || "—"}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          <T>Received</T>: {when(request.date)}
          {request.resolvedAt ? <> · <T>Resolved</T>: {when(request.resolvedAt)}{request.resolvedByName ? ` · ${request.resolvedByName}` : ""}</> : null}
        </p>
      </div>

      <div>
        <h4 className="text-sm font-semibold"><T>Reply history</T></h4>
        {request.replies.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground"><T>No replies yet.</T></p>
        ) : (
          <ol className="mt-2 space-y-2">
            {request.replies.map((reply) => (
              <li key={reply.id} className="rounded-lg border bg-muted/30 p-3">
                <p className="whitespace-pre-wrap break-words text-sm">{reply.body}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {when(reply.createdAt)}
                  {reply.adminName ? ` · ${reply.adminName}` : ""}
                  {reply.delivery === "sent" ? ` · ${t("Delivered")}` : reply.delivery === "pending" ? ` · ${t("Delivery status unknown; check Telegram before retrying")}` : ` · ${t("Not delivered")}`}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>

      {resolved ? (
        <p className="rounded-lg bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          <T>This request is resolved. Replies are disabled but the conversation above is kept.</T>
        </p>
      ) : request.chatId ? (
        <div className="space-y-2">
          <Label htmlFor={`telegram-reply-${request.id}`}><T>Reply to this request</T></Label>
          <Textarea
            id={`telegram-reply-${request.id}`}
            rows={3}
            maxLength={4000}
            value={draft}
            onChange={(event) => onDraft(event.target.value)}
            placeholder={t("Type your reply…")}
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={busy || sending || draft.trim().length === 0} onClick={onSend}>
              {sending ? t("Sending…") : t("Send reply")}
            </Button>
            <Button size="sm" variant="outline" disabled={busy || sending} onClick={onResolve}><T>Mark handled</T></Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          <T>This request has no linked Telegram chat, so a reply cannot be delivered.</T>
        </p>
      )}
    </div>
  );
}

/**
 * Admin-only Telegram request queue: searchable, filterable, responsive table with an action
 * column. Reply history is appended by the server and stays visible after resolution.
 */
export function TelegramRequestTable({ requests, busy, onReply, onResolve }: Props) {
  const { t } = useLang();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "open" | "resolved">("all");
  const [kind, setKind] = useState("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sending, setSending] = useState<string | null>(null);

  const kinds = useMemo(() => Array.from(new Set(requests.map((r) => r.kind))).sort(), [requests]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return requests.filter((request) => {
      if (status === "open" && request.status === "resolved") return false;
      if (status === "resolved" && request.status !== "resolved") return false;
      if (kind !== "all" && request.kind !== kind) return false;
      if (!needle) return true;
      return [request.name, request.body, request.kind, request.status]
        .some((value) => value.toLowerCase().includes(needle));
    });
  }, [requests, query, status, kind]);

  async function send(request: TelegramRequest) {
    const body = (drafts[request.id] ?? "").trim();
    if (!body) return;
    setSending(request.id);
    try {
      // The draft is cleared only after the server confirms the send.
      if (await onReply(request.id, body)) setDrafts((current) => ({ ...current, [request.id]: "" }));
    } finally {
      setSending(null);
    }
  }

  const draftFor = (id: string) => drafts[id] ?? "";
  const setDraft = (id: string, value: string) => setDrafts((current) => ({ ...current, [id]: value }));

  return (
    <div className="mt-6 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="telegram-request-search"><T>Search requests</T></Label>
          <Input id="telegram-request-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("Name, message, type or status")} maxLength={120} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="telegram-request-status"><T>Status</T></Label>
          <select id="telegram-request-status" value={status} onChange={(event) => setStatus(event.target.value as typeof status)} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
            <option value="all">{t("All statuses")}</option>
            <option value="open">{t("Open")}</option>
            <option value="resolved">{t("Resolved")}</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="telegram-request-kind"><T>Type</T></Label>
          <select id="telegram-request-kind" value={kind} onChange={(event) => setKind(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
            <option value="all">{t("All types")}</option>
            {kinds.map((value) => <option key={value} value={value}>{t(value)}</option>)}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground"><T>No requests match these filters.</T></p>
      ) : (
        <>
          {/* Desktop: semantic table with an action column. */}
          <div className="hidden overflow-x-auto rounded-xl border md:block">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">{t("Telegram requests")}</caption>
              <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3"><T>Received</T></th>
                  <th scope="col" className="px-4 py-3"><T>Person</T></th>
                  <th scope="col" className="px-4 py-3"><T>Type</T></th>
                  <th scope="col" className="px-4 py-3"><T>Status</T></th>
                  <th scope="col" className="px-4 py-3"><T>Replies</T></th>
                  <th scope="col" className="px-4 py-3 text-right"><T>Action</T></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((request) => {
                  const open = expanded === request.id;
                  return (
                    <tr key={request.id} className="border-t align-top">
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{when(request.date)}</td>
                      <td className="px-4 py-3">{request.name}</td>
                      <td className="px-4 py-3">{t(request.kind)}</td>
                      <td className="px-4 py-3">{t(request.status === "resolved" ? "Resolved" : "Open")}</td>
                      <td className="px-4 py-3">{request.replies.length}</td>
                      <td className="px-4 py-3 text-right">
                        <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setExpanded(open ? null : request.id)}>
                          {open ? t("Hide details") : t("Details")}
                          {open ? <ChevronUp className="ml-1 h-4 w-4" /> : <ChevronDown className="ml-1 h-4 w-4" />}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
                {filtered.map((request) => (expanded === request.id ? (
                  <tr key={`${request.id}-details`} className="border-t bg-muted/10">
                    <td colSpan={6} className="px-4 py-4">
                      <RequestDetails
                        request={request}
                        busy={busy}
                        draft={draftFor(request.id)}
                        onDraft={(value) => setDraft(request.id, value)}
                        onSend={() => void send(request)}
                        onResolve={() => void onResolve(request.id)}
                        sending={sending === request.id}
                      />
                    </td>
                  </tr>
                ) : null))}
              </tbody>
            </table>
          </div>

          {/* Mobile: stacked cards so the actions stay reachable without horizontal scrolling. */}
          <div className="space-y-3 md:hidden">
            {filtered.map((request) => {
              const open = expanded === request.id;
              return (
                <article key={request.id} className="rounded-xl border bg-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold">{request.name}</h3>
                      <p className="text-xs text-muted-foreground">{t(request.kind)} · {when(request.date)}</p>
                    </div>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">{t(request.status === "resolved" ? "Resolved" : "Open")}</span>
                  </div>
                  <Button size="sm" variant="outline" className="mt-3 w-full" aria-expanded={open} onClick={() => setExpanded(open ? null : request.id)}>
                    {open ? t("Hide details") : t("Details")}
                    {open ? <ChevronUp className="ml-1 h-4 w-4" /> : <ChevronDown className="ml-1 h-4 w-4" />}
                  </Button>
                  {open && (
                    <div className="mt-3 border-t pt-3">
                      <RequestDetails
                        request={request}
                        busy={busy}
                        draft={draftFor(request.id)}
                        onDraft={(value) => setDraft(request.id, value)}
                        onSend={() => void send(request)}
                        onResolve={() => void onResolve(request.id)}
                        sending={sending === request.id}
                      />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
