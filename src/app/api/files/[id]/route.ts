import { dbDelete, dbSelectOne } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, requireApiAuth } from "@/lib/http";
import { removeWorkspaceFile } from "@/lib/storage/files";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const existing = await dbSelectOne<{ id: string; storage_path: string; file_name: string }>(
    ctx.userId,
    "files",
    { id, workspace_id: ctx.workspaceId }
  );

  if (!existing) {
    return jsonError("Arquivo não encontrado.", 404);
  }

  await removeWorkspaceFile(existing.storage_path);
  await dbDelete(ctx.userId, "files", { id, workspace_id: ctx.workspaceId });

  await recordAuditLog({
    userId: ctx.userId,
    workspaceId: ctx.workspaceId,
    action: "file.deleted",
    entityType: "file",
    entityId: id,
    metadata: { file_name: existing.file_name },
  });

  return jsonOk({ deleted: true });
}
