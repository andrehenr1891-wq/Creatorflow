import { dbSelectOne, dbUpdate } from "@/lib/db/adapter";
import { jsonError, jsonOk, parseJsonBody, requireApprovedApiAuth } from "@/lib/http";
import { aiFeedbackSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    aiFeedbackSchema
  );
  if (bodyErr) return bodyErr;

  const updated = await dbUpdate(
    ctx.userId,
    "ai_interactions",
    { id, workspace_id: ctx.workspaceId },
    {
      represents_creator_voice: data.represents_creator_voice,
      feedback_note: data.feedback_note,
      corrected_output: data.corrected_output,
    }
  );

  if (!updated) return jsonError("Interação não encontrada.", 404);

  // Se a criadora corrigiu o texto e quis salvar como exemplo aprovado de sua voz:
  if (data.add_to_approved_examples && data.corrected_output.trim().length >= 5) {
    const profile = await dbSelectOne<{
      approved_examples: Array<{ title: string; text: string; platform?: string }>;
    }>(ctx.userId, "communication_profiles", { workspace_id: ctx.workspaceId });

    const currentExamples = Array.isArray(profile?.approved_examples)
      ? profile.approved_examples
      : [];

    const nextExamples = [
      {
        title: `Ajuste aprovado (${new Date().toLocaleDateString("pt-BR")})`,
        text: data.corrected_output.trim().slice(0, 2000),
        platform: "geral",
      },
      ...currentExamples,
    ].slice(0, 20);

    await dbUpdate(
      ctx.userId,
      "communication_profiles",
      { workspace_id: ctx.workspaceId },
      { approved_examples: nextExamples }
    );
  }

  return jsonOk(updated);
}
