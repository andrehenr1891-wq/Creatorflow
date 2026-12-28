import { dbUpdate } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, parseJsonBody, requireApiAuth } from "@/lib/http";
import { settingsProfileSchema } from "@/lib/validation/schemas";

export async function PATCH(request: Request) {
  const { ctx, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    settingsProfileSchema
  );
  if (bodyErr) return bodyErr;

  try {
    const profilePatch: Record<string, unknown> = {
      full_name: data.full_name,
      display_name: data.display_name,
      bio: data.bio,
      niche: data.niche,
      timezone: data.timezone,
    };
    if (data.ai_data_consent !== undefined) {
      profilePatch.ai_data_consent = data.ai_data_consent;
      profilePatch.ai_consent_at = data.ai_data_consent
        ? new Date().toISOString()
        : null;
    }
    if (data.data_retention_days !== undefined) {
      profilePatch.data_retention_days = data.data_retention_days;
    }

    await dbUpdate(ctx.userId, "profiles", { id: ctx.userId }, profilePatch);

    if (data.workspace_name) {
      await dbUpdate(
        ctx.userId,
        "workspaces",
        { id: ctx.workspaceId },
        { name: data.workspace_name }
      );
    }

    if (data.custom_categories || data.notification_settings) {
      await dbUpdate(
        ctx.userId,
        "creator_preferences",
        { workspace_id: ctx.workspaceId },
        {
          ...(data.custom_categories ? { custom_categories: data.custom_categories } : {}),
          ...(data.notification_settings
            ? { notification_settings: data.notification_settings }
            : {}),
        }
      );
    }

    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
      action: "settings.updated",
      entityType: "profile",
      entityId: ctx.userId,
    });

    return jsonOk({ saved: true });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao salvar configurações.",
      500
    );
  }
}
