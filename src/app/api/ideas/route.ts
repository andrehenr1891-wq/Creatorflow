import { dbInsert, dbSelect } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, parseJsonBody, requireApprovedApiAuth } from "@/lib/http";
import { ideaSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const ideas = await dbSelect(ctx.userId, "ideas", {
    eq: { workspace_id: ctx.workspaceId },
    orderBy: { column: "created_at", ascending: false },
  });
  return jsonOk(ideas);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(request, ideaSchema);
  if (bodyErr) return bodyErr;

  try {
    const idea = await dbInsert<{ id: string; title: string }>(ctx.userId, "ideas", {
      workspace_id: ctx.workspaceId,
      created_by: ctx.userId,
      title: data.title,
      description: data.description,
      category: data.category,
      platform: data.platform,
      format: data.format,
      tags: data.tags,
      references_links: data.references_links,
      status: data.status,
    });

    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
      action: "idea.created",
      entityType: "idea",
      entityId: idea.id,
      metadata: { title: idea.title },
    });

    return jsonOk(idea, 201);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Erro ao salvar ideia.", 500);
  }
}
