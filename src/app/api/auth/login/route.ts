import { getAuthContext, signInAccount } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, parseJsonBody } from "@/lib/http";
import { signInSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const { data, errorResponse } = await parseJsonBody(request, signInSchema);
  if (errorResponse) return errorResponse;

  try {
    const account = await signInAccount({
      email: data.email,
      password: data.password,
    });

    const ctx = await getAuthContext();
    await recordAuditLog({
      userId: account.userId,
      workspaceId: ctx?.workspaceId ?? null,
      action: "auth.login",
      entityType: "user",
      entityId: account.userId,
    });

    const redirectTo = ctx?.profile.onboarding_completed
      ? "/dashboard"
      : "/onboarding";

    return jsonOk({ userId: account.userId, email: account.email, redirectTo });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "E-mail ou senha inválidos.";
    return jsonError(message, 401);
  }
}
