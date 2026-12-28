import { dbDelete, dbInsert, dbSelect } from "@/lib/db/adapter";
import { jsonError, jsonOk, parseJsonBody, requireApprovedApiAuth } from "@/lib/http";
import { socialAccountSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const accounts = await dbSelect(ctx.userId, "social_accounts", {
    eq: { workspace_id: ctx.workspaceId },
    orderBy: { column: "created_at", ascending: true },
  });
  return jsonOk(accounts);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    socialAccountSchema
  );
  if (bodyErr) return bodyErr;

  const created = await dbInsert(ctx.userId, "social_accounts", {
    workspace_id: ctx.workspaceId,
    platform: data.platform,
    handle: data.handle,
    display_name: data.display_name,
    profile_url: data.profile_url,
    followers_count: data.followers_count,
    connection_status: "manual",
    notes: data.notes,
  });
  return jsonOk(created, 201);
}

export async function DELETE(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return jsonError("ID obrigatório.", 400);

  await dbDelete(ctx.userId, "social_accounts", { id, workspace_id: ctx.workspaceId });
  return jsonOk({ deleted: true });
}
