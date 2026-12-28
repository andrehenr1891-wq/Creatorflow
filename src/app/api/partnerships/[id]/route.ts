import { dbDelete, dbUpdate } from "@/lib/db/adapter";
import {
  cleanNullableDate,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireApprovedApiAuth,
} from "@/lib/http";
import { partnershipSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    partnershipSchema.partial()
  );
  if (bodyErr) return bodyErr;

  const patch: Record<string, unknown> = { ...data };
  if (data.start_date !== undefined) patch.start_date = cleanNullableDate(data.start_date);
  if (data.end_date !== undefined) patch.end_date = cleanNullableDate(data.end_date);

  const updated = await dbUpdate(
    ctx.userId,
    "partnerships",
    { id, workspace_id: ctx.workspaceId },
    patch
  );
  if (!updated) return jsonError("Parceria não encontrada.", 404);
  return jsonOk(updated);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const deleted = await dbDelete(ctx.userId, "partnerships", {
    id,
    workspace_id: ctx.workspaceId,
  });
  if (!deleted) return jsonError("Parceria não encontrada.", 404);
  return jsonOk({ deleted: true });
}
