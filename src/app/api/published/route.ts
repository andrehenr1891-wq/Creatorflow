import { dbInsert, dbSelect } from "@/lib/db/adapter";
import { jsonError, jsonOk, parseJsonBody, requireApprovedApiAuth } from "@/lib/http";
import { publishedContentSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const [published, metrics] = await Promise.all([
    dbSelect<{ id: string }>(ctx.userId, "published_content", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "published_at", ascending: false },
    }),
    dbSelect<{ published_content_id: string }>(ctx.userId, "content_metrics", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "recorded_at", ascending: false },
    }),
  ]);

  const enriched = published.map((pub) => ({
    ...pub,
    metrics: metrics.filter((m) => m.published_content_id === pub.id),
  }));

  return jsonOk(enriched);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    publishedContentSchema
  );
  if (bodyErr) return bodyErr;

  try {
    const pub = await dbInsert(ctx.userId, "published_content", {
      workspace_id: ctx.workspaceId,
      created_by: ctx.userId,
      content_item_id: data.content_item_id || null,
      partnership_id: data.partnership_id || null,
      title: data.title,
      platform: data.platform,
      published_url: data.published_url,
      published_at: data.published_at
        ? new Date(data.published_at).toISOString()
        : new Date().toISOString(),
      caption: data.caption,
      hashtags: data.hashtags,
      campaign_name: data.campaign_name,
      notes: data.notes,
    });
    return jsonOk({ ...pub, metrics: [] }, 201);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao registrar publicação.",
      500
    );
  }
}
