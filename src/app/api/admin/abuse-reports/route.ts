import { dbSelect, dbUpdate } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, requireSuperAdminApiAuth } from "@/lib/http";

export async function GET() {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const reports = await dbSelect(ctx.userId, "abuse_incident_reports", {
    orderBy: { column: "created_at", ascending: false },
  });
  return jsonOk(reports);
}

export async function PATCH(request: Request) {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    status?: string;
    admin_resolution_notes?: string;
  };
  if (!body.id || !body.status) return jsonError("ID e status obrigatórios.", 400);

  const updated = await dbUpdate(
    ctx.userId,
    "abuse_incident_reports",
    { id: body.id },
    {
      status: body.status,
      admin_resolution_notes: body.admin_resolution_notes || "",
      resolved_by: ctx.userId,
      ...(body.status === "resolvido" || body.status === "encerrado"
        ? { resolved_at: new Date().toISOString() }
        : {}),
    }
  );

  await recordAuditLog({
    userId: ctx.userId,
    workspaceId: null,
    action: "admin.abuse_report_updated",
    entityType: "abuse_incident_report",
    entityId: body.id,
    metadata: { status: body.status },
  });

  return jsonOk(updated);
}
