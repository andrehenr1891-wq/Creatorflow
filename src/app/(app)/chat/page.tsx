import { requireApprovedCreator } from "@/lib/auth/session";
import { dbInsert, dbSelectOne } from "@/lib/db/adapter";
import { ChatClient } from "@/components/modules/chat-client";

export default async function CreatorChatPage() {
  const ctx = await requireApprovedCreator();

  let conversation = await dbSelectOne<Record<string, unknown>>(
    ctx.userId,
    "conversations",
    { creator_user_id: ctx.userId }
  );

  if (!conversation) {
    conversation = await dbInsert<Record<string, unknown>>(
      ctx.userId,
      "conversations",
      {
        creator_user_id: ctx.userId,
        workspace_id: ctx.workspaceId,
        status: "aberta",
        last_message_preview: "Conversa iniciada com a administração.",
        unread_by_creator: 0,
        unread_by_admin: 0,
      }
    );
  }

  return (
    <ChatClient
      mode="creator"
      initialConversations={[
        {
          id: String(conversation.id),
          creator_user_id: String(conversation.creator_user_id),
          status: String(conversation.status || "aberta"),
          last_message_at: String(conversation.last_message_at),
          last_message_preview: String(conversation.last_message_preview || ""),
          unread_by_creator: Number(conversation.unread_by_creator || 0),
          unread_by_admin: Number(conversation.unread_by_admin || 0),
        },
      ]}
    />
  );
}
