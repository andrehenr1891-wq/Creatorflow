import { dbInsert, dbSelect } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import {
  cleanNullableDate,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireApprovedApiAuth,
} from "@/lib/http";
import { financialTransactionSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const transactions = await dbSelect(ctx.userId, "financial_transactions", {
    eq: { workspace_id: ctx.workspaceId },
    orderBy: { column: "due_date", ascending: false },
  });
  return jsonOk(transactions);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    financialTransactionSchema
  );
  if (bodyErr) return bodyErr;

  try {
    const tx = await dbInsert<{ id: string }>(ctx.userId, "financial_transactions", {
      workspace_id: ctx.workspaceId,
      created_by: ctx.userId,
      partnership_id: data.partnership_id || null,
      type: data.type,
      category: data.category,
      description: data.description,
      amount: data.amount,
      status: data.status,
      due_date: data.due_date,
      paid_at:
        data.status === "pago" || data.status === "recebido"
          ? cleanNullableDate(data.paid_at) || new Date().toISOString().slice(0, 10)
          : cleanNullableDate(data.paid_at),
      notes: data.notes,
    });

    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
      action: "financial.created",
      entityType: "financial_transaction",
      entityId: tx.id,
      metadata: { type: data.type, amount: data.amount, status: data.status },
    });

    return jsonOk(tx, 201);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao registrar lançamento.",
      500
    );
  }
}
