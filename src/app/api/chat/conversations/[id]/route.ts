import { dbSelect, dbSelectOne, dbUpdate } from "@/lib/db/adapter";
import {
  jsonError,
  jsonOk,
  parseJsonBody,
  requireApprovedApiAuth,
  requireSuperAdminApiAuth,
} from "@/lib/http";
import { updateConversationStatusSchema } from "@/lib/validation/schemas";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const conversation = await dbSelectOne<{
    id: string;
    creator_user_id: string;
    workspace_id: string;
    status: string;
    unread_by_creator: number;
    unread_by_admin: number;
  }>(ctx.userId, "conversations", { id });

  if (!conversation) {
    return jsonError("Conversa não encontrada ou acesso negado.", 404);
  }

  // Dupla verificação no servidor além da RLS do PostgreSQL
  if (!ctx.isSuperAdmin && conversation.creator_user_id !== ctx.userId) {
    return jsonError("Você não tem permissão para acessar esta conversa.", 403);
  }

  const [messages, attachments] = await Promise.all([
    dbSelect<{
      id: string;
      sender_id: string;
      sender_role: string;
      delivery_status: string;
    }>(ctx.userId, "messages", {
      eq: { conversation_id: id },
      orderBy: { column: "created_at", ascending: true },
    }),
    dbSelect<{ message_id: string }>(ctx.userId, "message_attachments", {
      eq: { conversation_id: id },
    }),
  ]);

  // Marca como lidas as mensagens enviadas pela outra parte
  const incomingRole = ctx.isSuperAdmin ? "creator" : "super_admin";
  const unreadIncoming = messages.filter(
    (m) => m.sender_role === incomingRole && m.delivery_status !== "lida"
  );

  const nowIso = new Date().toISOString();
  if (unreadIncoming.length > 0) {
    for (const msg of unreadIncoming) {
      await dbUpdate(
        ctx.userId,
        "messages",
        { id: msg.id, conversation_id: id },
        { delivery_status: "lida", read_at: nowIso }
      );
      msg.delivery_status = "lida";
    }
  }

  if (ctx.isSuperAdmin && conversation.unread_by_admin > 0) {
    await dbUpdate(ctx.userId, "conversations", { id }, { unread_by_admin: 0 });
  } else if (!ctx.isSuperAdmin && conversation.unread_by_creator > 0) {
    await dbUpdate(ctx.userId, "conversations", { id }, { unread_by_creator: 0 });
  }

  const enrichedMessages = messages.map((m) => ({
    ...m,
    attachments: attachments.filter((a) => a.message_id === m.id),
  }));

  return jsonOk({
    conversation,
    messages: enrichedMessages,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    updateConversationStatusSchema
  );
  if (bodyErr) return bodyErr;

  const updated = await dbUpdate(
    ctx.userId,
    "conversations",
    { id },
    { status: data.status }
  );
  if (!updated) return jsonError("Conversa não encontrada.", 404);
  return jsonOk(updated);
}
