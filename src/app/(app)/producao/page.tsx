import { requireAuthContext } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { ProductionClient } from "@/components/modules/production-client";

export default async function ProducaoPage() {
  const ctx = await requireAuthContext();

  const [items, platforms, tasks] = await Promise.all([
    dbSelect<Record<string, unknown>>(ctx.userId, "content_items", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "updated_at", ascending: false },
    }),
    dbSelect<{ content_item_id: string; platform: string }>(
      ctx.userId,
      "content_platforms",
      { eq: { workspace_id: ctx.workspaceId } }
    ),
    dbSelect<Record<string, unknown>>(ctx.userId, "production_tasks", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "created_at", ascending: true },
    }),
  ]);

  const enriched = items.map((item) => ({
    ...item,
    platforms: platforms
      .filter((p) => p.content_item_id === item.id)
      .map((p) => p.platform),
    tasks: tasks.filter((t) => t.content_item_id === item.id),
  }));

  return (
    <ProductionClient
      initialItems={enriched}
      ownerName={ctx.profile.display_name || ctx.profile.full_name}
    />
  );
}
