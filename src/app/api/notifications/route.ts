import { dbSelect, dbUpdate } from "@/lib/db/adapter";
import { jsonOk, requireApiAuth } from "@/lib/http";

export async function GET() {
  const { ctx, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const items = await dbSelect(ctx.userId, "notifications", {
    eq: { workspace_id: ctx.workspaceId, user_id: ctx.userId },
    orderBy: { column: "created_at", ascending: false },
    limit: 30,
  });
  return jsonOk(items);
}

export async function PATCH(request: Request) {
  const { ctx, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    markAll?: boolean;
  };

  if (body.markAll) {
    const unread = await dbSelect<{ id: string }>(ctx.userId, "notifications", {
      eq: { workspace_id: ctx.workspaceId, user_id: ctx.userId, is_read: false },
    });
    for (const item of unread) {
      await dbUpdate(
        ctx.userId,
        "notifications",
        { id: item.id, user_id: ctx.userId },
        { is_read: true, read_at: new Date().toISOString() }
      );
    }
    return jsonOk({ updated: unread.length });
  }

  if (body.id) {
    await dbUpdate(
      ctx.userId,
      "notifications",
      { id: body.id, user_id: ctx.userId },
      { is_read: true, read_at: new Date().toISOString() }
    );
  }
  return jsonOk({ updated: 1 });
}
