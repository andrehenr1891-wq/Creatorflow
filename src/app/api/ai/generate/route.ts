import { dbInsert, dbSelect, dbSelectOne } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, parseJsonBody, requireApprovedApiAuth } from "@/lib/http";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { aiGenerateSchema } from "@/lib/validation/schemas";
import {
  runContextualAssistant,
  type CommunicationProfileData,
} from "@/lib/ai/assistant";

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  // Rate limiting por usuária (proteção de custos e abuso)
  const rl = checkRateLimit({
    key: `ai:${ctx.userId}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return jsonError(
      `Limite de requisições atingido. Aguarde ${rl.retryAfterSeconds}s antes de tentar novamente.`,
      429
    );
  }

  // Bloqueio LGPD: exige consentimento explícito para uso de dados pela IA
  if (!ctx.profile.ai_data_consent) {
    return jsonError(
      "Ative o consentimento de uso de dados pela Assistente IA antes de gerar sugestões contextualizadas (LGPD).",
      403
    );
  }

  // Controle de cota mensal de IA por plano (Seção 13)
  const monthlyLimit = ctx.plan?.aiMonthlyLimit ?? 80;
  if (!ctx.isSuperAdmin && monthlyLimit > 0) {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const existingUses = await dbSelect<{ created_at: string }>(
      ctx.userId,
      "ai_interactions",
      { eq: { workspace_id: ctx.workspaceId } }
    );
    const usedThisMonth = existingUses.filter(
      (i) => new Date(i.created_at).getTime() >= monthStart.getTime()
    ).length;

    if (usedThisMonth >= monthlyLimit) {
      return jsonError(
        `Você atingiu o limite mensal de ${monthlyLimit} interações de IA do seu plano (${ctx.plan?.name || "atual"}).`,
        429
      );
    }
  }

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    aiGenerateSchema
  );
  if (bodyErr) return bodyErr;

  const [prefs, commProfile, ideas, contentItems, tasks, demands, published, financials] =
    await Promise.all([
      dbSelectOne<Record<string, unknown>>(ctx.userId, "creator_preferences", {
        workspace_id: ctx.workspaceId,
      }),
      dbSelectOne<Record<string, unknown>>(ctx.userId, "communication_profiles", {
        workspace_id: ctx.workspaceId,
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "ideas", {
        eq: { workspace_id: ctx.workspaceId },
        limit: 20,
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "content_items", {
        eq: { workspace_id: ctx.workspaceId },
        limit: 25,
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "production_tasks", {
        eq: { workspace_id: ctx.workspaceId },
        limit: 30,
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "demands", {
        eq: { workspace_id: ctx.workspaceId },
        limit: 20,
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "published_content", {
        eq: { workspace_id: ctx.workspaceId },
        orderBy: { column: "published_at", ascending: false },
        limit: 10,
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "financial_transactions", {
        eq: { workspace_id: ctx.workspaceId },
        limit: 20,
      }),
    ]);

  const cp: CommunicationProfileData = {
    tone_of_voice: String(commProfile?.tone_of_voice || "Autêntico, acolhedor e direto"),
    writing_style: String(commProfile?.writing_style || "Frases claras e naturais"),
    habitual_expressions: (commProfile?.habitual_expressions as string[]) || [],
    communication_preferences: String(commProfile?.communication_preferences || ""),
    preferred_words: (commProfile?.preferred_words as string[]) || [],
    avoided_words: (commProfile?.avoided_words as string[]) || [],
    audience_relationship_style: String(
      commProfile?.audience_relationship_style || "Próximo e conversacional"
    ),
    approved_examples:
      (commProfile?.approved_examples as Array<{
        title: string;
        text: string;
        platform?: string;
      }>) || [],
    ai_enabled: commProfile?.ai_enabled !== false,
  };

  if (!cp.ai_enabled) {
    return jsonError("A Assistente IA está desativada nas suas preferências.", 403);
  }

  const result = await runContextualAssistant({
    action: data.action_type,
    promptInput: data.prompt_input,
    context: {
      creatorName: ctx.profile.display_name || ctx.profile.full_name || "Criadora",
      niche: ctx.profile.niche || "",
      platforms: (prefs?.platforms as string[]) || ["instagram"],
      weeklyTarget: Number(prefs?.weekly_content_target) || 4,
      categories: (prefs?.custom_categories as string[]) || [],
      communicationProfile: cp,
      ideas: ideas.map((i) => ({
        title: String(i.title),
        platform: String(i.platform),
        status: String(i.status),
        category: String(i.category || ""),
      })),
      contentItems: contentItems.map((c) => ({
        title: String(c.title),
        status: String(c.status),
        primary_platform: String(c.primary_platform),
        due_date: c.due_date ? String(c.due_date) : null,
      })),
      tasks: tasks.map((t) => ({
        title: String(t.title),
        status: String(t.status),
        priority: String(t.priority),
        due_date: t.due_date ? String(t.due_date) : null,
      })),
      demands: demands.map((d) => ({
        title: String(d.title),
        contact_name: String(d.contact_name),
        category: String(d.category),
        priority: String(d.priority),
        status: String(d.status),
        due_date: d.due_date ? String(d.due_date) : null,
      })),
      published: published.map((p) => ({
        title: String(p.title),
        platform: String(p.platform),
        published_at: String(p.published_at),
      })),
      financialPending: financials.map((f) => ({
        description: String(f.description),
        amount: Number(f.amount || 0),
        due_date: String(f.due_date),
        status: String(f.status),
      })),
    },
  });

  const interaction = await dbInsert<{ id: string }>(ctx.userId, "ai_interactions", {
    workspace_id: ctx.workspaceId,
    user_id: ctx.userId,
    action_type: data.action_type,
    prompt_input: data.prompt_input,
    context_summary: result.contextSummary,
    response_output: result.output,
  });

  await recordAuditLog({
    userId: ctx.userId,
    workspaceId: ctx.workspaceId,
    action: "ai.generated",
    entityType: "ai_interaction",
    entityId: interaction.id,
    metadata: { action_type: data.action_type, engine: result.engine },
  });

  return jsonOk(
    {
      interaction,
      engine: result.engine,
      detectedAvoidedWords: result.detectedAvoidedWords,
    },
    201
  );
}
