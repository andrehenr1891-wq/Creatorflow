import { dbInsert, dbSelectOne, dbUpdate } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, requireApprovedApiAuth } from "@/lib/http";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const idea = await dbSelectOne<{
    id: string;
    title: string;
    description: string;
    platform: string;
    format: string;
    tags: string[];
    references_links: unknown;
  }>(ctx.userId, "ideas", { id, workspace_id: ctx.workspaceId });

  if (!idea) return jsonError("Ideia não encontrada.", 404);

  const nowIso = new Date().toISOString();
  const content = await dbInsert<{ id: string; title: string }>(
    ctx.userId,
    "content_items",
    {
      workspace_id: ctx.workspaceId,
      created_by: ctx.userId,
      assigned_to: ctx.userId,
      idea_id: idea.id,
      title: idea.title,
      description: idea.description || "",
      objective: "",
      primary_platform: idea.platform || "instagram",
      format: idea.format || "Reels / Vídeo Curto",
      hashtags: idea.tags || [],
      references_links: idea.references_links || [],
      status: "planejamento",
      priority: "media",
      history: [
        {
          at: nowIso,
          by: ctx.profile.display_name || ctx.email,
          action: "Projeto criado a partir do Banco de Ideias",
        },
      ],
    }
  );

  await dbInsert(ctx.userId, "content_platforms", {
    workspace_id: ctx.workspaceId,
    content_item_id: content.id,
    platform: idea.platform || "instagram",
    format: idea.format || "Reels / Vídeo Curto",
    status: "planejado",
  });

  await dbUpdate(
    ctx.userId,
    "ideas",
    { id: idea.id, workspace_id: ctx.workspaceId },
    { status: "converted", converted_content_id: content.id }
  );

  await recordAuditLog({
    userId: ctx.userId,
    workspaceId: ctx.workspaceId,
    action: "idea.converted_to_content",
    entityType: "content_item",
    entityId: content.id,
    metadata: { idea_id: idea.id },
  });

  return jsonOk({ content, ideaId: idea.id }, 201);
}
