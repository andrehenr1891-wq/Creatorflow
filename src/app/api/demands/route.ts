import { dbInsert, dbSelect } from "@/lib/db/adapter";
import { createNotification, recordAuditLog } from "@/lib/audit";
import {
  cleanNullableDate,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireApprovedApiAuth,
} from "@/lib/http";
import { demandSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const demands = await dbSelect(ctx.userId, "demands", {
    eq: { workspace_id: ctx.workspaceId },
    orderBy: { column: "created_at", ascending: false },
  });
  return jsonOk(demands);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(request, demandSchema);
  if (bodyErr) return bodyErr;

  try {
    const demand = await dbInsert<{ id: string; title: string }>(ctx.userId, "demands", {
      workspace_id: ctx.workspaceId,
      created_by: ctx.userId,
      contact_name: data.contact_name,
      contact_email: data.contact_email,
      title: data.title,
      description: data.description,
      category: data.category,
      custom_category: data.custom_category,
      priority: data.priority,
      received_at: data.received_at || new Date().toISOString().slice(0, 10),
      due_date: cleanNullableDate(data.due_date),
      status: data.status,
      notes: data.notes,
      history: [
        {
          at: new Date().toISOString(),
          by: ctx.profile.display_name || ctx.email,
          action: "Demanda registrada manualmente (nenhuma resposta automática enviada)",
        },
      ],
    });

    if (data.priority === "alta" || data.priority === "urgente") {
      await createNotification({
        userId: ctx.userId,
        workspaceId: ctx.workspaceId,
        type: "demanda",
        title: `Demanda ${data.priority}: ${demand.title}`,
        body: `Contato: ${data.contact_name}. Revise e responda quando estiver pronta.`,
        link: "/demandas",
      });
    }

    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
      action: "demand.created",
      entityType: "demand",
      entityId: demand.id,
      metadata: { category: data.category, priority: data.priority },
    });

    return jsonOk(demand, 201);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Erro ao criar demanda.", 500);
  }
}
