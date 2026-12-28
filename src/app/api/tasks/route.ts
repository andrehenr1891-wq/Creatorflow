import { dbInsert, dbSelect } from "@/lib/db/adapter";
import {
  cleanNullableDate,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireApprovedApiAuth,
} from "@/lib/http";
import { productionTaskSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const tasks = await dbSelect(ctx.userId, "production_tasks", {
    eq: { workspace_id: ctx.workspaceId },
    orderBy: { column: "created_at", ascending: false },
  });
  return jsonOk(tasks);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    productionTaskSchema
  );
  if (bodyErr) return bodyErr;

  try {
    const task = await dbInsert(ctx.userId, "production_tasks", {
      workspace_id: ctx.workspaceId,
      created_by: ctx.userId,
      assigned_to: ctx.userId,
      content_item_id: data.content_item_id ?? null,
      title: data.title,
      description: data.description,
      status: data.status,
      priority: data.priority,
      due_date: cleanNullableDate(data.due_date),
    });
    return jsonOk(task, 201);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Erro ao criar tarefa.", 500);
  }
}
