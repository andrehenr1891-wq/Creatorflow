import { requireSuperAdmin } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { AdminAnalyticsClient } from "@/components/admin/admin-analytics-client";

export default async function AdminIndicadoresPage() {
  const ctx = await requireSuperAdmin();

  const [applications, profiles, feedbacks, aiInteractions, devTasks] =
    await Promise.all([
      dbSelect<Record<string, unknown>>(ctx.userId, "creator_applications"),
      dbSelect<Record<string, unknown>>(ctx.userId, "profiles"),
      dbSelect<Record<string, unknown>>(ctx.userId, "feedback"),
      dbSelect<Record<string, unknown>>(ctx.userId, "ai_interactions"),
      dbSelect<Record<string, unknown>>(ctx.userId, "admin_dev_tasks"),
    ]);

  return (
    <AdminAnalyticsClient
      applications={applications}
      profiles={profiles.filter((p) => p.system_role !== "super_admin")}
      feedbacks={feedbacks}
      aiCount={aiInteractions.length}
      devTasks={devTasks}
    />
  );
}
