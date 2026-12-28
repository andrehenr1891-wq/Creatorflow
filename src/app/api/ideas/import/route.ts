import { dbInsert } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, parseJsonBody, requireApprovedApiAuth } from "@/lib/http";
import { batchImportIdeasSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    batchImportIdeasSchema
  );
  if (bodyErr) return bodyErr;

  const lines = data.rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter((line) => line.length >= 2)
    .slice(0, 50);

  if (lines.length === 0) {
    return jsonError("Nenhuma linha válida encontrada para importar.", 400);
  }

  const created = [];
  for (const title of lines) {
    const idea = await dbInsert(ctx.userId, "ideas", {
      workspace_id: ctx.workspaceId,
      created_by: ctx.userId,
      title: title.slice(0, 180),
      description: "",
      category: data.category,
      platform: data.platform,
      format: data.format,
      tags: ["importada"],
      status: "captured",
    });
    created.push(idea);
  }

  await recordAuditLog({
    userId: ctx.userId,
    workspaceId: ctx.workspaceId,
    action: "idea.batch_imported",
    entityType: "idea",
    metadata: { count: created.length },
  });

  return jsonOk({ count: created.length, items: created }, 201);
}
