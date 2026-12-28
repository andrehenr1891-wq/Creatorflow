import { requireSuperAdmin } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { AdminPlansClient } from "@/components/admin/admin-plans-client";

export default async function AdminPlanosPage() {
  const ctx = await requireSuperAdmin();

  const [plans, subscriptions, coupons] = await Promise.all([
    dbSelect<Record<string, unknown>>(ctx.userId, "plans", {
      orderBy: { column: "price_brl", ascending: true },
    }),
    dbSelect<{ plan_id: string }>(ctx.userId, "subscriptions"),
    dbSelect<Record<string, unknown>>(ctx.userId, "coupons", {
      orderBy: { column: "created_at", ascending: false },
    }),
  ]);

  const counts = new Map<string, number>();
  for (const s of subscriptions) {
    counts.set(s.plan_id, (counts.get(s.plan_id) || 0) + 1);
  }

  return (
    <AdminPlansClient
      initialPlans={plans.map((p) => ({
        ...p,
        subscribers_count: counts.get(String(p.id)) || 0,
      }))}
      initialCoupons={coupons}
    />
  );
}
