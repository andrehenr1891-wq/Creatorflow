import { dbDelete, dbInsert, dbSelect } from "@/lib/db/adapter";
import { jsonError, jsonOk, parseJsonBody, requireApprovedApiAuth } from "@/lib/http";
import { contactSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const contacts = await dbSelect(ctx.userId, "contacts", {
    eq: { workspace_id: ctx.workspaceId },
    orderBy: { column: "name", ascending: true },
  });
  return jsonOk(contacts);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(request, contactSchema);
  if (bodyErr) return bodyErr;

  const contact = await dbInsert(ctx.userId, "contacts", {
    workspace_id: ctx.workspaceId,
    created_by: ctx.userId,
    ...data,
    brand_id: data.brand_id || null,
  });
  return jsonOk(contact, 201);
}

export async function DELETE(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return jsonError("ID obrigatório.", 400);
  await dbDelete(ctx.userId, "contacts", { id, workspace_id: ctx.workspaceId });
  return jsonOk({ deleted: true });
}
