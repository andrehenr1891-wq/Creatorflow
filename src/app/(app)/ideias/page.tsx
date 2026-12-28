import { requireAuthContext } from "@/lib/auth/session";
import { dbSelect, dbSelectOne } from "@/lib/db/adapter";
import { IdeasClient } from "@/components/modules/ideas-client";

export default async function IdeiasPage() {
  const ctx = await requireAuthContext();

  const [ideas, prefs] = await Promise.all([
    dbSelect<Record<string, unknown>>(ctx.userId, "ideas", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "created_at", ascending: false },
    }),
    dbSelectOne<{ custom_categories: string[]; platforms: string[] }>(
      ctx.userId,
      "creator_preferences",
      { workspace_id: ctx.workspaceId }
    ),
  ]);

  return (
    <IdeasClient
      initialIdeas={ideas}
      categories={
        prefs?.custom_categories?.length
          ? prefs.custom_categories
          : ["Educativo", "Bastidores", "Tendências", "Publi", "Opinião"]
      }
      preferredPlatforms={prefs?.platforms || ["instagram", "tiktok"]}
    />
  );
}
