import { dbDelete, dbSelectOne, dbUpdate } from "@/lib/db/adapter";
import {
  cleanNullableDate,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireApprovedApiAuth,
} from "@/lib/http";
import { demandSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const existing = await dbSelectOne<{
    id: string;
    status: string;
    history: Array<{ at: string; by: string; action: string }>;
  }>(ctx.userId, "demands", { id, workspace_id: ctx.workspaceId });

  if (!existing) return jsonError("Demanda não encontrada.", 404);

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    demandSchema.partial()
  );
  if (bodyErr) return bodyErr;

  const history = Array.isArray(existing.history) ? [...existing.history] : [];
  if (data.status && data.status !== existing.status) {
    history.unshift({
      at: new Date().toISOString(),
      by: ctx.profile.display_name || ctx.email,
      action: `Status alterado de "${existing.status}" para "${data.status}"`,
    });
  }

  const patch: Record<string, unknown> = { ...data, history: history.slice(0, 40) };
  if (data.due_date !== undefined) {
    patch.due_date = cleanNullableDate(data.due_date);
  }

  const updated = await dbUpdate(
    ctx.userId,
    "demands",
    { id, workspace_id: ctx.workspaceId },
    patch
  );
  return jsonOk(updated);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const deleted = await dbDelete(ctx.userId, "demands", {
    id,
    workspace_id: ctx.workspaceId,
  });
  if (!deleted) return jsonError("Demanda não encontrada.", 404);
  return jsonOk({ deleted: true });
}
