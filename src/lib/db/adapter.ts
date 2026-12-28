import { isSupabaseConfigured } from "./env";
import { withRlsUser } from "./postgres";
import { createSupabaseServerClient } from "./supabase-server";

export const ALLOWED_TABLES = new Set([
  "users",
  "profiles",
  "roles",
  "creator_applications",
  "workspaces",
  "workspace_members",
  "plans",
  "subscriptions",
  "creator_preferences",
  "communication_profiles",
  "social_accounts",
  "ideas",
  "content_items",
  "content_platforms",
  "production_tasks",
  "editorial_calendar",
  "brands",
  "contacts",
  "demands",
  "partnerships",
  "proposals",
  "deliverables",
  "published_content",
  "content_metrics",
  "financial_transactions",
  "files",
  "notifications",
  "ai_interactions",
  "audit_logs",
  "pilot_feedback",
  "conversations",
  "conversation_participants",
  "messages",
  "message_attachments",
  "feedback",
  "feedback_updates",
  "admin_dev_tasks",
  "platform_settings",
  "private_business_profiles",
  "private_business_packages",
  "private_business_availability",
  "private_business_access_logs",
  "abuse_incident_reports",
  "coupons",
  "billing_webhook_events",
] as const);

export type AllowedTable =
  | "users"
  | "profiles"
  | "roles"
  | "creator_applications"
  | "workspaces"
  | "workspace_members"
  | "plans"
  | "subscriptions"
  | "creator_preferences"
  | "communication_profiles"
  | "social_accounts"
  | "ideas"
  | "content_items"
  | "content_platforms"
  | "production_tasks"
  | "editorial_calendar"
  | "brands"
  | "contacts"
  | "demands"
  | "partnerships"
  | "proposals"
  | "deliverables"
  | "published_content"
  | "content_metrics"
  | "financial_transactions"
  | "files"
  | "notifications"
  | "ai_interactions"
  | "audit_logs"
  | "pilot_feedback"
  | "conversations"
  | "conversation_participants"
  | "messages"
  | "message_attachments"
  | "feedback"
  | "feedback_updates"
  | "admin_dev_tasks"
  | "platform_settings"
  | "private_business_profiles"
  | "private_business_packages"
  | "private_business_availability"
  | "private_business_access_logs"
  | "abuse_incident_reports"
  | "coupons"
  | "billing_webhook_events";

const IDENT_RE = /^[a-z_][a-z0-9_]*$/;

function assertIdentifier(name: string): string {
  if (!IDENT_RE.test(name)) {
    throw new Error(`Identificador SQL inválido: ${name}`);
  }
  return `"${name}"`;
}

function assertTable(table: AllowedTable): string {
  if (!ALLOWED_TABLES.has(table)) {
    throw new Error(`Tabela não permitida: ${table}`);
  }
  return `public.${assertIdentifier(table)}`;
}

// Campos jsonb conhecidos para serialização correta no pg driver
const JSONB_COLUMNS = new Set([
  "workflow_stages",
  "notification_settings",
  "baseline_metrics",
  "approved_examples",
  "references_links",
  "history",
  "metadata",
  "permissions",
  "profile_links",
  "payload",
]);

function preparePgValue(column: string, value: unknown): unknown {
  if (value === undefined) return null;
  if (JSONB_COLUMNS.has(column) && value !== null && typeof value !== "string") {
    return JSON.stringify(value);
  }
  return value;
}

export interface SelectOptions {
  eq?: Record<string, unknown>;
  orderBy?: { column: string; ascending?: boolean };
  limit?: number;
}

export async function dbSelect<T extends Record<string, unknown>>(
  userId: string,
  table: AllowedTable,
  options: SelectOptions = {}
): Promise<T[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase.from(table).select("*");
    if (options.eq) {
      for (const [col, val] of Object.entries(options.eq)) {
        if (val !== undefined) {
          query = query.eq(col, val);
        }
      }
    }
    if (options.orderBy) {
      query = query.order(options.orderBy.column, {
        ascending: options.orderBy.ascending ?? false,
      });
    }
    if (options.limit) {
      query = query.limit(options.limit);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []) as T[];
  }

  return withRlsUser(userId, async (client) => {
    const params: unknown[] = [];
    const whereParts: string[] = [];

    if (options.eq) {
      for (const [col, val] of Object.entries(options.eq)) {
        if (val === undefined) continue;
        if (val === null) {
          whereParts.push(`${assertIdentifier(col)} IS NULL`);
        } else {
          params.push(val);
          whereParts.push(`${assertIdentifier(col)} = $${params.length}`);
        }
      }
    }

    let sql = `SELECT * FROM ${assertTable(table)}`;
    if (whereParts.length > 0) {
      sql += ` WHERE ${whereParts.join(" AND ")}`;
    }
    if (options.orderBy) {
      const dir = options.orderBy.ascending ? "ASC" : "DESC";
      sql += ` ORDER BY ${assertIdentifier(options.orderBy.column)} ${dir}`;
    }
    if (options.limit) {
      params.push(options.limit);
      sql += ` LIMIT $${params.length}`;
    }

    const res = await client.query(sql, params);
    return res.rows as T[];
  });
}

export async function dbSelectOne<T extends Record<string, unknown>>(
  userId: string,
  table: AllowedTable,
  eq: Record<string, unknown>
): Promise<T | null> {
  const rows = await dbSelect<T>(userId, table, { eq, limit: 1 });
  return rows[0] ?? null;
}

export async function dbInsert<T extends Record<string, unknown>>(
  userId: string,
  table: AllowedTable,
  payload: Record<string, unknown>
): Promise<T> {
  const cleanPayload: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (v !== undefined) {
      cleanPayload[k] = v;
    }
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from(table)
      .insert(cleanPayload)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as T;
  }

  return withRlsUser(userId, async (client) => {
    const entries = Object.entries(cleanPayload);
    const cols = entries.map(([col]) => assertIdentifier(col)).join(", ");
    const placeholders = entries
      .map(([col], i) => (JSONB_COLUMNS.has(col) ? `$${i + 1}::jsonb` : `$${i + 1}`))
      .join(", ");
    const values = entries.map(([col, val]) => preparePgValue(col, val));

    const sql = `INSERT INTO ${assertTable(table)} (${cols}) VALUES (${placeholders}) RETURNING *`;
    const res = await client.query(sql, values);
    return res.rows[0] as T;
  });
}

export async function dbUpdate<T extends Record<string, unknown>>(
  userId: string,
  table: AllowedTable,
  eq: Record<string, unknown>,
  patch: Record<string, unknown>
): Promise<T | null> {
  const cleanPatch: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (v !== undefined) {
      cleanPatch[k] = v;
    }
  }
  const patchEntries = Object.entries(cleanPatch);
  if (patchEntries.length === 0) {
    return dbSelectOne<T>(userId, table, eq);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase.from(table).update(cleanPatch);
    for (const [col, val] of Object.entries(eq)) {
      if (val !== undefined) query = query.eq(col, val);
    }
    const { data, error } = await query.select("*").maybeSingle();
    if (error) throw new Error(error.message);
    return (data as T) ?? null;
  }

  return withRlsUser(userId, async (client) => {
    const params: unknown[] = [];
    const setParts = patchEntries.map(([col, val]) => {
      params.push(preparePgValue(col, val));
      const cast = JSONB_COLUMNS.has(col) ? "::jsonb" : "";
      return `${assertIdentifier(col)} = $${params.length}${cast}`;
    });

    const whereParts: string[] = [];
    for (const [col, val] of Object.entries(eq)) {
      if (val === undefined) continue;
      params.push(val);
      whereParts.push(`${assertIdentifier(col)} = $${params.length}`);
    }

    if (whereParts.length === 0) {
      throw new Error("dbUpdate requer ao menos uma condição WHERE.");
    }

    const sql = `UPDATE ${assertTable(table)} SET ${setParts.join(", ")} WHERE ${whereParts.join(" AND ")} RETURNING *`;
    const res = await client.query(sql, params);
    return (res.rows[0] as T) ?? null;
  });
}

export async function dbDelete(
  userId: string,
  table: AllowedTable,
  eq: Record<string, unknown>
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase.from(table).delete();
    for (const [col, val] of Object.entries(eq)) {
      if (val !== undefined) query = query.eq(col, val);
    }
    const { error } = await query;
    if (error) throw new Error(error.message);
    return true;
  }

  return withRlsUser(userId, async (client) => {
    const params: unknown[] = [];
    const whereParts: string[] = [];
    for (const [col, val] of Object.entries(eq)) {
      if (val === undefined) continue;
      params.push(val);
      whereParts.push(`${assertIdentifier(col)} = $${params.length}`);
    }
    if (whereParts.length === 0) {
      throw new Error("dbDelete requer ao menos uma condição WHERE.");
    }
    const sql = `DELETE FROM ${assertTable(table)} WHERE ${whereParts.join(" AND ")}`;
    const res = await client.query(sql, params);
    return (res.rowCount ?? 0) > 0;
  });
}
