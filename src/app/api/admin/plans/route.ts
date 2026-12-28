import { dbInsert, dbSelect, dbUpdate } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import {
  jsonError,
  jsonOk,
  parseJsonBody,
  requireSuperAdminApiAuth,
} from "@/lib/http";
import { adminPlanSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const plans = await dbSelect(ctx.userId, "plans", {
    orderBy: { column: "price_brl", ascending: true },
  });
  return jsonOk(plans);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    adminPlanSchema
  );
  if (bodyErr) return bodyErr;

  try {
    const created = await dbInsert<{ id: string }>(ctx.userId, "plans", {
      ...data,
      partnership_duration_days: data.partnership_duration_days ?? null,
    });
    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: null,
      action: "admin.plan_created",
      entityType: "plan",
      entityId: created.id,
      metadata: { code: data.code, name: data.name },
    });
    return jsonOk(created, 201);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Erro ao criar plano.", 400);
  }
}

export async function PATCH(request: Request) {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!raw || typeof raw.id !== "string") return jsonError("ID do plano obrigatório.", 400);

  const parsed = adminPlanSchema.partial().safeParse(raw);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Dados inválidos.", 400);
  }

  const updated = await dbUpdate(ctx.userId, "plans", { id: raw.id }, parsed.data);
  if (!updated) return jsonError("Plano não encontrado.", 404);

  await recordAuditLog({
    userId: ctx.userId,
    workspaceId: null,
    action: "admin.plan_updated",
    entityType: "plan",
    entityId: raw.id,
  });

  return jsonOk(updated);
}
