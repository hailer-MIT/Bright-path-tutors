import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge, Eye, Filter, Search, Clock, User, Mail, Activity, CheckCircle2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { T, useLang } from "@/lib/i18n";
import { listAuditLogs, getAuditLogDetail, getAuditLogFilters } from "@/lib/audit-log.functions";

type AuditLogRow = Awaited<ReturnType<typeof listAuditLogs>>["rows"][number];

const ACTION_ICONS: Record<string, typeof Activity> = {
  created: User,
  updated: User,
  approved: CheckCircle2,
  rejected: X,
  submitted: Mail,
  converted: Activity,
  status_changed: Activity,
  published: CheckCircle2,
  archived: X,
  suspended: X,
  reactivated: CheckCircle2,
  sent: Mail,
  deleted: X,
};

const ACTION_STYLE: Record<string, string> = {
  created: "bg-primary/10 text-primary",
  updated: "bg-secondary/10 text-secondary-foreground",
  approved: "bg-emerald-500/10 text-emerald-700",
  rejected: "bg-destructive/10 text-destructive",
  submitted: "bg-amber-500/10 text-amber-700",
  converted: "bg-sky-500/10 text-sky-700",
  status_changed: "bg-sky-500/10 text-sky-700",
  published: "bg-emerald-500/10 text-emerald-700",
  archived: "bg-muted/10 text-muted-foreground",
  suspended: "bg-muted/10 text-muted-foreground",
  reactivated: "bg-emerald-500/10 text-emerald-700",
  sent: "bg-primary/10 text-primary",
  deleted: "bg-destructive/10 text-destructive",
};

function iconForAction(action: string) {
  const Icon = ACTION_ICONS[action] ?? Activity;
  return <Icon className="h-4 w-4" />;
}

export function AuditLogTable() {
  const { t, lang } = useLang();
  const list = useServerFn(listAuditLogs);
  const getDetail = useServerFn(getAuditLogDetail);
  const getFilters = useServerFn(getAuditLogFilters);

  const [rows, setRows] = useState<AuditLogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState({
    actorId: "" as string | null,
    objectType: "" as string | null,
    action: "" as string | null,
    from: "" as string,
    to: "" as string,
    search: "" as string,
    limit: 50,
    offset: 0,
  });
  const [filterOptions, setFilterOptions] = useState<{
    objectTypes: string[];
    actions: string[];
    actors: { id: string; name: string; email: string; role: string | null }[];
  }>({ objectTypes: [], actions: [], actors: [] });
  const [busy, setBusy] = useState(false);
  const [detailBusy, setDetailBusy] = useState(false);
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof getAuditLogDetail>>> | null>(null);
  const [error, setError] = useState("");
  const [openFilters, setOpenFilters] = useState(false);
  const detailModalRef = useRef<HTMLDivElement>(null);

  const loadFilters = useCallback(async () => {
    try {
      setFilterOptions(await getFilters());
    } catch (cause) {
      console.error("Could not load filter options.", cause);
    }
  }, [getFilters]);

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const result = await (list as any)({
        data: {
          ...filters,
          from: filters.from || undefined,
          to: filters.to || undefined,
        },
      });
      setRows(result.rows);
      setTotal(result.total);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("Audit log could not be loaded."));
    } finally {
      setBusy(false);
    }
  }, [list, filters]);

  useEffect(() => {
    void loadFilters();
    void load();
  }, [loadFilters, load]);

  const pageCount = Math.ceil(total / filters.limit);

  async function openDetail(id: string) {
    setDetailBusy(true);
    try {
      setDetail(await (getDetail as any)({ data: { id } }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("Could not load details."));
    } finally {
      setDetailBusy(false);
    }
  }

  function closeDetail() {
    setDetail(null);
    if (detailModalRef.current) {
      detailModalRef.current.removeAttribute("aria-modal");
      detailModalRef.current.setAttribute("aria-hidden", "true");
    }
  }

  const metadataEntries = useMemo(() => {
    if (!detail || !detail.metadata || Object.keys(detail.metadata).length === 0) return [];
    return Object.entries(detail.metadata).filter(([, v]) => v !== null && v !== undefined && v !== "");
  }, [detail]);

  return (
    <section className="mt-10">
      {/* Error banner */}
      {error && (
        <section className="rounded-2xl border border-destructive/40 bg-destructive/5 p-5 text-sm text-destructive mb-6">
          {error}
        </section>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h2 className="text-2xl font-semibold">{t("System audit log")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Chronological trail of every action across the platform. Admins only.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setOpenFilters((o) => !o)}
            className={`flex items-center gap-2 ${openFilters ? "bg-primary text-primary-foreground" : ""}`}
          >
            <Filter className="h-4 w-4" /> <span>{t("Filters")}</span>
          </Button>
          <Button size="sm" asChild>
            <a href="#" className="text-primary underline-offset-4 hover:underline">
              <Clock className="mr-2 h-4 w-4" /> {t("Export CSV")}
            </a>
          </Button>
        </div>
      </div>

      {/* Filters panel */}
      {openFilters && (
        <section className="rounded-2xl border bg-card p-5 mb-6 space-y-4">
          <h3 className="font-semibold mb-2">{t("Filter")}</h3>
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="audit-actor">{t("Actor")}</Label>
              <Select
                value={filters.actorId ?? ""}
                onValueChange={(value) => setFilters((f) => ({ ...f, actorId: value || null }))}
              >
                <SelectTrigger id="audit-actor" className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                  <SelectValue placeholder={t("All actors")} />
                </SelectTrigger>
                <SelectContent>
                  {filterOptions.actors.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name} — {a.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="audit-object">{t("Object type")}</Label>
              <Select
                value={filters.objectType ?? ""}
                onValueChange={(value) => setFilters((f) => ({ ...f, objectType: value || null }))}
              >
                <SelectTrigger id="audit-object" className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                  <SelectValue placeholder={t("All types")} />
                </SelectTrigger>
                <SelectContent>
                  {filterOptions.objectTypes.map((ot) => (
                    <SelectItem key={ot} value={ot}>{ot}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="audit-action">{t("Action")}</Label>
              <Select
                value={filters.action ?? ""}
                onValueChange={(value) => setFilters((f) => ({ ...f, action: value || null }))}
              >
                <SelectTrigger id="audit-action" className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                  <SelectValue placeholder={t("All actions")} />
                </SelectTrigger>
                <SelectContent>
                  {filterOptions.actions.map((ac) => (
                    <SelectItem key={ac} value={ac}>{ac}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="audit-search">{t("Search")}</Label>
              <Input
                id="audit-search"
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                placeholder={t("Name, email, reference, action…")}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="audit-from">{t("From date")}</Label>
              <Input
                id="audit-from"
                type="datetime-local"
                value={filters.from}
                onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="audit-to">{t("To date")}</Label>
              <Input
                id="audit-to"
                type="datetime-local"
                value={filters.to}
                onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setOpenFilters(false)}>
              {t("Close")}
            </Button>
            <Button size="sm" onClick={() => { setFilters((f) => ({ ...f, offset: 0 })); void load(); }}>
              {t("Apply")}
            </Button>
          </div>
        </section>
      )}

      {/* Stats */}
      <div className="flex gap-6 mb-4 text-sm">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-secondary-foreground" />
          <span>{total}</span> <span className="text-muted-foreground">{t("total entries")}</span>
        </div>
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-secondary-foreground" />
          <span>{pageCount}</span> <span className="text-muted-foreground">{t("pages")}</span>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="bg-muted/50 border-b">
              <th className="px-4 py-3 font-semibold text-muted-foreground w-20">{t("Actor")}</th>
              <th className="px-4 py-3 font-semibold text-muted-foreground w-24">{t("Role")}</th>
              <th className="px-4 py-3 font-semibold text-muted-foreground w-32">{t("Email")}</th>
              <th className="px-4 py-3 font-semibold text-muted-foreground">{t("Object")}</th>
              <th className="px-4 py-3 font-semibold text-muted-foreground text-right w-20">{t("Date")}</th>
              <th className="px-4 py-3 font-semibold text-muted-foreground text-right w-20">{t("Action")}</th>
              <th className="px-4 py-3 font-semibold text-muted-foreground text-right w-12">{t("Details")}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted-foreground">
                  {t("No audit log entries found.")}
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.id} className="hover:bg-muted/30 transition-colors group">
                <td className="px-4 py-3 text-sm font-medium">{row.actorName}</td>
                <td className="px-4 py-3 text-sm text-muted-foreground">
                  {row.actorRole ? t(row.actorRole) : t("Unknown")}
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground break-all">{row.actorEmail}</td>
                <td className="px-4 py-3 text-sm">
                  <div className="font-medium">{row.objectType}</div>
                  {row.objectReference && (
                    <div className="text-xs font-mono text-primary">{row.objectReference}</div>
                  )}
                  {row.objectId && !row.objectReference && (
                    <div className="text-xs font-mono text-muted-foreground">{row.objectId.slice(0, 8)}…</div>
                  )}
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground text-right">
                  {new Date(row.createdAt).toLocaleString(lang === "am" ? "am-ET" : "en-ET", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </td>
                <td className="px-4 py-3 text-right">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    ACTION_STYLE[row.action] ?? "bg-secondary/10 text-secondary-foreground"
                  }`}>
                    {iconForAction(row.action)} {t(row.action)}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void openDetail(row.id)}
                    aria-label={t("View details")}
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pageCount > 1 && (
        <div className="mt-4 flex items-center justify-between gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={filters.offset === 0}
            onClick={() => setFilters((f) => ({ ...f, offset: Math.max(0, f.offset - f.limit) }))}
          >
            {t("Previous")}
          </Button>
          <span className="text-sm text-muted-foreground">
            {t("Page")} {Math.min(pageCount, Math.floor(filters.offset / filters.limit) + 1)} {t("of")} {pageCount}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={filters.offset + filters.limit >= total}
            onClick={() => setFilters((f) => ({ ...f, offset: f.offset + f.limit }))}
          >
            {t("Next")}
          </Button>
        </div>
      )}

      {/* Detail modal */}
      {detail && (
        <div
          ref={detailModalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center"
          onClick={(e) => { if (e.target === e.currentTarget) closeDetail(); }}
        >
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => closeDetail()} />
          <div className="relative bg-card w-full max-w-2xl p-6 rounded-2xl border shadow-2xl mx-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 id="audit-detail-title" className="text-lg font-semibold">{t("Action details")}</h3>
                <p className="text-sm text-muted-foreground">
                  {new Date(detail.createdAt).toLocaleString(lang === "am" ? "am-ET" : "en-ET", {
                    dateStyle: "full",
                    timeStyle: "short",
                  })}
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={closeDetail}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">{t("Actor")}</p>
                  <p className="text-sm">{detail.actorName}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">{t("Role")}</p>
                  <p className="text-sm">{detail.actorRole ? t(detail.actorRole) : t("Unknown")}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">{t("Email")}</p>
                  <p className="text-sm break-all">{detail.actorEmail}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">{t("Object type")}</p>
                  <p className="text-sm">{detail.objectType}</p>
                </div>
                {detail.objectReference && (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase">{t("Object reference")}</p>
                    <p className="text-sm font-mono text-primary">{detail.objectReference}</p>
                  </div>
                )}
                {detail.objectId && !detail.objectReference && (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase">{t("Object ID")}</p>
                    <p className="text-sm font-mono text-muted-foreground">{detail.objectId}</p>
                  </div>
                )}
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">{t("Action")}</p>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    ACTION_STYLE[detail.action] ?? "bg-secondary/10 text-secondary-foreground"
                  }`}>
                    {iconForAction(detail.action)} {t(detail.action)}
                  </span>
                </div>
                <div className="col-span-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase">{t("Action detail")}</p>
                  <p className="text-sm whitespace-pre-wrap break-words">{detail.actionDetail}</p>
                </div>
              </div>

              {metadataEntries.length > 0 && (
                <section className="border-t pt-4">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase mb-3">
                    {t("Additional details")}
                  </h4>
                  <div className="space-y-2">
                    {metadataEntries.map(([key, value]) => (
                      <div key={key} className="flex justify-between text-sm">
                        <span className="text-muted-foreground">{key}</span>
                        <span className="break-all font-mono text-xs">
                          {typeof value === "object" ? JSON.stringify(value) : String(value)}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
