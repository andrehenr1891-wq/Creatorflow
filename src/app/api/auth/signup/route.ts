import { signUpAccount } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, parseJsonBody } from "@/lib/http";
import { signUpSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const { data, errorResponse } = await parseJsonBody(request, signUpSchema);
  if (errorResponse) return errorResponse;

  try {
    const account = await signUpAccount({
      email: data.email,
      password: data.password,
      fullName: data.fullName,
    });

    await recordAuditLog({
      userId: account.userId,
      workspaceId: null,
      action: "auth.signup",
      entityType: "user",
      entityId: account.userId,
      metadata: { lgpd_accepted: true },
    });

    return jsonOk(
      { userId: account.userId, email: account.email, redirectTo: "/onboarding" },
      201
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao criar conta.";
    return jsonError(message, 400);
  }
}
