import { dbDelete, dbInsert, dbSelectOne, dbUpdate } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import {
  cleanNullableDate,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireApprovedApiAuth,
} from "@/lib/http";
import { contentItemSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const existing = await dbSelectOne<{
    id: string;
    status: string;
    format: string;
    history: Array<{ at: string; by: string; action: string }>;
  }>(ctx.userId, "content_items", { id, workspace_id: ctx.workspaceId });

  if (!existing) return jsonError("Conteúdo não encontrado.", 404);

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    contentItemSchema.partial()
  );
  if (bodyErr) return bodyErr;

  const { platforms, due_date, ...rest } = data;
  const history = Array.isArray(existing.history) ? [...existing.history] : [];
  if (data.status && data.status !== existing.status) {
    history.unshift({
      at: new Date().toISOString(),
      by: ctx.profile.display_name || ctx.email,
      action: `Status alterado de "${existing.status}" para "${data.status}"`,
    });
  } else {
    history.unshift({
      at: new Date().toISOString(),
      by: ctx.profile.display_name || ctx.email,
      action: "Conteúdo atualizado",
    });
  }

  const patch: Record<string, unknown> = {
    ...rest,
    history: history.slice(0, 40),
  };
  if (due_date !== undefined) {
    patch.due_date = cleanNullableDate(due_date);
  }
  if (data.status === "publicado") {
    patch.published_at = new Date().toISOString();
  }

  const updated = await dbUpdate(
    ctx.userId,
    "content_items",
    { id, workspace_id: ctx.workspaceId },
    patch
  );

  if (platforms && platforms.length > 0) {
    await dbDelete(ctx.userId, "content_platforms", {
      content_item_id: id,
      workspace_id: ctx.workspaceId,
    });
    for (const plat of Array.from(new Set(platforms))) {
      await dbInsert(ctx.userId, "content_platforms", {
        workspace_id: ctx.workspaceId,
        content_item_id: id,
        platform: plat,
        format: data.format || existing.format,
        status: data.status === "publicado" ? "publicado" : "planejado",
      });
    }
  }

  return jsonOk({ ...updated, ...(platforms ? { platforms } : {}) });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const deleted = await dbDelete(ctx.userId, "content_items", {
    id,
    workspace_id: ctx.workspaceId,
  });
  if (!deleted) return jsonError("Conteúdo não encontrado.", 404);

  await recordAuditLog({
    userId: ctx.userId,
    workspaceId: ctx.workspaceId,
    action: "content.deleted",
    entityType: "content_item",
    entityId: id,
  });

  return jsonOk({ deleted: true });
}
