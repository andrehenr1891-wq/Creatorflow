import { dbDelete, dbUpdate } from "@/lib/db/adapter";
import { jsonError, jsonOk, parseJsonBody, requireApprovedApiAuth } from "@/lib/http";
import { editorialCalendarSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    editorialCalendarSchema.partial()
  );
  if (bodyErr) return bodyErr;

  const patch: Record<string, unknown> = { ...data };
  if (data.platforms && data.platforms.length > 0) {
    patch.platform = data.platforms[0];
  }

  const updated = await dbUpdate(
    ctx.userId,
    "editorial_calendar",
    { id, workspace_id: ctx.workspaceId },
    patch
  );
  if (!updated) return jsonError("Agendamento não encontrado.", 404);
  return jsonOk(updated);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const deleted = await dbDelete(ctx.userId, "editorial_calendar", {
    id,
    workspace_id: ctx.workspaceId,
  });
  if (!deleted) return jsonError("Agendamento não encontrado.", 404);
  return jsonOk({ deleted: true });
}
