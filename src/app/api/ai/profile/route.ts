import { dbSelectOne, dbUpdate } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, requireApprovedApiAuth } from "@/lib/http";
import { communicationProfileSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const profile = await dbSelectOne(ctx.userId, "communication_profiles", {
    workspace_id: ctx.workspaceId,
  });

  return jsonOk({
    communicationProfile: profile,
    aiDataConsent: ctx.profile.ai_data_consent,
    aiConsentAt: ctx.profile.ai_consent_at,
  });
}

export async function PATCH(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!raw) return jsonError("Payload inválido.", 400);

  // Permite alternar apenas consentimento LGPD de IA
  if (typeof raw.ai_data_consent === "boolean" && Object.keys(raw).length === 1) {
    await dbUpdate(
      ctx.userId,
      "profiles",
      { id: ctx.userId },
      {
        ai_data_consent: raw.ai_data_consent,
        ai_consent_at: raw.ai_data_consent ? new Date().toISOString() : null,
      }
    );

    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
      action: raw.ai_data_consent ? "lgpd.ai_consent_granted" : "lgpd.ai_consent_revoked",
      entityType: "profile",
      entityId: ctx.userId,
    });

    return jsonOk({ ai_data_consent: raw.ai_data_consent });
  }

  const parsed = communicationProfileSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(
      parsed.error.issues[0]?.message || "Dados do perfil de comunicação inválidos.",
      400
    );
  }

  const updated = await dbUpdate(
    ctx.userId,
    "communication_profiles",
    { workspace_id: ctx.workspaceId },
    parsed.data
  );

  await recordAuditLog({
    userId: ctx.userId,
    workspaceId: ctx.workspaceId,
    action: "ai.communication_profile_updated",
    entityType: "communication_profile",
    entityId: ctx.workspaceId,
  });

  return jsonOk(updated);
}
