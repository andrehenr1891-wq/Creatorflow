import { dbDelete, dbSelectOne, dbUpdate } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, parseJsonBody, requireApprovedApiAuth } from "@/lib/http";
import { ideaSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    ideaSchema.partial()
  );
  if (bodyErr) return bodyErr;

  const updated = await dbUpdate(
    ctx.userId,
    "ideas",
    { id, workspace_id: ctx.workspaceId },
    data
  );
  if (!updated) return jsonError("Ideia não encontrada.", 404);

  return jsonOk(updated);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const existing = await dbSelectOne(ctx.userId, "ideas", {
    id,
    workspace_id: ctx.workspaceId,
  });
  if (!existing) return jsonError("Ideia não encontrada.", 404);

  await dbDelete(ctx.userId, "ideas", { id, workspace_id: ctx.workspaceId });
  await recordAuditLog({
    userId: ctx.userId,
    workspaceId: ctx.workspaceId,
    action: "idea.deleted",
    entityType: "idea",
    entityId: id,
  });
  return jsonOk({ deleted: true });
}
