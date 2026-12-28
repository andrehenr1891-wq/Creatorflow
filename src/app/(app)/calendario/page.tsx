import { requireAuthContext } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { CalendarClient } from "@/components/modules/calendar-client";

export default async function CalendarioPage() {
  const ctx = await requireAuthContext();

  const [entries, contentItems] = await Promise.all([
    dbSelect<Record<string, unknown>>(ctx.userId, "editorial_calendar", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "scheduled_date", ascending: true },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "content_items", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "updated_at", ascending: false },
    }),
  ]);

  return (
    <CalendarClient
      initialEntries={entries}
      contentItems={contentItems.map((c) => ({
        id: String(c.id),
        title: String(c.title),
        primary_platform: String(c.primary_platform || "instagram"),
      }))}
    />
  );
}
