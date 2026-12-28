import { dbDelete, dbUpdate } from "@/lib/db/adapter";
import {
  cleanNullableDate,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireApprovedApiAuth,
} from "@/lib/http";
import { productionTaskSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    productionTaskSchema.partial()
  );
  if (bodyErr) return bodyErr;

  const patch: Record<string, unknown> = { ...data };
  if (data.due_date !== undefined) {
    patch.due_date = cleanNullableDate(data.due_date);
  }
  if (data.status === "concluida") {
    patch.completed_at = new Date().toISOString();
  } else if (data.status) {
    patch.completed_at = null;
  }

  const updated = await dbUpdate(
    ctx.userId,
    "production_tasks",
    { id, workspace_id: ctx.workspaceId },
    patch
  );
  if (!updated) return jsonError("Tarefa não encontrada.", 404);
  return jsonOk(updated);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const deleted = await dbDelete(ctx.userId, "production_tasks", {
    id,
    workspace_id: ctx.workspaceId,
  });
  if (!deleted) return jsonError("Tarefa não encontrada.", 404);
  return jsonOk({ deleted: true });
}
