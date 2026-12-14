import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { listTelegramDirectory } from "@/lib/private-admin.functions";
import { T, useLang } from "@/lib/i18n";

type DirectoryRow = Awaited<ReturnType<typeof listTelegramDirectory>>["rows"][number];

function when(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

/**
 * Admin-only directory of bot-linked accounts. Least privilege: only fields that were actually
 * collected are shown. A phone number appears only when a verified one is stored — otherwise the
 * row says "Not on file" instead of guessing.
 */
export function TelegramUserDirectory() {
  const { t } = useLang();
  const load = useServerFn(listTelegramDirectory);
  const [search, setSearch] = useState("");
  const [applied, setApplied] = useState("");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<DirectoryRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchPage = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const result = await load({ data: { search: applied, page } });
      setRows(result.rows);
      setTotal(result.total);
      setPageSize(result.pageSize);
    } catch {
      // Never show a false zero: an unavailable directory is an error, not an empty list.
      setRows(null);
      setTotal(0);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [applied, page, load]);

  useEffect(() => {
    void fetchPage();
  }, [fetchPage]);

  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="mt-6 space-y-5">
      <p className="text-sm text-muted-foreground">
        <T>Only accounts that linked the bot are listed. Telegram data comes from Telegram; email and name come from the linked website account. Phone numbers are shown only when a verified number is stored.</T>
      </p>

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => { event.preventDefault(); setPage(0); setApplied(search.trim()); }}
      >
        <div className="min-w-56 flex-1 space-y-1">
          <Label htmlFor="telegram-directory-search"><T>Search linked users</T></Label>
          <Input id="telegram-directory-search" value={search} maxLength={120} onChange={(event) => setSearch(event.target.value)} placeholder={t("Name, email or Telegram username")} />
        </div>
        <Button type="submit" variant="outline" disabled={loading}><T>Search</T></Button>
      </form>

      {failed && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          <T>Could not load the linked users. Try again.</T>
        </p>
      )}

      {loading && <p className="text-sm text-muted-foreground"><T>Loading…</T></p>}

      {!loading && !failed && rows && rows.length === 0 && (
        <p className="text-sm text-muted-foreground"><T>No linked Telegram users match this search.</T></p>
      )}

      {!loading && !failed && rows && rows.length > 0 && (
        <>
          <div className="hidden overflow-x-auto rounded-xl border md:block">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">{t("Linked Telegram users")}</caption>
              <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3"><T>Linked account</T></th>
                  <th scope="col" className="px-4 py-3"><T>Telegram identity</T></th>
                  <th scope="col" className="px-4 py-3"><T>Linked since</T></th>
                  <th scope="col" className="px-4 py-3"><T>Phone</T></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={`${row.email}:${row.linkedAt}`} className="border-t align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium">{row.name || "—"}</p>
                      <p className="break-all text-xs text-muted-foreground">{row.email || "—"}</p>
                      {!row.emailVerified && <p className="text-xs text-amber-700 dark:text-amber-400"><T>Email not verified</T></p>}
                    </td>
                    <td className="px-4 py-3">
                      {row.telegramUsername ? <p className="break-all">@{row.telegramUsername}</p> : <p className="text-muted-foreground"><T>Username not provided</T></p>}
                      {row.firstName && <p className="text-xs text-muted-foreground">{row.firstName}</p>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{when(row.linkedAt)}</td>
                    <td className="px-4 py-3">{row.phone ? row.phone : <span className="text-muted-foreground"><T>Not on file</T></span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 md:hidden">
            {rows.map((row) => (
              <article key={`${row.email}:${row.linkedAt}`} className="rounded-xl border bg-card p-4 text-sm">
                <p className="font-medium">{row.name || "—"}</p>
                <p className="break-all text-xs text-muted-foreground">{row.email || "—"}</p>
                <p className="mt-2">
                  {row.telegramUsername ? `@${row.telegramUsername}` : t("Username not provided")}
                  {row.firstName ? ` · ${row.firstName}` : ""}
                </p>
                <p className="mt-1 text-xs text-muted-foreground"><T>Linked since</T>: {when(row.linkedAt)}</p>
                <p className="mt-1 text-xs"><T>Phone</T>: {row.phone ? row.phone : t("Not on file")}</p>
              </article>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              <T>Page</T> {page + 1} / {pages} · {total} <T>linked users</T>
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={loading || page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))}><T>Previous</T></Button>
              <Button size="sm" variant="outline" disabled={loading || page + 1 >= pages} onClick={() => setPage((current) => current + 1)}><T>Next</T></Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
