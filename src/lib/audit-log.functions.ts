import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

type AuditLogRow = {
  id: string;
  actorName: string;
  actorEmail: string;
  actorRole: string | null;
  objectType: string;
  objectId: string | null;
  objectReference: string | null;
  action: string;
  actionDetail: string;
  metadata: Record<string, unknown>;
  createdAt: string;
};

function getSearchParam(url: string, name: string): string | null {
  try {
    const urlObj = new URL(url, "http://localhost");
    return urlObj.searchParams.get(name);
  } catch {
    return null;
  }
}

/** Admin: list audit log entries with optional filters. */
export const listAuditLogs = createServerFn({ method: "GET" })
  .handler(
    (async () => {
      const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
      const { requireAccount } = await import("./accounts.server");
      const { accountSql } = await import("./account-db.server");
      setResponseHeader("Cache-Control", "private, no-store");
      await requireAccount(getRequest().headers, true);

      const url = getRequest().url;
      const actorId = getSearchParam(url, "actorId");
      const objectType = getSearchParam(url, "objectType");
      const action = getSearchParam(url, "action");
      const from = getSearchParam(url, "from");
      const to = getSearchParam(url, "to");
      const search = getSearchParam(url, "search") ?? "";
      const limit = getSearchParam(url, "limit") ? parseInt(getSearchParam(url, "limit")!, 10) : 50;
      const offset = getSearchParam(url, "offset") ? parseInt(getSearchParam(url, "offset")!, 10) : 0;

      const conditions: string[] = [];
      const params: unknown[] = [];
      let paramIdx = 1;

      if (actorId) {
        conditions.push(`actor_id = $${paramIdx++}`);
        params.push(actorId);
      }
      if (objectType) {
        conditions.push(`object_type = $${paramIdx++}`);
        params.push(objectType);
      }
      if (action) {
        conditions.push(`action = $${paramIdx++}`);
        params.push(action);
      }
      if (from) {
        conditions.push(`created_at >= $${paramIdx++}`);
        params.push(from);
      }
      if (to) {
        conditions.push(`created_at <= $${paramIdx++}`);
        params.push(to);
      }
      if (search) {
        conditions.push(`(
          actor_name ILIKE $${paramIdx} OR
          actor_email ILIKE $${paramIdx + 1} OR
          object_reference ILIKE $${paramIdx + 2} OR
          action_detail ILIKE $${paramIdx + 3}
        )`);
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm, searchTerm, searchTerm);
        paramIdx += 4;
      }

      const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

      const countResult = await accountSql(
        `select count(*)::int as n from public.bpt_audit_log ${whereClause}`,
        params,
      );
      const total = Number(countResult.rows[0]?.[0] ?? 0);

      const result = await accountSql(
        `select id,actor_name,actor_email,actor_role,object_type,object_id,object_reference,
                action,action_detail,metadata,created_at
           from public.bpt_audit_log
          ${whereClause}
          order by created_at desc, id desc
          limit $${paramIdx++} offset $${paramIdx++}`,
        [...params, limit, offset],
      );

      return {
        rows: result.rows.map((r) => ({
          id: String(r["id"]),
          actorName: String(r["actor_name"]),
          actorEmail: String(r["actor_email"]),
          actorRole: r["actor_role"] ? String(r["actor_role"]) : null,
          objectType: String(r["object_type"]),
          objectId: r["object_id"] ? String(r["object_id"]) : null,
          objectReference: r["object_reference"] ? String(r["object_reference"]) : null,
          action: String(r["action"]),
          actionDetail: String(r["action_detail"]),
          metadata: (r["metadata"] as Record<string, unknown> | null) ?? {},
          createdAt: String(r["created_at"]),
        })),
        total,
      };
    }) as any
  );

/** Admin: get a single audit log entry with full detail. */
export const getAuditLogDetail = createServerFn({ method: "GET" })
  .handler(
    (async () => {
      const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
      const { requireAccount } = await import("./accounts.server");
      const { accountSql } = await import("./account-db.server");
      setResponseHeader("Cache-Control", "private, no-store");
      await requireAccount(getRequest().headers, true);

      const url = getRequest().url;
      const id = getSearchParam(url, "id");
      if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        throw new Error("Audit log entry not found.");
      }

      const result = await accountSql(
        `select id,actor_id,actor_name,actor_email,actor_role,object_type,object_id,object_reference,
                action,action_detail,metadata,created_at
           from public.bpt_audit_log
          where id=$1
          limit 1`,
        [id],
      );
      const row = result.rows[0];
      if (!row) throw new Error("Audit log entry not found.");
      return {
        id: String(row["id"]),
        actorId: row["actor_id"] ? String(row["actor_id"]) : null,
        actorName: String(row["actor_name"]),
        actorEmail: String(row["actor_email"]),
        actorRole: row["actor_role"] ? String(row["actor_role"]) : null,
        objectType: String(row["object_type"]),
        objectId: row["object_id"] ? String(row["object_id"]) : null,
        objectReference: row["object_reference"] ? String(row["object_reference"]) : null,
        action: String(row["action"]),
        actionDetail: String(row["action_detail"]),
        metadata: (row["metadata"] as Record<string, unknown> | null) ?? {},
        createdAt: String(row["created_at"]),
      };
    }) as any
  );

/** Distinct values for filter dropdowns. */
export const getAuditLogFilters = createServerFn({ method: "GET" })
  .handler(async () => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    setResponseHeader("Cache-Control", "private, no-store");
    await requireAccount(getRequest().headers, true);

    const [objectTypes, actions, actors] = await Promise.all([
      accountSql("select distinct object_type from public.bpt_audit_log order by object_type"),
      accountSql("select distinct action from public.bpt_audit_log order by action"),
      accountSql(
        "select distinct actor_id, actor_name, actor_email, actor_role from public.bpt_audit_log where actor_id is not null order by actor_name limit 100"
      ),
    ]);

    return {
      objectTypes: objectTypes.rows.map((r) => String(r["object_type"])),
      actions: actions.rows.map((r) => String(r["action"])),
      actors: actors.rows.map((r) => ({
        id: String(r["actor_id"]),
        name: String(r["actor_name"]),
        email: String(r["actor_email"]),
        role: r["actor_role"] ? String(r["actor_role"]) : null,
      })),
    };
  });
