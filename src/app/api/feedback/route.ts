import { dbInsert, dbSelect } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import {
  jsonError,
  jsonOk,
  parseJsonBody,
  requireApprovedApiAuth,
} from "@/lib/http";
import { createFeedbackSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const [items, updates] = await Promise.all([
    dbSelect<Record<string, unknown>>(ctx.userId, "feedback", {
      ...(ctx.isSuperAdmin ? {} : { eq: { workspace_id: ctx.workspaceId } }),
      orderBy: { column: "created_at", ascending: false },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "feedback_updates", {
      orderBy: { column: "created_at", ascending: true },
    }),
  ]);

  let profileMap = new Map<string, Record<string, unknown>>();
  if (ctx.isSuperAdmin) {
    const profiles = await dbSelect<Record<string, unknown>>(ctx.userId, "profiles");
    profileMap = new Map(profiles.map((p) => [String(p.id), p]));
  }

  const enriched = items.map((f) => ({
    ...f,
    creator_name: ctx.isSuperAdmin
      ? String(
          profileMap.get(String(f.user_id))?.professional_name ||
            profileMap.get(String(f.user_id))?.full_name ||
            "Criadora"
        )
      : ctx.profile.display_name || ctx.profile.full_name,
    updates: updates.filter((u) => u.feedback_id === f.id),
  }));

  return jsonOk(enriched);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    createFeedbackSchema
  );
  if (bodyErr) return bodyErr;

  try {
    const created = await dbInsert<{ id: string }>(ctx.userId, "feedback", {
      workspace_id: ctx.workspaceId,
      user_id: ctx.userId,
      title: data.title,
      description: data.description,
      category: data.category,
      suggested_priority: data.suggested_priority,
      status: "recebido",
    });

    const initialUpdate = await dbInsert(ctx.userId, "feedback_updates", {
      feedback_id: created.id,
      author_id: ctx.userId,
      author_role: ctx.isSuperAdmin ? "super_admin" : "creator",
      previous_status: "",
      new_status: "recebido",
      note: "Feedback registrado pela criadora.",
    });

    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
      action: "feedback.created",
      entityType: "feedback",
      entityId: created.id,
      metadata: { category: data.category, priority: data.suggested_priority },
    });

    return jsonOk({ ...created, updates: [initialUpdate] }, 201);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao registrar feedback.",
      500
    );
  }
}
