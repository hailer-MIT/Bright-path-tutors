import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { T, useLang } from "@/lib/i18n";
import { containsPolicyPlaceholders } from "@/lib/policy-content";
import {
  createPolicyVersion,
  getActivePolicyDocument,
  listActivePolicyDocuments,
  listPolicyVersions,
  publishPolicyVersion,
  archivePolicyVersion,
  updatePolicyDraft,
} from "@/lib/policy.functions";

type DocKey = "agreement" | "privacy_policy" | "refund_policy";

const DOC_KEYS: DocKey[] = ["agreement", "privacy_policy", "refund_policy"];

const DOC_KEY_LABEL: Record<DocKey, string> = { agreement: "Terms of Service", privacy_policy: "Privacy Notice", refund_policy: "Payment and Refund Policy" };

export function AdminPolicies() {
  const { t } = useLang();
  const listVersions = useServerFn(listPolicyVersions);
  const createVersion = useServerFn(createPolicyVersion);
  const publishVersion = useServerFn(publishPolicyVersion);
  const archiveVersion = useServerFn(archivePolicyVersion);
  const updateDraft = useServerFn(updatePolicyDraft);
  const getActive = useServerFn(getActivePolicyDocument);

  const [docKey, setDocKey] = useState<DocKey>("agreement");
  const [locale, setLocale] = useState<"en" | "am">("en");
  const [versions, setVersions] = useState<Awaited<ReturnType<typeof listPolicyVersions>>>([]);
  const [activeDoc, setActiveDoc] = useState<Awaited<ReturnType<typeof getActivePolicyDocument>> | null>(null);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");

  const refresh = useCallback(async () => {
    try {
      setVersions(await listVersions({ data: { docKey, locale } }));
      setActiveDoc(await getActive({ data: { docKey, locale } }));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("Policies could not be loaded."));
    }
  }, [docKey, locale, listVersions, getActive]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function handleCreate() {
    if (!draftTitle.trim() || !draftBody.trim()) return;
    setBusyIds((current) => new Set([...current, "new"]));
    try {
      const result = await createVersion({
        data: { docKey, locale, title: draftTitle, bodyMd: draftBody },
      });
      toast.success(t("Draft version {n} created.").replace("{n}", String(result.version)));
      setDraftTitle("");
      setDraftBody("");
      await refresh();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("Could not create draft."));
    } finally {
      setBusyIds((current) => { const next = new Set(current); next.delete("new"); return next; });
    }
  }

  async function handlePublish(id: string) {
    setBusyIds((current) => new Set([...current, id]));
    try {
      await publishVersion({ data: { id } });
      toast.success(t("Policy published."));
      await refresh();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("Could not publish."));
    } finally {
      setBusyIds((current) => { const next = new Set(current); next.delete(id); return next; });
    }
  }

  async function handleArchive(id: string) {
    setBusyIds((current) => new Set([...current, id]));
    try {
      await archiveVersion({ data: { id } });
      toast.success(t("Version archived."));
      await refresh();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("Could not archive."));
    } finally {
      setBusyIds((current) => { const next = new Set(current); next.delete(id); return next; });
    }
  }

  async function handleSaveEdit() {
    if (!editing || !editTitle.trim() || !editBody.trim()) return;
    setBusyIds((current) => new Set([...current, editing]));
    try {
      await updateDraft({ data: { id: editing, title: editTitle, bodyMd: editBody } });
      toast.success(t("Draft saved."));
      setEditing(null); setEditTitle(""); setEditBody("");
      await refresh();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("Could not save draft."));
    } finally {
      setBusyIds((current) => { const next = new Set(current); next.delete(editing); return next; });
    }
  }

  const isAmharic = locale === "am";

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">{t("Policy documents")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Bilingual policy documents with version history. Parents accept the active version at enrolment.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select
            value={docKey}
            onValueChange={(value) => { setDocKey(value as DocKey); void refresh(); }}
          >
            <SelectTrigger className="h-9 w-48 rounded-md border bg-background px-3 text-sm">
              <SelectValue placeholder={t("Select policy")} />
            </SelectTrigger>
            <SelectContent>
              {DOC_KEYS.map((k) => <SelectItem key={k} value={k}>{t(DOC_KEY_LABEL[k])}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select
            value={locale}
            onValueChange={(value) => { setLocale(value as "en" | "am"); void refresh(); }}
          >
            <SelectTrigger className="h-9 w-32 rounded-md border bg-background px-3 text-sm">
              <SelectValue placeholder={t("Language")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem key="en" value="en">English</SelectItem>
              <SelectItem key="am" value="am">አማርኛ</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border bg-card p-5 space-y-4">
        <div>
          <h3 className="font-semibold">{t("Active version")}</h3>
          {activeDoc ? (
            <div className="space-y-2">
              <p className="text-sm">{activeDoc.title}</p>
              <p className="text-xs text-muted-foreground">
                {t("Version")} {activeDoc.version} · {t("Updated")} {new Date(activeDoc.updatedAt).toLocaleDateString()}
              </p>
              <p className="text-xs text-muted-foreground line-clamp-2">{activeDoc.bodyMd.slice(0, 200)}…</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t("No active version yet.")}</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="draft-title">{t("Draft title")}</Label>
            <Input id="draft-title" value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} placeholder={t("e.g. Raey Tutors Service Agreement v2")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="draft-body">{t("Draft body (Markdown)")}</Label>
            <Textarea id="draft-body" rows={8} value={draftBody} onChange={(e) => setDraftBody(e.target.value)} placeholder={t("Write the policy in Markdown. Use [AMOUNT] and [X%] for values not yet finalised.")} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {t("Bracketed terms are placeholders until approved. Versions containing them cannot be published or shown as active to families.")}
        </p>
        <Button onClick={() => void handleCreate()} disabled={busyIds.has("new") || !draftTitle.trim() || !draftBody.trim()}>
          {busyIds.has("new") ? t("Creating…") : t("Create draft version")}
        </Button>
      </div>

      <div className="mt-6 rounded-2xl border bg-card p-5">
        <h3 className="font-semibold mb-3">{t("Version history")}</h3>
        {versions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("No versions yet.")}</p>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className="pb-3 text-xs font-semibold text-muted-foreground">{t("Version")}</th>
                <th className="pb-3 text-xs font-semibold text-muted-foreground">{t("Title")}</th>
                <th className="pb-3 text-xs font-semibold text-muted-foreground">{t("Status")}</th>
                <th className="pb-3 text-xs font-semibold text-muted-foreground">{t("Updated")}</th>
                <th className="pb-3 text-xs font-semibold text-muted-foreground text-right">{t("Action")}</th>
              </tr>
            </thead>
            <tbody>
              {versions.map((v) => (
                <tr key={v.id} className="border-b">
                  <td className="py-4 text-sm font-mono">{v.version}</td>
                  <td className="py-4 text-sm">{v.title}</td>
                  <td className="py-4 text-sm">
                    {v.isActive && containsPolicyPlaceholders(v.bodyMd) ? (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-700 dark:text-amber-400">{t("Needs terms — hidden from families")}</span>
                    ) : v.isActive ? (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-700">{t("Active")}</span>
                    ) : (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">{t("Draft")}</span>
                    )}
                  </td>
                  <td className="py-4 text-xs text-muted-foreground">{new Date(v.updatedAt).toLocaleDateString()}</td>
                  <td className="py-4 text-right">
                    {!v.isActive && <Button variant="ghost" size="sm" onClick={() => { setEditing(v.id); setEditTitle(v.title); setEditBody(v.bodyMd); }}>{t("Edit draft")}</Button>}
                    {!v.isActive && (
                      <Button size="sm" disabled={busyIds.has(v.id) || containsPolicyPlaceholders(v.bodyMd)} onClick={() => void handlePublish(v.id)}>
                        {t(containsPolicyPlaceholders(v.bodyMd) ? "Complete placeholders" : "Publish")}
                      </Button>
                    )}
                    {v.isActive && !containsPolicyPlaceholders(v.bodyMd) ? (
                      <Button variant="outline" size="sm" disabled={busyIds.has(v.id)} onClick={() => void handleArchive(v.id)}>
                        {t("Archive")}
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editing && <div className="mt-5 space-y-3 rounded-xl border bg-card p-5">
        <h3 className="font-semibold">{t("Edit draft version")}</h3>
        <Input aria-label={t("Draft title")} value={editTitle} onChange={(event) => setEditTitle(event.target.value)} maxLength={200} />
        <Textarea aria-label={t("Draft body (Markdown)")} rows={12} value={editBody} onChange={(event) => setEditBody(event.target.value)} maxLength={20000} />
        <div className="flex gap-2"><Button disabled={busyIds.has(editing) || !editTitle.trim() || !editBody.trim()} onClick={() => void handleSaveEdit()}>{t("Save draft")}</Button><Button variant="outline" onClick={() => setEditing(null)}>{t("Cancel")}</Button></div>
      </div>}

      <p className="mt-4 text-xs text-muted-foreground">
        {t("Published versions are shown to parents at enrolment with an explicit accept checkbox. [AMOUNT] and [X%] remain placeholders until you finalise commercial terms.")}
      </p>
    </section>
  );
}
