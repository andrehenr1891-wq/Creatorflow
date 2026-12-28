import { dbDelete, dbInsert, dbSelect } from "@/lib/db/adapter";
import { jsonError, jsonOk, parseJsonBody, requireApprovedApiAuth } from "@/lib/http";
import { pilotFeedbackSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const feedback = await dbSelect(ctx.userId, "pilot_feedback", {
    eq: { workspace_id: ctx.workspaceId },
    orderBy: { column: "created_at", ascending: false },
  });
  return jsonOk(feedback);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    pilotFeedbackSchema
  );
  if (bodyErr) return bodyErr;

  const created = await dbInsert(ctx.userId, "pilot_feedback", {
    workspace_id: ctx.workspaceId,
    user_id: ctx.userId,
    category: data.category,
    title: data.title,
    description: data.description,
    time_saved_minutes_week: data.time_saved_minutes_week ?? null,
    rating: data.rating ?? null,
  });
  return jsonOk(created, 201);
}

export async function DELETE(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return jsonError("ID obrigatório.", 400);
  await dbDelete(ctx.userId, "pilot_feedback", { id, workspace_id: ctx.workspaceId });
  return jsonOk({ deleted: true });
}
