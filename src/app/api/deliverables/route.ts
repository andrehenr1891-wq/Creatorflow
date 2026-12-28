import { dbDelete, dbInsert, dbUpdate } from "@/lib/db/adapter";
import {
  cleanNullableDate,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireApprovedApiAuth,
} from "@/lib/http";
import { deliverableSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    deliverableSchema
  );
  if (bodyErr) return bodyErr;

  const item = await dbInsert(ctx.userId, "deliverables", {
    workspace_id: ctx.workspaceId,
    partnership_id: data.partnership_id,
    content_item_id: data.content_item_id || null,
    title: data.title,
    platform: data.platform,
    format: data.format,
    due_date: cleanNullableDate(data.due_date),
    status: data.status,
    proof_url: data.proof_url,
    notes: data.notes,
  });
  return jsonOk(item, 201);
}

export async function PATCH(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    status?: string;
    proof_url?: string;
  };
  if (!body.id) return jsonError("ID obrigatório.", 400);

  const updated = await dbUpdate(
    ctx.userId,
    "deliverables",
    { id: body.id, workspace_id: ctx.workspaceId },
    {
      ...(body.status ? { status: body.status } : {}),
      ...(body.proof_url !== undefined ? { proof_url: body.proof_url } : {}),
    }
  );
  if (!updated) return jsonError("Entregável não encontrado.", 404);
  return jsonOk(updated);
}

export async function DELETE(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return jsonError("ID obrigatório.", 400);

  await dbDelete(ctx.userId, "deliverables", { id, workspace_id: ctx.workspaceId });
  return jsonOk({ deleted: true });
}
