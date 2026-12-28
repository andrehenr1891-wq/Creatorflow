import { requireApprovedCreator } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { FeedbackClient } from "@/components/modules/feedback-client";

export default async function CreatorFeedbackPage() {
  const ctx = await requireApprovedCreator();

  const [items, updates] = await Promise.all([
    dbSelect<Record<string, unknown>>(ctx.userId, "feedback", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "created_at", ascending: false },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "feedback_updates", {
      orderBy: { column: "created_at", ascending: true },
    }),
  ]);

  const enriched = items.map((f) => ({
    ...f,
    updates: updates.filter((u) => u.feedback_id === f.id),
  }));

  return <FeedbackClient initialFeedback={enriched} />;
}
