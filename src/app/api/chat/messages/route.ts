import { dbInsert, dbSelectOne, dbUpdate } from "@/lib/db/adapter";
import { createNotification } from "@/lib/audit";
import {
  jsonError,
  jsonOk,
  parseJsonBody,
  requireApprovedApiAuth,
} from "@/lib/http";
import { sendMessageSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const { data, errorResponse: bodyErr } = await parseJsonBody(
    request,
    sendMessageSchema
  );
  if (bodyErr) return bodyErr;

  let conversation: {
    id: string;
    creator_user_id: string;
    workspace_id: string;
    unread_by_creator: number;
    unread_by_admin: number;
  } | null = null;

  if (ctx.isSuperAdmin) {
    if (!data.conversation_id) {
      return jsonError("conversation_id é obrigatório para o Super Admin.", 400);
    }
    conversation = await dbSelectOne(ctx.userId, "conversations", {
      id: data.conversation_id,
    });
  } else {
    conversation = await dbSelectOne(ctx.userId, "conversations", {
      creator_user_id: ctx.userId,
    });
    if (
      data.conversation_id &&
      conversation &&
      data.conversation_id !== conversation.id
    ) {
      return jsonError(
        "Acesso negado: você só pode enviar mensagens na sua própria conversa.",
        403
      );
    }
  }

  if (!conversation) {
    return jsonError("Conversa não encontrada.", 404);
  }

  const nowIso = new Date().toISOString();
  const senderRole = ctx.isSuperAdmin ? "super_admin" : "creator";
  const recipientId = ctx.isSuperAdmin ? conversation.creator_user_id : null;

  const message = await dbInsert<{ id: string }>(ctx.userId, "messages", {
    conversation_id: conversation.id,
    sender_id: ctx.userId,
    recipient_id: recipientId,
    sender_role: senderRole,
    body: data.body,
    category: data.category,
    delivery_status: "entregue",
    delivered_at: nowIso,
  });

  // Vincula anexos já enviados com segurança em /api/files
  const linkedAttachments = [];
  for (const fileId of data.attachment_file_ids) {
    const fileRow = await dbSelectOne<{
      id: string;
      file_name: string;
      mime_type: string;
      size_bytes: number;
      storage_path: string;
    }>(ctx.userId, "files", { id: fileId });

    if (fileRow) {
      const att = await dbInsert(ctx.userId, "message_attachments", {
        message_id: message.id,
        conversation_id: conversation.id,
        file_id: fileRow.id,
        file_name: fileRow.file_name,
        mime_type: fileRow.mime_type,
        size_bytes: fileRow.size_bytes,
        storage_path: fileRow.storage_path,
        uploaded_by: ctx.userId,
      });
      linkedAttachments.push(att);
    }
  }

  // Atualiza resumo e contadores da conversa
  await dbUpdate(
    ctx.userId,
    "conversations",
    { id: conversation.id },
    {
      last_message_at: nowIso,
      last_message_preview: data.body.slice(0, 140),
      status: ctx.isSuperAdmin ? "aberta" : "aguardando_resposta",
      ...(ctx.isSuperAdmin
        ? { unread_by_creator: Number(conversation.unread_by_creator || 0) + 1 }
        : { unread_by_admin: Number(conversation.unread_by_admin || 0) + 1 }),
    }
  );

  // Notificação interna para a criadora quando o Super Admin responder
  if (ctx.isSuperAdmin) {
    await createNotification({
      userId: conversation.creator_user_id,
      workspaceId: conversation.workspace_id,
      type: "chat",
      title: "Nova mensagem da Administração CreatorFlow",
      body: data.body.slice(0, 120),
      link: "/chat",
    });
  }

  return jsonOk({ ...message, attachments: linkedAttachments }, 201);
}
