import { dbInsert } from "@/lib/db/adapter";

export async function recordAuditLog(params: {
  userId: string;
  workspaceId: string | null;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}): Promise<void> {
  try {
    await dbInsert(params.userId, "audit_logs", {
      user_id: params.userId,
      workspace_id: params.workspaceId,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? "",
      metadata: params.metadata ?? {},
      ip_address: params.ipAddress ?? "",
    });
  } catch (err) {
    console.error("[audit_logs] Falha ao registrar auditoria:", err);
  }
}

export async function createNotification(params: {
  userId: string;
  workspaceId: string;
  type:
    | "prazo"
    | "demanda"
    | "parceria"
    | "financeiro"
    | "ia"
    | "sistema"
    | "aprovacao"
    | "chat"
    | "feedback";
  title: string;
  body?: string;
  link?: string;
}): Promise<void> {
  try {
    await dbInsert(params.userId, "notifications", {
      user_id: params.userId,
      workspace_id: params.workspaceId,
      type: params.type,
      title: params.title,
      body: params.body ?? "",
      link: params.link ?? "/dashboard",
    });
  } catch (err) {
    console.error("[notifications] Falha ao criar notificação:", err);
  }
}
