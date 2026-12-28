import { dbInsert, dbSelectOne, dbUpdate } from "@/lib/db/adapter";
import { createNotification, recordAuditLog } from "@/lib/audit";
import {
  jsonError,
  jsonOk,
  parseJsonBody,
  requireSuperAdminApiAuth,
} from "@/lib/http";
import { adminUpdateFeedbackSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const existing = await dbSelectOne<{
    id: string;
    workspace_id: string;
    user_id: string;
    title: string;
    description: string;
    status: string;
    suggested_priority: string;
    internal_task_id: string | null;
  }>(ctx.userId, "feedback", { id });

  if (!existing) return jsonError("Feedback não encontrado.", 404);

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    adminUpdateFeedbackSchema
  );
  if (bodyErr) return bodyErr;

  let internalTaskId = existing.internal_task_id;

  // Transformar feedback em tarefa interna de desenvolvimento (Seção 7)
  if (data.create_dev_task && !internalTaskId) {
    const task = await dbInsert<{ id: string }>(ctx.userId, "admin_dev_tasks", {
      feedback_id: existing.id,
      title: data.dev_task_title || `[Feedback] ${existing.title}`,
      description: existing.description,
      priority: data.dev_task_priority || existing.suggested_priority || "media",
      status: "backlog",
      created_by: ctx.userId,
    });
    internalTaskId = task.id;
  }

  const nextStatus =
    data.status ||
    (data.create_dev_task && existing.status === "recebido"
      ? "em_desenvolvimento"
      : existing.status);

  const patch: Record<string, unknown> = {
    status: nextStatus,
    internal_task_id: internalTaskId,
  };
  if (data.admin_response !== undefined) {
    patch.admin_response = data.admin_response;
    patch.responded_at = new Date().toISOString();
    patch.responded_by = ctx.userId;
  }

  const updated = await dbUpdate(ctx.userId, "feedback", { id }, patch);

  const updateEntry = await dbInsert(ctx.userId, "feedback_updates", {
    feedback_id: id,
    author_id: ctx.userId,
    author_role: "super_admin",
    previous_status: existing.status,
    new_status: nextStatus,
    note:
      data.note ||
      data.admin_response ||
      (data.create_dev_task
        ? "Convertido em tarefa interna de desenvolvimento."
        : `Status atualizado para "${nextStatus}".`),
  });

  await createNotification({
    userId: existing.user_id,
    workspaceId: existing.workspace_id,
    type: "feedback",
    title: `Atualização no seu feedback: ${existing.title}`,
    body: data.admin_response || `Novo status: ${nextStatus.replace("_", " ")}`,
    link: "/feedback",
  });

  await recordAuditLog({
    userId: ctx.userId,
    workspaceId: existing.workspace_id,
    action: data.create_dev_task
      ? "admin.feedback_converted_to_task"
      : "admin.feedback_updated",
    entityType: "feedback",
    entityId: id,
    metadata: { nextStatus, internalTaskId },
  });

  return jsonOk({ feedback: updated, update: updateEntry, internalTaskId });
}
