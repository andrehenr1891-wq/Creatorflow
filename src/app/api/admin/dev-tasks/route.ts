import { dbInsert, dbSelect, dbUpdate } from "@/lib/db/adapter";
import { jsonError, jsonOk, requireSuperAdminApiAuth } from "@/lib/http";

export async function GET() {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const tasks = await dbSelect(ctx.userId, "admin_dev_tasks", {
    orderBy: { column: "created_at", ascending: false },
  });
  return jsonOk(tasks);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const body = (await request.json().catch(() => ({}))) as {
    title?: string;
    description?: string;
    priority?: string;
    feedback_id?: string | null;
  };
  if (!body.title || body.title.trim().length < 2) {
    return jsonError("Informe o título da tarefa interna.", 400);
  }

  const created = await dbInsert(ctx.userId, "admin_dev_tasks", {
    title: body.title.trim(),
    description: body.description?.trim() || "",
    priority: body.priority || "media",
    feedback_id: body.feedback_id || null,
    status: "backlog",
    created_by: ctx.userId,
  });
  return jsonOk(created, 201);
}

export async function PATCH(request: Request) {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    status?: string;
  };
  if (!body.id || !body.status) return jsonError("ID e status obrigatórios.", 400);

  const updated = await dbUpdate(
    ctx.userId,
    "admin_dev_tasks",
    { id: body.id },
    { status: body.status }
  );
  if (!updated) return jsonError("Tarefa interna não encontrada.", 404);
  return jsonOk(updated);
}
