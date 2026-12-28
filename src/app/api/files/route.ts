import { dbInsert, dbSelect } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, requireApiAuth } from "@/lib/http";
import { uploadWorkspaceFile, validateFileUpload } from "@/lib/storage/files";

const ALLOWED_ENTITY_TYPES = new Set([
  "idea",
  "content_item",
  "demand",
  "partnership",
  "proposal",
  "general",
]);

export async function GET(request: Request) {
  const { ctx, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const entityType = searchParams.get("entity_type") || undefined;
  const entityId = searchParams.get("entity_id") || undefined;

  const eq: Record<string, unknown> = { workspace_id: ctx.workspaceId };
  if (entityType && ALLOWED_ENTITY_TYPES.has(entityType)) {
    eq.entity_type = entityType;
  }
  if (entityId) {
    eq.entity_id = entityId;
  }

  const files = await dbSelect(ctx.userId, "files", {
    eq,
    orderBy: { column: "created_at", ascending: false },
  });
  return jsonOk(files);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const entityType = String(formData.get("entity_type") || "general");
    const entityIdRaw = formData.get("entity_id");
    const entityId = entityIdRaw ? String(entityIdRaw) : null;

    if (!ALLOWED_ENTITY_TYPES.has(entityType)) {
      return jsonError("Tipo de entidade inválido para anexo.", 400);
    }

    if (!(file instanceof File)) {
      return jsonError("Selecione um arquivo para enviar.", 400);
    }

    const validation = validateFileUpload({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!validation.ok) {
      return jsonError(validation.error, 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { storagePath } = await uploadWorkspaceFile({
      workspaceId: ctx.workspaceId,
      fileName: file.name,
      mimeType: file.type,
      buffer,
    });

    const record = await dbInsert<{ id: string }>(ctx.userId, "files", {
      workspace_id: ctx.workspaceId,
      uploaded_by: ctx.userId,
      entity_type: entityType,
      entity_id: entityId || null,
      file_name: file.name,
      mime_type: file.type,
      size_bytes: file.size,
      storage_path: storagePath,
      public_url: "",
    });

    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
      action: "file.uploaded",
      entityType: "file",
      entityId: record.id,
      metadata: { file_name: file.name, size_bytes: file.size, target: entityType },
    });

    return jsonOk(record, 201);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao enviar arquivo.",
      500
    );
  }
}
