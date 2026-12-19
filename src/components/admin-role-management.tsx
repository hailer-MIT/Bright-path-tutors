import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changeAccountRole } from "@/lib/role-management.functions";
import { T, useLang } from "@/lib/i18n";
import { toast } from "sonner";

const ROLES = ["parent", "student", "tutor", "admin"] as const;
type Role = (typeof ROLES)[number];
type RoleAccount = { id: string; name: string; email: string; createdAt: string; roles: string[] };

export function AdminRoleManagement({ accounts }: { accounts: RoleAccount[] }) {
  const { t } = useLang();
  const [rows, setRows] = useState(accounts);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return rows.filter((row) => !q || `${row.name} ${row.email} ${row.roles.join(" ")}`.toLocaleLowerCase().includes(q));
  }, [rows, search]);

  async function update(userId: string, role: Role, action: "grant" | "revoke") {
    const person = rows.find((row) => row.id === userId);
    if (!person) return;
    const actionText = action === "grant" ? t("grant") : t("revoke");
    if (!window.confirm(`${actionText} ${role} ${t("role")} ${t("for")} ${person.email}?`)) return;
    setBusy(`${userId}:${role}`);
    try {
      await changeAccountRole({ data: { userId, role, action } });
      setRows((current) => current.map((row) => row.id !== userId ? row : {
        ...row, roles: action === "grant" ? [...new Set([...row.roles, role])].sort() : row.roles.filter((item) => item !== role),
      }));
      toast.success(t("Role updated."));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Unable to update role."));
    } finally { setBusy(null); }
  }

  return <section className="mt-12 space-y-5" aria-labelledby="role-management-title">
    <div><h2 id="role-management-title" className="text-2xl font-semibold"><T>Account roles</T></h2>
      <p className="mt-1 max-w-3xl text-sm text-muted-foreground"><T>Manage roles for existing verified accounts. This does not create accounts or set passwords. Each person should use their own email and password.</T></p>
      <p className="mt-2 max-w-3xl rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm"><T>Administrator access grants access to private family, student, tutor, payment, and support data. Assign it only to trusted staff. Role changes are recorded in the audit log; the last administrator cannot be removed.</T></p>
    </div>
    <div className="max-w-md space-y-1"><Label htmlFor="role-account-search"><T>Search verified accounts</T></Label><Input id="role-account-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Name or email")} /></div>
    <div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[780px] text-left text-sm">
      <thead className="bg-muted/50"><tr><th className="p-3"><T>Account</T></th><th className="p-3"><T>Registered</T></th><th className="p-3"><T>Current roles</T></th><th className="p-3"><T>Manage roles</T></th></tr></thead>
      <tbody className="divide-y">{filtered.map((row) => <tr key={row.id}>
        <td className="p-3"><span className="block font-medium">{row.name}</span><span className="text-muted-foreground">{row.email}</span></td>
        <td className="p-3">{new Date(row.createdAt).toLocaleDateString()}</td>
        <td className="p-3"><div className="flex flex-wrap gap-1">{row.roles.length ? row.roles.map((role) => <span key={role} className="rounded-full bg-secondary px-2 py-1 text-xs">{t(role)}</span>) : <span className="text-muted-foreground"><T>No roles</T></span>}</div></td>
        <td className="p-3"><div className="flex flex-wrap gap-2">{ROLES.map((role) => row.roles.includes(role)
          ? <Button key={role} size="sm" variant="outline" disabled={busy !== null || (role === "admin" && rows.filter((item) => item.roles.includes("admin")).length <= 1)} onClick={() => void update(row.id, role, "revoke")}><T>Remove</T> {t(role)}</Button>
          : <Button key={role} size="sm" variant="secondary" disabled={busy !== null} onClick={() => void update(row.id, role, "grant")}><T>Grant</T> {t(role)}</Button>)}</div></td>
      </tr>)}{!filtered.length && <tr><td className="p-4 text-muted-foreground" colSpan={4}><T>No verified accounts match your search.</T></td></tr>}</tbody>
    </table></div>
  </section>;
}
