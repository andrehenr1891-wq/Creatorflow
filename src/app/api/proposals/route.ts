import { dbInsert, dbUpdate } from "@/lib/db/adapter";
import {
  cleanNullableDate,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireApprovedApiAuth,
} from "@/lib/http";
import { proposalSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(request, proposalSchema);
  if (bodyErr) return bodyErr;

  const proposal = await dbInsert(ctx.userId, "proposals", {
    workspace_id: ctx.workspaceId,
    created_by: ctx.userId,
    partnership_id: data.partnership_id,
    direction: data.direction,
    title: data.title,
    scope: data.scope,
    amount: data.amount,
    status: data.status,
    valid_until: cleanNullableDate(data.valid_until),
    notes: data.notes,
  });
  return jsonOk(proposal, 201);
}

export async function PATCH(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    status?: string;
  };
  if (!body.id || !body.status) return jsonError("ID e status obrigatórios.", 400);

  const updated = await dbUpdate(
    ctx.userId,
    "proposals",
    { id: body.id, workspace_id: ctx.workspaceId },
    { status: body.status }
  );
  if (!updated) return jsonError("Proposta não encontrada.", 404);
  return jsonOk(updated);
}
