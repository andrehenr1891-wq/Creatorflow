import { requireAuthContext } from "@/lib/auth/session";
import { dbSelect, dbSelectOne } from "@/lib/db/adapter";
import { DashboardClient } from "@/components/modules/dashboard-client";

export default async function DashboardPage() {
  const ctx = await requireAuthContext();

  const [
    preferences,
    contentItems,
    tasks,
    calendarEntries,
    demands,
    partnerships,
    ideas,
    published,
  ] = await Promise.all([
    dbSelectOne<Record<string, unknown>>(ctx.userId, "creator_preferences", {
      workspace_id: ctx.workspaceId,
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "content_items", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "updated_at", ascending: false },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "production_tasks", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "due_date", ascending: true },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "editorial_calendar", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "scheduled_date", ascending: true },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "demands", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "created_at", ascending: false },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "partnerships", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "updated_at", ascending: false },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "ideas", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "created_at", ascending: false },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "published_content", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "published_at", ascending: false },
    }),
  ]);

  return (
    <DashboardClient
      displayName={ctx.profile.display_name || ctx.profile.full_name}
      niche={ctx.profile.niche || ""}
      aiConsent={ctx.profile.ai_data_consent}
      weeklyTarget={Number(preferences?.weekly_content_target) || 4}
      contentItems={contentItems}
      initialTasks={tasks}
      calendarEntries={calendarEntries}
      demands={demands}
      partnerships={partnerships}
      ideas={ideas}
      published={published}
    />
  );
}
