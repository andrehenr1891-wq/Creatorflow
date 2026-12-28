import { requireSuperAdmin } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { AdminApprovalsClient } from "@/components/admin/admin-approvals-client";

export default async function AdminAprovacoesPage() {
  const ctx = await requireSuperAdmin();

  const [applications, plans] = await Promise.all([
    dbSelect<Record<string, unknown>>(ctx.userId, "creator_applications", {
      orderBy: { column: "created_at", ascending: false },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "plans", {
      orderBy: { column: "price_brl", ascending: true },
    }),
  ]);

  return (
    <AdminApprovalsClient
      initialApplications={applications}
      plans={plans.map((p) => ({
        code: String(p.code),
        name: String(p.name),
      }))}
    />
  );
}
