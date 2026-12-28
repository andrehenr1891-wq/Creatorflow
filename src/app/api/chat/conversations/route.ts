import { dbInsert, dbSelect, dbSelectOne } from "@/lib/db/adapter";
import { jsonOk, requireApprovedApiAuth } from "@/lib/http";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  if (ctx.isSuperAdmin) {
    const [conversations, profiles, users] = await Promise.all([
      dbSelect<Record<string, unknown>>(ctx.userId, "conversations", {
        orderBy: { column: "last_message_at", ascending: false },
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "profiles"),
      dbSelect<Record<string, unknown>>(ctx.userId, "users"),
    ]);

    const profileMap = new Map(profiles.map((p) => [String(p.id), p]));
    const userMap = new Map(users.map((u) => [String(u.id), u]));

    const enriched = conversations.map((c) => {
      const uid = String(c.creator_user_id);
      const prof = profileMap.get(uid);
      const usr = userMap.get(uid);
      return {
        ...c,
        creator_name: String(
          prof?.professional_name || prof?.full_name || usr?.email || "Criadora"
        ),
        creator_email: String(usr?.email || ""),
      };
    });

    return jsonOk(enriched);
  }

  // Criadora aprovada: vê EXCLUSIVAMENTE a própria conversa privada
  let own = await dbSelectOne<Record<string, unknown>>(ctx.userId, "conversations", {
    creator_user_id: ctx.userId,
  });

  if (!own) {
    own = await dbInsert<Record<string, unknown>>(ctx.userId, "conversations", {
      creator_user_id: ctx.userId,
      workspace_id: ctx.workspaceId,
      status: "aberta",
      last_message_preview: "Conversa iniciada com a administração.",
      unread_by_creator: 0,
      unread_by_admin: 0,
    });
    await dbInsert(ctx.userId, "conversation_participants", {
      conversation_id: String(own.id),
      user_id: ctx.userId,
      role: "creator",
    });
  }

  return jsonOk([own]);
}
