import { requireSuperAdmin } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { AdminFeedbackClient } from "@/components/admin/admin-feedback-client";

export default async function AdminFeedbacksPage() {
  const ctx = await requireSuperAdmin();

  const [items, updates, profiles, devTasks] = await Promise.all([
    dbSelect<Record<string, unknown>>(ctx.userId, "feedback", {
      orderBy: { column: "created_at", ascending: false },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "feedback_updates", {
      orderBy: { column: "created_at", ascending: true },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "profiles"),
    dbSelect<Record<string, unknown>>(ctx.userId, "admin_dev_tasks", {
      orderBy: { column: "created_at", ascending: false },
    }),
  ]);

  const profileMap = new Map(profiles.map((p) => [String(p.id), p]));

  const enriched = items.map((f) => {
    const prof = profileMap.get(String(f.user_id));
    return {
      ...f,
      creator_name: String(
        prof?.professional_name || prof?.full_name || "Criadora"
      ),
      updates: updates.filter((u) => u.feedback_id === f.id),
    };
  });

  return (
    <AdminFeedbackClient
      initialFeedbacks={enriched}
      initialDevTasks={devTasks}
    />
  );
}
