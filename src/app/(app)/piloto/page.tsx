import { requireAuthContext } from "@/lib/auth/session";
import { dbSelect, dbSelectOne } from "@/lib/db/adapter";
import { PilotClient } from "@/components/modules/pilot-client";

export default async function PilotoPage() {
  const ctx = await requireAuthContext();

  const [prefs, feedback, ideas, contents, tasks, demands, partnerships, aiUses] =
    await Promise.all([
      dbSelectOne<Record<string, unknown>>(ctx.userId, "creator_preferences", {
        workspace_id: ctx.workspaceId,
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "pilot_feedback", {
        eq: { workspace_id: ctx.workspaceId },
        orderBy: { column: "created_at", ascending: false },
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "ideas", {
        eq: { workspace_id: ctx.workspaceId },
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "content_items", {
        eq: { workspace_id: ctx.workspaceId },
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "production_tasks", {
        eq: { workspace_id: ctx.workspaceId },
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "demands", {
        eq: { workspace_id: ctx.workspaceId },
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "partnerships", {
        eq: { workspace_id: ctx.workspaceId },
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "ai_interactions", {
        eq: { workspace_id: ctx.workspaceId },
      }),
    ]);

  return (
    <PilotClient
      baselineMetrics={
        (prefs?.baseline_metrics as Record<string, number | null>) || {}
      }
      weeklyTarget={Number(prefs?.weekly_content_target) || 4}
      stats={{
        ideasCount: ideas.length,
        contentsPublished: contents.filter((c) => c.status === "publicado").length,
        contentsActive: contents.filter((c) => c.status !== "publicado").length,
        tasksCompleted: tasks.filter((t) => t.status === "concluida").length,
        demandsTracked: demands.length,
        partnershipsTracked: partnerships.length,
        aiInteractionsCount: aiUses.length,
      }}
      initialFeedback={feedback}
    />
  );
}
