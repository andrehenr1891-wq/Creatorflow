import { getAuthContext, signInAccount } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, parseJsonBody } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { signInSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const rl = checkRateLimit({
    key: `login:${getClientIp(request)}`,
    limit: 15,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return jsonError(
      `Muitas tentativas de login. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`,
      429
    );
  }

  const { data, errorResponse } = await parseJsonBody(request, signInSchema);
  if (errorResponse) return errorResponse;

  try {
    const account = await signInAccount({
      email: data.email,
      password: data.password,
    });

    const ctx = await getAuthContext();
    if (!ctx) {
      return jsonError(
        "Autenticação confirmada, mas seu perfil/workspace ainda não está provisionado no banco de dados. Aguarde a conclusão das migrations no Supabase ou contate o administrador.",
        503
      );
    }

    await recordAuditLog({
      userId: account.userId,
      workspaceId: ctx.workspaceId,
      action: "auth.login",
      entityType: "user",
      entityId: account.userId,
    });

    let redirectTo = "/aguardando-aprovacao";
    if (ctx.isSuperAdmin) {
      redirectTo = "/admin";
    } else if (ctx.isApproved) {
      redirectTo = ctx.profile.onboarding_completed ? "/dashboard" : "/onboarding";
    }

    return jsonOk({
      userId: account.userId,
      email: account.email,
      systemRole: ctx.systemRole,
      accountStatus: ctx.accountStatus,
      redirectTo,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "E-mail ou senha inválidos.";
    return jsonError(message, 401);
  }
}
