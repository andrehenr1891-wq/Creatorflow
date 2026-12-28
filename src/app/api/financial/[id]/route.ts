import { dbDelete, dbUpdate } from "@/lib/db/adapter";
import {
  cleanNullableDate,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireApprovedApiAuth,
} from "@/lib/http";
import { financialTransactionSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    financialTransactionSchema.partial()
  );
  if (bodyErr) return bodyErr;

  const patch: Record<string, unknown> = { ...data };
  if (data.paid_at !== undefined) patch.paid_at = cleanNullableDate(data.paid_at);
  if ((data.status === "pago" || data.status === "recebido") && !patch.paid_at) {
    patch.paid_at = new Date().toISOString().slice(0, 10);
  }

  const updated = await dbUpdate(
    ctx.userId,
    "financial_transactions",
    { id, workspace_id: ctx.workspaceId },
    patch
  );
  if (!updated) return jsonError("Lançamento não encontrado.", 404);
  return jsonOk(updated);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const deleted = await dbDelete(ctx.userId, "financial_transactions", {
    id,
    workspace_id: ctx.workspaceId,
  });
  if (!deleted) return jsonError("Lançamento não encontrado.", 404);
  return jsonOk({ deleted: true });
}
