import { dbSelectOne, dbUpdate } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, parseJsonBody, requireApprovedApiAuth } from "@/lib/http";
import { onboardingSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const preferences = await dbSelectOne(ctx.userId, "creator_preferences", {
    workspace_id: ctx.workspaceId,
  });

  return jsonOk({
    profile: ctx.profile,
    preferences,
  });
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyError } = await parseJsonBody(
    request,
    onboardingSchema
  );
  if (bodyError) return bodyError;

  try {
    const derivedCategories =
      data.custom_categories && data.custom_categories.length > 0
        ? data.custom_categories
        : Array.from(
            new Set([
              ...data.content_types.slice(0, 4),
              "Educativo",
              "Bastidores",
              "Publi",
            ])
          );

    const updatedPrefs = await dbUpdate(
      ctx.userId,
      "creator_preferences",
      { workspace_id: ctx.workspaceId },
      {
        content_types: data.content_types,
        platforms: data.platforms,
        posting_frequency: data.posting_frequency,
        weekly_content_target: data.weekly_content_target,
        idea_organization_method: data.idea_organization_method,
        production_workflow_style: data.production_workflow_style,
        demand_intake_channels: data.demand_intake_channels,
        partnership_management_style: data.partnership_management_style,
        main_operational_challenges: data.main_operational_challenges,
        professional_goals: data.professional_goals,
        custom_categories: derivedCategories,
        ...(data.baseline_metrics ? { baseline_metrics: data.baseline_metrics } : {}),
      }
    );

    await dbUpdate(
      ctx.userId,
      "profiles",
      { id: ctx.userId },
      {
        niche: data.niche || ctx.profile.niche,
        onboarding_completed: true,
      }
    );

    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
      action: "onboarding.completed",
      entityType: "creator_preferences",
      entityId: ctx.workspaceId,
      metadata: {
        platforms: data.platforms,
        weekly_content_target: data.weekly_content_target,
      },
    });

    return jsonOk({ preferences: updatedPrefs, redirectTo: "/dashboard" });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao salvar onboarding.",
      500
    );
  }
}
