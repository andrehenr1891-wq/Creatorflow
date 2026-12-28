import { requireAuthContext } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { DemandsClient } from "@/components/modules/demands-client";

export default async function DemandasPage() {
  const ctx = await requireAuthContext();
  const demands = await dbSelect<Record<string, unknown>>(ctx.userId, "demands", {
    eq: { workspace_id: ctx.workspaceId },
    orderBy: { column: "created_at", ascending: false },
  });

  return <DemandsClient initialDemands={demands} />;
}
