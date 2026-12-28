import { dbInsert, dbSelect } from "@/lib/db/adapter";
import { createNotification } from "@/lib/audit";
import { jsonError, jsonOk, parseJsonBody, requireApprovedApiAuth } from "@/lib/http";
import { editorialCalendarSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const entries = await dbSelect(ctx.userId, "editorial_calendar", {
    eq: { workspace_id: ctx.workspaceId },
    orderBy: { column: "scheduled_date", ascending: true },
  });
  return jsonOk(entries);
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    editorialCalendarSchema
  );
  if (bodyErr) return bodyErr;

  try {
    const platforms =
      data.platforms && data.platforms.length > 0 ? data.platforms : [data.platform];

    const entry = await dbInsert<{ id: string; title: string; scheduled_date: string }>(
      ctx.userId,
      "editorial_calendar",
      {
        workspace_id: ctx.workspaceId,
        created_by: ctx.userId,
        content_item_id: data.content_item_id ?? null,
        title: data.title,
        platform: platforms[0],
        platforms,
        scheduled_date: data.scheduled_date,
        scheduled_time: data.scheduled_time,
        status: data.status,
        notes: data.notes,
      }
    );

    // Notifica se o agendamento estiver nos próximos 2 dias
    const diffDays =
      (new Date(`${data.scheduled_date}T12:00:00`).getTime() - Date.now()) /
      (1000 * 60 * 60 * 24);
    if (diffDays >= -1 && diffDays <= 2) {
      await createNotification({
        userId: ctx.userId,
        workspaceId: ctx.workspaceId,
        type: "prazo",
        title: `Publicação próxima: ${entry.title}`,
        body: `Agendado para ${data.scheduled_date} às ${data.scheduled_time}.`,
        link: "/calendario",
      });
    }

    return jsonOk(entry, 201);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao agendar no calendário.",
      500
    );
  }
}
