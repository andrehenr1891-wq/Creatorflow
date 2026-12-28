import { dbSelectOne, dbUpdate, dbSelect, dbInsert } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import {
  jsonError,
  jsonOk,
  parseJsonBody,
  requireSuperAdminApiAuth,
} from "@/lib/http";
import { adminGlobalSettingsSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const [settings, auditLogs] = await Promise.all([
    dbSelectOne(ctx.userId, "platform_settings", { id: "global" }),
    dbSelect(ctx.userId, "audit_logs", {
      orderBy: { column: "created_at", ascending: false },
      limit: 40,
    }),
  ]);
  return jsonOk({ settings, auditLogs });
}

export async function PATCH(request: Request) {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    adminGlobalSettingsSchema
  );
  if (bodyErr) return bodyErr;

  const existing = await dbSelectOne(ctx.userId, "platform_settings", {
    id: "global",
  });

  const saved = existing
    ? await dbUpdate(
        ctx.userId,
        "platform_settings",
        { id: "global" },
        { ...data, updated_by: ctx.userId }
      )
    : await dbInsert(ctx.userId, "platform_settings", {
        id: "global",
        ...data,
        updated_by: ctx.userId,
      });

  if (!saved) return jsonError("Não foi possível atualizar configurações globais.", 500);

  await recordAuditLog({
    userId: ctx.userId,
    workspaceId: null,
    action: "admin.global_settings_updated",
    entityType: "platform_settings",
    entityId: "global",
  });

  return jsonOk(saved);
}
