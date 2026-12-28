import { requireAuthContext } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { PartnershipsClient } from "@/components/modules/partnerships-client";

export default async function ParceriasPage() {
  const ctx = await requireAuthContext();

  const [partnerships, brands, contacts, proposals, deliverables] =
    await Promise.all([
      dbSelect<Record<string, unknown>>(ctx.userId, "partnerships", {
        eq: { workspace_id: ctx.workspaceId },
        orderBy: { column: "updated_at", ascending: false },
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "brands", {
        eq: { workspace_id: ctx.workspaceId },
        orderBy: { column: "name", ascending: true },
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "contacts", {
        eq: { workspace_id: ctx.workspaceId },
        orderBy: { column: "name", ascending: true },
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "proposals", {
        eq: { workspace_id: ctx.workspaceId },
        orderBy: { column: "created_at", ascending: false },
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "deliverables", {
        eq: { workspace_id: ctx.workspaceId },
        orderBy: { column: "due_date", ascending: true },
      }),
    ]);

  const enriched = partnerships.map((p) => ({
    ...p,
    proposals: proposals.filter((pr) => pr.partnership_id === p.id),
    deliverables: deliverables.filter((d) => d.partnership_id === p.id),
  }));

  return (
    <PartnershipsClient
      initialPartnerships={enriched}
      initialBrands={brands}
      initialContacts={contacts}
    />
  );
}
