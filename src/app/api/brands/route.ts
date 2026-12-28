import { dbDelete, dbInsert, dbSelect } from "@/lib/db/adapter";
import { jsonError, jsonOk, parseJsonBody, requireApprovedApiAuth } from "@/lib/http";
import { brandSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const brands = await dbSelect(ctx.userId, "brands", {
    eq: { workspace_id: ctx.workspaceId },
    orderBy: { column: "name", ascending: true },
  });
  return jsonOk(brands);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(request, brandSchema);
  if (bodyErr) return bodyErr;

  const brand = await dbInsert(ctx.userId, "brands", {
    workspace_id: ctx.workspaceId,
    created_by: ctx.userId,
    ...data,
  });
  return jsonOk(brand, 201);
}

export async function DELETE(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return jsonError("ID obrigatório.", 400);
  await dbDelete(ctx.userId, "brands", { id, workspace_id: ctx.workspaceId });
  return jsonOk({ deleted: true });
}
