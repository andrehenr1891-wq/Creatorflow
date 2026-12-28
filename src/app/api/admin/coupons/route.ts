import { dbInsert, dbSelect, dbUpdate } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, requireSuperAdminApiAuth } from "@/lib/http";

export async function GET() {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const coupons = await dbSelect(ctx.userId, "coupons", {
    orderBy: { column: "created_at", ascending: false },
  });
  return jsonOk(coupons);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const body = (await request.json().catch(() => ({}))) as {
    code?: string;
    description?: string;
    discount_percent?: number;
    max_redemptions?: number | null;
  };

  const code = (body.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (code.length < 3) {
    return jsonError("Código do cupom deve ter ao menos 3 caracteres.", 400);
  }

  const percent = Number(body.discount_percent || 0);
  if (percent < 1 || percent > 100) {
    return jsonError("Desconto percentual deve estar entre 1% e 100%.", 400);
  }

  try {
    const created = await dbInsert<{ id: string }>(ctx.userId, "coupons", {
      code,
      description: body.description?.trim() || "",
      discount_percent: percent,
      max_redemptions: body.max_redemptions || null,
      is_active: true,
      created_by: ctx.userId,
    });
    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: null,
      action: "admin.coupon_created",
      entityType: "coupon",
      entityId: created.id,
      metadata: { code, percent },
    });
    return jsonOk(created, 201);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Erro ao criar cupom.", 400);
  }
}

export async function PATCH(request: Request) {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    is_active?: boolean;
  };
  if (!body.id || typeof body.is_active !== "boolean") {
    return jsonError("ID e status obrigatórios.", 400);
  }

  const updated = await dbUpdate(
    ctx.userId,
    "coupons",
    { id: body.id },
    { is_active: body.is_active }
  );
  return jsonOk(updated);
}
