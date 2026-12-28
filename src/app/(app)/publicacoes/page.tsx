import { requireAuthContext } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { PublicationsClient } from "@/components/modules/publications-client";

export default async function PublicacoesPage() {
  const ctx = await requireAuthContext();

  const [published, metrics, partnerships] = await Promise.all([
    dbSelect<Record<string, unknown>>(ctx.userId, "published_content", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "published_at", ascending: false },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "content_metrics", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "recorded_at", ascending: false },
    }),
    dbSelect<{ id: string; title: string }>(ctx.userId, "partnerships", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "updated_at", ascending: false },
    }),
  ]);

  const enriched = published.map((pub) => ({
    ...pub,
    metrics: metrics.filter((m) => m.published_content_id === pub.id),
  }));

  return (
    <PublicationsClient
      initialPublished={enriched}
      partnerships={partnerships}
    />
  );
}
