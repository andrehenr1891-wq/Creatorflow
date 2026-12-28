import { dbDelete, dbUpdate } from "@/lib/db/adapter";
import { jsonError, jsonOk, parseJsonBody, requireApprovedApiAuth } from "@/lib/http";
import { publishedContentSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    publishedContentSchema.partial()
  );
  if (bodyErr) return bodyErr;

  const updated = await dbUpdate(
    ctx.userId,
    "published_content",
    { id, workspace_id: ctx.workspaceId },
    data
  );
  if (!updated) return jsonError("Publicação não encontrada.", 404);
  return jsonOk(updated);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const deleted = await dbDelete(ctx.userId, "published_content", {
    id,
    workspace_id: ctx.workspaceId,
  });
  if (!deleted) return jsonError("Publicação não encontrada.", 404);
  return jsonOk({ deleted: true });
}
