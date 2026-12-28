import { dbInsert, dbSelect } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import {
  cleanNullableDate,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireApprovedApiAuth,
} from "@/lib/http";
import { partnershipSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const [partnerships, proposals, deliverables] = await Promise.all([
    dbSelect<{ id: string }>(ctx.userId, "partnerships", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "updated_at", ascending: false },
    }),
    dbSelect<{ partnership_id: string }>(ctx.userId, "proposals", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "created_at", ascending: false },
    }),
    dbSelect<{ partnership_id: string }>(ctx.userId, "deliverables", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "due_date", ascending: true },
    }),
  ]);

  const enriched = partnerships.map((p) => ({
    ...p,
    proposals: proposals.filter((pr) => pr.partnership_id === p.id),
    deliverables: deliverables.filter((d) => d.partnership_id === p.id),
  }));

  return jsonOk(enriched);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    partnershipSchema
  );
  if (bodyErr) return bodyErr;

  try {
    const partnership = await dbInsert<{ id: string; title: string }>(
      ctx.userId,
      "partnerships",
      {
        workspace_id: ctx.workspaceId,
        created_by: ctx.userId,
        title: data.title,
        brand_id: data.brand_id || null,
        contact_id: data.contact_id || null,
        demand_id: data.demand_id || null,
        stage: data.stage,
        agreed_value: data.agreed_value,
        start_date: cleanNullableDate(data.start_date),
        end_date: cleanNullableDate(data.end_date),
        contract_notes: data.contract_notes,
        notes: data.notes,
      }
    );

    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
      action: "partnership.created",
      entityType: "partnership",
      entityId: partnership.id,
      metadata: { title: partnership.title, value: data.agreed_value },
    });

    return jsonOk({ ...partnership, proposals: [], deliverables: [] }, 201);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao criar parceria.",
      500
    );
  }
}
