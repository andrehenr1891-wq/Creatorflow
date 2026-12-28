import { requireSuperAdmin } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { ChatClient } from "@/components/modules/chat-client";

export default async function AdminChatPage() {
  const ctx = await requireSuperAdmin();

  const [conversations, profiles, users] = await Promise.all([
    dbSelect<Record<string, unknown>>(ctx.userId, "conversations", {
      orderBy: { column: "last_message_at", ascending: false },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "profiles"),
    dbSelect<Record<string, unknown>>(ctx.userId, "users"),
  ]);

  const profileMap = new Map(profiles.map((p) => [String(p.id), p]));
  const userMap = new Map(users.map((u) => [String(u.id), u]));

  const items = conversations.map((c) => {
    const uid = String(c.creator_user_id);
    const prof = profileMap.get(uid);
    const usr = userMap.get(uid);
    return {
      id: String(c.id),
      creator_user_id: uid,
      status: String(c.status || "aberta"),
      last_message_at: String(c.last_message_at),
      last_message_preview: String(c.last_message_preview || ""),
      unread_by_creator: Number(c.unread_by_creator || 0),
      unread_by_admin: Number(c.unread_by_admin || 0),
      creator_name: String(
        prof?.professional_name || prof?.full_name || usr?.email || "Criadora"
      ),
      creator_email: String(usr?.email || ""),
    };
  });

  return <ChatClient mode="super_admin" initialConversations={items} />;
}
