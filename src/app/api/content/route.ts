import { dbInsert, dbSelect } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import {
  cleanNullableDate,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireApprovedApiAuth,
} from "@/lib/http";
import { contentItemSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const [items, platforms, tasks] = await Promise.all([
    dbSelect<{ id: string }>(ctx.userId, "content_items", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "updated_at", ascending: false },
    }),
    dbSelect<{ content_item_id: string; platform: string }>(
      ctx.userId,
      "content_platforms",
      { eq: { workspace_id: ctx.workspaceId } }
    ),
    dbSelect<{ content_item_id: string | null }>(ctx.userId, "production_tasks", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "created_at", ascending: true },
    }),
  ]);

  const enriched = items.map((item) => ({
    ...item,
    platforms: platforms
      .filter((p) => p.content_item_id === item.id)
      .map((p) => p.platform),
    tasks: tasks.filter((t) => t.content_item_id === item.id),
  }));

  return jsonOk(enriched);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    contentItemSchema
  );
  if (bodyErr) return bodyErr;

  try {
    const nowIso = new Date().toISOString();
    const item = await dbInsert<{ id: string; title: string }>(
      ctx.userId,
      "content_items",
      {
        workspace_id: ctx.workspaceId,
        created_by: ctx.userId,
        assigned_to: ctx.userId,
        idea_id: data.idea_id ?? null,
        title: data.title,
        description: data.description,
        objective: data.objective,
        primary_platform: data.primary_platform,
        format: data.format,
        script: data.script,
        caption: data.caption,
        hashtags: data.hashtags,
        references_links: data.references_links,
        status: data.status,
        priority: data.priority,
        due_date: cleanNullableDate(data.due_date),
        history: [
          {
            at: nowIso,
            by: ctx.profile.display_name || ctx.email,
            action: `Criado na etapa "${data.status}"`,
          },
        ],
      }
    );

    const targetPlatforms =
      data.platforms && data.platforms.length > 0
        ? Array.from(new Set(data.platforms))
        : [data.primary_platform];

    for (const plat of targetPlatforms) {
      await dbInsert(ctx.userId, "content_platforms", {
        workspace_id: ctx.workspaceId,
        content_item_id: item.id,
        platform: plat,
        format: data.format,
        status: data.status === "publicado" ? "publicado" : "planejado",
      });
    }

    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
      action: "content.created",
      entityType: "content_item",
      entityId: item.id,
      metadata: { title: item.title, platforms: targetPlatforms },
    });

    return jsonOk({ ...item, platforms: targetPlatforms, tasks: [] }, 201);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao criar conteúdo.",
      500
    );
  }
}
