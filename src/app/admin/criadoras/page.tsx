import { requireSuperAdmin } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { AdminCreatorsClient } from "@/components/admin/admin-creators-client";

export default async function AdminCriadorasPage() {
  const ctx = await requireSuperAdmin();

  const [users, profiles, subscriptions, plans] = await Promise.all([
    dbSelect<Record<string, unknown>>(ctx.userId, "users", {
      orderBy: { column: "created_at", ascending: false },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "profiles"),
    dbSelect<Record<string, unknown>>(ctx.userId, "subscriptions"),
    dbSelect<Record<string, unknown>>(ctx.userId, "plans", {
      orderBy: { column: "price_brl", ascending: true },
    }),
  ]);

  const profileMap = new Map(profiles.map((p) => [String(p.id), p]));
  const subMap = new Map(subscriptions.map((s) => [String(s.user_id), s]));
  const planMap = new Map(plans.map((p) => [String(p.id), p]));

  const creators = users
    .map((u) => {
      const uid = String(u.id);
      const profile = profileMap.get(uid);
      if (!profile || profile.system_role === "super_admin") return null;
      const sub = subMap.get(uid);
      const plan = sub ? planMap.get(String(sub.plan_id)) : null;
      return {
        user_id: uid,
        email: String(u.email),
        full_name: String(profile.full_name || ""),
        professional_name: String(profile.professional_name || ""),
        niche: String(profile.niche || ""),
        account_status: String(profile.account_status || "pending"),
        is_active: profile.is_active !== false,
        approved_at: profile.approved_at ? String(profile.approved_at) : null,
        creator_categories: (profile.creator_categories as string[]) || [],
        adult_age_affirmed: Boolean(profile.adult_age_affirmed),
        private_business_authorized: Boolean(profile.private_business_authorized),
        plan_id: plan ? String(plan.id) : "",
        plan_name: plan ? String(plan.name) : "Sem plano",
        created_at: String(u.created_at),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  return (
    <AdminCreatorsClient
      initialCreators={creators}
      plans={plans.map((p) => ({ id: String(p.id), name: String(p.name) }))}
    />
  );
}
