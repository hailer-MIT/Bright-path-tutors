import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** One audit-log row as returned to the admin UI. */
export type AuditLogRow = {
  id: string;
  actorName: string;
  actorEmail: string;
  actorRole: string | null;
  objectType: string;
  objectId: string | null;
  objectReference: string | null;
  action: string;
  actionDetail: string;
  /** Flattened to strings so the value is always serializable across the server-function boundary. */
  metadata: Record<string, string>;
  createdAt: string;
};

/** A single audit-log row plus the acting account's id. */
export type AuditLogDetail = AuditLogRow & { actorId: string | null };

/**
 * jsonb metadata arrives as arbitrary JSON. Server functions may only return
 * serializable values, so nested objects are stringified and anything else is dropped.
 */
function flattenMetadata(value: unknown): Record<string, string> {
  let source = value;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      return {};
    }
  }
  const out: Record<string, string> = {};
  if (!source || typeof source !== "object" || Array.isArray(source)) return out;
  for (const [key, raw] of Object.entries(source as Record<string, unknown>)) {
    if (raw === null || raw === undefined) continue;
    out[key] = typeof raw === "object" ? JSON.stringify(raw) : String(raw);
  }
  return out;
}

function parseSearchParams(url: string): Record<string, string> {
  try {
    const urlObj = new URL(url);
    const params: Record<string, string> = {};
    urlObj.searchParams.forEach((value, key) => {
      params[key] = value;
    });
    return params;
  } catch {
    return {};
  }
}

/** Admin: list audit log entries with optional filters. */
export const listAuditLogs = (createServerFn({ method: "GET" })
  .handler(async () => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    setResponseHeader("Cache-Control", "private, no-store");
    await requireAccount(getRequest().headers, true);

    const searchParams = parseSearchParams(getRequest().url);
    const searchSchema = z.object({
      actorId: z.string().uuid().optional(),
      objectType: z.string().optional(),
      action: z.string().optional(),
      from: z.string().optional(),
      to: z.string().optional(),
      search: z.string().trim().max(200).optional().default(""),
      limit: z.coerce.number().int().min(1).max(200).optional().default(50),
      offset: z.coerce.number().int().min(0).optional().default(0),
    });
    const data = searchSchema.parse(searchParams);

    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIdx = 1;

    if (data.actorId) {
      conditions.push(`actor_id = $${paramIdx++}`);
      params.push(data.actorId);
    }
    if (data.objectType) {
      conditions.push(`object_type = $${paramIdx++}`);
      params.push(data.objectType);
    }
    if (data.action) {
      conditions.push(`action = $${paramIdx++}`);
      params.push(data.action);
    }
    if (data.from) {
      conditions.push(`created_at >= $${paramIdx++}`);
      params.push(data.from);
    }
    if (data.to) {
      conditions.push(`created_at <= $${paramIdx++}`);
      params.push(data.to);
    }
    if (data.search) {
      conditions.push(`(
        actor_name ILIKE $${paramIdx} OR
        actor_email ILIKE $${paramIdx + 1} OR
        object_reference ILIKE $${paramIdx + 2} OR
        action_detail ILIKE $${paramIdx + 3}
      )`);
      const searchTerm = `%${data.search}%`;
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
      [...params, data.limit, data.offset],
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
        metadata: flattenMetadata(r["metadata"]),
        createdAt: String(r["created_at"]),
      })),
      total,
    };
  })) as any;

/** Admin: get a single audit log entry with full detail. */
export const getAuditLogDetail = (createServerFn({ method: "GET" })
  .handler(async () => {
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    const { requireAccount } = await import("./accounts.server");
    const { accountSql } = await import("./account-db.server");
    setResponseHeader("Cache-Control", "private, no-store");
    await requireAccount(getRequest().headers, true);

    const searchParams = parseSearchParams(getRequest().url);
    const idSchema = z.object({ id: z.string().uuid() });
    const { id } = idSchema.parse(searchParams);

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
      metadata: flattenMetadata(row["metadata"]),
      createdAt: String(row["created_at"]),
    };
  })) as any;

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
