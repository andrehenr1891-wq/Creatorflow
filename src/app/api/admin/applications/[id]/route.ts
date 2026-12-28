import { dbInsert, dbSelectOne, dbUpdate } from "@/lib/db/adapter";
import { createNotification, recordAuditLog } from "@/lib/audit";
import { sendTransactionalEmail } from "@/lib/email";
import {
  jsonError,
  jsonOk,
  parseJsonBody,
  requireSuperAdminApiAuth,
} from "@/lib/http";
import { adminReviewApplicationSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    adminReviewApplicationSchema
  );
  if (bodyErr) return bodyErr;

  const application = await dbSelectOne<{
    id: string;
    user_id: string;
    full_name: string;
    professional_name: string;
    email: string;
    status: string;
  }>(ctx.userId, "creator_applications", { id });

  if (!application) {
    return jsonError("Solicitação de cadastro não encontrada.", 404);
  }

  const membership = await dbSelectOne<{ workspace_id: string }>(
    ctx.userId,
    "workspace_members",
    { user_id: application.user_id }
  );
  const creatorWorkspaceId = membership?.workspace_id ?? null;

  const nowIso = new Date().toISOString();

  if (data.action === "em_analise") {
    const updated = await dbUpdate(
      ctx.userId,
      "creator_applications",
      { id },
      {
        status: "em_analise",
        admin_notes: data.admin_notes,
        reviewed_by: ctx.userId,
      }
    );
    await dbUpdate(
      ctx.userId,
      "profiles",
      { id: application.user_id },
      { account_status: "under_review" }
    );
    return jsonOk(updated);
  }

  if (data.action === "aguardando_informacoes") {
    const updated = await dbUpdate(
      ctx.userId,
      "creator_applications",
      { id },
      {
        status: "aguardando_informacoes",
        admin_notes: data.admin_notes,
        info_request_message:
          data.info_request_message ||
          "Por favor, compartilhe os links dos seus perfis públicos ou mais detalhes sobre seu conteúdo.",
        reviewed_by: ctx.userId,
        reviewed_at: nowIso,
      }
    );
    await dbUpdate(
      ctx.userId,
      "profiles",
      { id: application.user_id },
      { account_status: "awaiting_info" }
    );
    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: creatorWorkspaceId,
      action: "admin.application_requested_info",
      entityType: "creator_application",
      entityId: id,
    });
    return jsonOk(updated);
  }

  if (data.action === "rejeitar") {
    const updated = await dbUpdate(
      ctx.userId,
      "creator_applications",
      { id },
      {
        status: "rejeitado",
        admin_notes: data.admin_notes,
        rejection_reason:
          data.rejection_reason ||
          "No momento não conseguimos liberar sua entrada nesta turma do programa piloto.",
        allow_resubmission: data.allow_resubmission,
        reviewed_by: ctx.userId,
        reviewed_at: nowIso,
      }
    );
    await dbUpdate(
      ctx.userId,
      "profiles",
      { id: application.user_id },
      { account_status: "rejected" }
    );

    await sendTransactionalEmail({
      to: application.email,
      subject: "Atualização sobre sua solicitação no CreatorFlow",
      text: `Olá ${application.full_name},\n\nAgradecemos seu interesse no CreatorFlow. ${data.rejection_reason || "Neste momento não foi possível aprovar sua entrada nesta turma."}\n\nEquipe CreatorFlow`,
    });

    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: creatorWorkspaceId,
      action: "admin.application_rejected",
      entityType: "creator_application",
      entityId: id,
      metadata: { allow_resubmission: data.allow_resubmission },
    });

    return jsonOk(updated);
  }

  // AÇÃO: APROVAR CRIADORA (Etapa 3)
  const settings = await dbSelectOne<{
    default_partner_plan_code: string;
    welcome_chat_message: string;
  }>(ctx.userId, "platform_settings", { id: "global" });

  const planCode =
    data.plan_code || settings?.default_partner_plan_code || "partner_free";
  const plan =
    (await dbSelectOne<{
      id: string;
      name: string;
      partnership_duration_days: number | null;
    }>(ctx.userId, "plans", { code: planCode })) ||
    (await dbSelectOne<{
      id: string;
      name: string;
      partnership_duration_days: number | null;
    }>(ctx.userId, "plans", { code: "partner_free" }));

  // 1. Atualiza solicitação
  const updatedApp = await dbUpdate(
    ctx.userId,
    "creator_applications",
    { id },
    {
      status: "aprovado",
      admin_notes: data.admin_notes,
      reviewed_by: ctx.userId,
      reviewed_at: nowIso,
    }
  );

  // 2. Ativa conta e registra data de aprovação
  await dbUpdate(
    ctx.userId,
    "profiles",
    { id: application.user_id },
    {
      account_status: "approved",
      is_active: true,
      approved_at: nowIso,
      approved_by: ctx.userId,
    }
  );

  if (creatorWorkspaceId) {
    // 3. Vincula ao plano gratuito de parceria (sem cobrança automática)
    if (plan) {
      const endsAt = plan.partnership_duration_days
        ? new Date(
            Date.now() + plan.partnership_duration_days * 24 * 60 * 60 * 1000
          ).toISOString()
        : null;

      const existingSub = await dbSelectOne<{ id: string }>(
        ctx.userId,
        "subscriptions",
        { workspace_id: creatorWorkspaceId }
      );
      if (existingSub) {
        await dbUpdate(
          ctx.userId,
          "subscriptions",
          { id: existingSub.id },
          {
            plan_id: plan.id,
            status: "ativa",
            auto_billing_enabled: false,
            ends_at: endsAt,
            assigned_by: ctx.userId,
          }
        );
      } else {
        await dbInsert(ctx.userId, "subscriptions", {
          workspace_id: creatorWorkspaceId,
          user_id: application.user_id,
          plan_id: plan.id,
          status: "ativa",
          auto_billing_enabled: false,
          started_at: nowIso,
          ends_at: endsAt,
          assigned_by: ctx.userId,
          notes: "Vinculada automaticamente na aprovação do programa de parceria.",
        });
      }
    }

    // 4. Libera e inicializa a conversa privada no Chat com mensagem de boas-vindas
    let conversation = await dbSelectOne<{ id: string }>(
      ctx.userId,
      "conversations",
      { creator_user_id: application.user_id }
    );

    const welcomeBody =
      settings?.welcome_chat_message ||
      "Olá! Seja muito bem-vinda ao programa CREATORFLOW PARCEIRA. Este é o seu canal direto com a administração!";

    if (!conversation) {
      conversation = await dbInsert<{ id: string }>(ctx.userId, "conversations", {
        creator_user_id: application.user_id,
        workspace_id: creatorWorkspaceId,
        status: "aberta",
        last_message_at: nowIso,
        last_message_preview: welcomeBody.slice(0, 140),
        unread_by_creator: 1,
        unread_by_admin: 0,
      });

      await dbInsert(ctx.userId, "conversation_participants", {
        conversation_id: conversation.id,
        user_id: application.user_id,
        role: "creator",
      });
      await dbInsert(ctx.userId, "conversation_participants", {
        conversation_id: conversation.id,
        user_id: ctx.userId,
        role: "super_admin",
      });
      await dbInsert(ctx.userId, "messages", {
        conversation_id: conversation.id,
        sender_id: ctx.userId,
        recipient_id: application.user_id,
        sender_role: "super_admin",
        body: welcomeBody,
        category: "mensagem",
        delivery_status: "entregue",
      });
    }

    // 5. Cria notificação de aprovação dentro da plataforma
    await createNotification({
      userId: application.user_id,
      workspaceId: creatorWorkspaceId,
      type: "aprovacao",
      title: "Seu acesso ao CreatorFlow foi aprovado!",
      body: `Você recebeu o plano ${plan?.name || "CREATORFLOW PARCEIRA — GRATUITO"} e o chat direto com a administração já está liberado.`,
      link: "/dashboard",
    });
  }

  // 6. Envia e-mail opcional quando infraestrutura configurada
  const emailResult = await sendTransactionalEmail({
    to: application.email,
    subject: "Bem-vinda ao CreatorFlow — Cadastro aprovado!",
    text: `Olá ${application.full_name},\n\nSua solicitação foi aprovada! Você já tem acesso gratuito ao plano ${plan?.name || "CREATORFLOW PARCEIRA — GRATUITO"}, ao seu estúdio operacional e ao chat direto com a nossa equipe.\n\nAcesse sua conta para começar.\nEquipe CreatorFlow`,
  });

  await recordAuditLog({
    userId: ctx.userId,
    workspaceId: creatorWorkspaceId,
    action: "admin.application_approved",
    entityType: "creator_application",
    entityId: id,
    metadata: {
      creator_user_id: application.user_id,
      plan_code: planCode,
      email_sent: emailResult.sent,
    },
  });

  return jsonOk({
    application: updatedApp,
    planAssigned: plan?.name || planCode,
    emailSent: emailResult.sent,
  });
}
