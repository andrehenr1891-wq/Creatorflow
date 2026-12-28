import { dbSelectOne, dbUpdate } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, parseJsonBody, requireApiAuth } from "@/lib/http";
import { creatorApplicationFollowUpSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const application = await dbSelectOne(ctx.userId, "creator_applications", {
    user_id: ctx.userId,
  });

  return jsonOk({
    accountStatus: ctx.accountStatus,
    systemRole: ctx.systemRole,
    isApproved: ctx.isApproved,
    application,
  });
}

export async function PATCH(request: Request) {
  const { ctx, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    creatorApplicationFollowUpSchema
  );
  if (bodyErr) return bodyErr;

  const existing = await dbSelectOne<{
    id: string;
    status: string;
    allow_resubmission: boolean;
  }>(ctx.userId, "creator_applications", { user_id: ctx.userId });

  if (!existing) {
    return jsonError("Solicitação de cadastro não encontrada.", 404);
  }

  if (existing.status === "rejeitado" && !existing.allow_resubmission) {
    return jsonError(
      "Nova solicitação não está habilitada para este cadastro no momento.",
      403
    );
  }

  if (!["aguardando_informacoes", "rejeitado"].includes(existing.status)) {
    return jsonError(
      "Sua solicitação já está em análise pela equipe administrativa.",
      400
    );
  }

  const updated = await dbUpdate(
    ctx.userId,
    "creator_applications",
    { id: existing.id, user_id: ctx.userId },
    {
      creator_additional_info: data.additionalInfo,
      status: "pendente",
    }
  );

  await dbUpdate(
    ctx.userId,
    "profiles",
    { id: ctx.userId },
    { account_status: "pending" }
  );

  await recordAuditLog({
    userId: ctx.userId,
    workspaceId: ctx.workspaceId,
    action: data.resubmit
      ? "application.resubmitted"
      : "application.additional_info_sent",
    entityType: "creator_application",
    entityId: existing.id,
  });

  return jsonOk(updated);
}
