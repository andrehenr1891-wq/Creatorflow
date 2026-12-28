import { getAuthContext, signUpAccount } from "@/lib/auth/session";
import { dbInsert, dbUpdate } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, parseJsonBody } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { signUpSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const rl = checkRateLimit({
    key: `signup:${getClientIp(request)}`,
    limit: 10,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return jsonError(
      `Muitas solicitações de cadastro. Aguarde ${rl.retryAfterSeconds}s.`,
      429
    );
  }

  const { data, errorResponse } = await parseJsonBody(request, signUpSchema);
  if (errorResponse) return errorResponse;

  try {
    const account = await signUpAccount({
      email: data.email,
      password: data.password,
      fullName: data.fullName,
      professionalName: data.professionalName || data.fullName,
    });

    const ctx = await getAuthContext();

    if (!account.isSuperAdmin) {
      // Cria obrigatoriamente a solicitação no painel administrativo (Etapa 2)
      await dbInsert(account.userId, "creator_applications", {
        user_id: account.userId,
        full_name: data.fullName,
        professional_name: data.professionalName || data.fullName,
        email: account.email,
        content_types: data.contentTypes,
        platforms: data.platforms,
        profile_links: data.profileLinks,
        followers_estimate: data.followersEstimate,
        main_challenges: data.mainChallenges,
        platform_goals: data.platformGoals,
        terms_accepted: true,
        status: "pendente",
      });

      // Pré-preenche preferências com plataformas e tipos informados no cadastro
      if (ctx && (data.platforms.length > 0 || data.contentTypes.length > 0)) {
        await dbUpdate(
          account.userId,
          "creator_preferences",
          { workspace_id: ctx.workspaceId },
          {
            ...(data.platforms.length > 0 ? { platforms: data.platforms } : {}),
            ...(data.contentTypes.length > 0
              ? { content_types: data.contentTypes }
              : {}),
          }
        );
      }
    }

    await recordAuditLog({
      userId: account.userId,
      workspaceId: ctx?.workspaceId ?? null,
      action: account.isSuperAdmin
        ? "auth.super_admin_signup"
        : "auth.creator_application_submitted",
      entityType: account.isSuperAdmin ? "user" : "creator_application",
      entityId: account.userId,
      metadata: {
        lgpd_accepted: true,
        platforms: data.platforms,
      },
    });

    return jsonOk(
      {
        userId: account.userId,
        email: account.email,
        isSuperAdmin: account.isSuperAdmin,
        redirectTo: account.isSuperAdmin ? "/admin" : "/aguardando-aprovacao",
      },
      201
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao criar conta.";
    return jsonError(message, 400);
  }
}
