import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { getAuthContext, type AuthContext } from "@/lib/auth/session";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    { ok: false, error: message, ...(details ? { details } : {}) },
    { status }
  );
}

/**
 * Autenticação básica (permite consultar própria solicitação ou logout mesmo antes da aprovação).
 */
export async function requireApiAuth(): Promise<
  { ctx: AuthContext; errorResponse: null } | { ctx: null; errorResponse: NextResponse }
> {
  const ctx = await getAuthContext();
  if (!ctx) {
    return {
      ctx: null,
      errorResponse: jsonError(
        "Sessão expirada ou não autenticada. Faça login novamente.",
        401
      ),
    };
  }
  return { ctx, errorResponse: null };
}

/**
 * Exige conta APROVADA (ou Super Admin). Bloqueia no servidor qualquer acesso
 * operacional, chat ou feedback por criadoras pendentes ou rejeitadas.
 */
export async function requireApprovedApiAuth(): Promise<
  { ctx: AuthContext; errorResponse: null } | { ctx: null; errorResponse: NextResponse }
> {
  const { ctx, errorResponse } = await requireApiAuth();
  if (errorResponse) return { ctx: null, errorResponse };

  if (!ctx.isApproved) {
    return {
      ctx: null,
      errorResponse: jsonError(
        "Sua conta ainda aguarda aprovação administrativa para acessar este recurso.",
        403
      ),
    };
  }
  return { ctx, errorResponse: null };
}

/**
 * Exige papel exclusivo de Super Admin (validado no servidor + RLS).
 */
export async function requireSuperAdminApiAuth(): Promise<
  { ctx: AuthContext; errorResponse: null } | { ctx: null; errorResponse: NextResponse }
> {
  const { ctx, errorResponse } = await requireApiAuth();
  if (errorResponse) return { ctx: null, errorResponse };

  if (!ctx.isSuperAdmin) {
    return {
      ctx: null,
      errorResponse: jsonError(
        "Acesso restrito à administração da plataforma (Super Admin).",
        403
      ),
    };
  }
  return { ctx, errorResponse: null };
}

export async function parseJsonBody<T>(
  request: Request,
  schema: ZodType<T>
): Promise<{ data: T; errorResponse: null } | { data: null; errorResponse: NextResponse }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return {
      data: null,
      errorResponse: jsonError("Corpo JSON inválido.", 400),
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      data: null,
      errorResponse: jsonError(
        firstIssue?.message || "Dados inválidos. Verifique os campos preenchidos.",
        400,
        parsed.error.flatten().fieldErrors
      ),
    };
  }

  return { data: parsed.data, errorResponse: null };
}

export function cleanNullableDate(value: string | null | undefined): string | null {
  if (!value || value.trim() === "") return null;
  return value.trim();
}
