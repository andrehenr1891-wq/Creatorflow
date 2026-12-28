import { dbInsert } from "@/lib/db/adapter";
import { jsonError, jsonOk, parseJsonBody, requireApprovedApiAuth } from "@/lib/http";
import { contentMetricSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    contentMetricSchema
  );
  if (bodyErr) return bodyErr;

  try {
    const metric = await dbInsert(ctx.userId, "content_metrics", {
      workspace_id: ctx.workspaceId,
      ...data,
    });
    return jsonOk(metric, 201);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao registrar métricas.",
      500
    );
  }
}
