import { dbSelect, dbUpdate, dbInsert, dbSelectOne } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import {
  jsonError,
  jsonOk,
  requireSuperAdminApiAuth,
} from "@/lib/http";
import { adminUpdateCreatorSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const [users, profiles, workspaces, subscriptions, plans, applications] =
    await Promise.all([
      dbSelect<Record<string, unknown>>(ctx.userId, "users", {
        orderBy: { column: "created_at", ascending: false },
      }),
      dbSelect<Record<string, unknown>>(ctx.userId, "profiles"),
      dbSelect<Record<string, unknown>>(ctx.userId, "workspaces"),
      dbSelect<Record<string, unknown>>(ctx.userId, "subscriptions"),
      dbSelect<Record<string, unknown>>(ctx.userId, "plans"),
      dbSelect<Record<string, unknown>>(ctx.userId, "creator_applications"),
    ]);

  const planMap = new Map(plans.map((p) => [String(p.id), p]));
  const profileMap = new Map(profiles.map((p) => [String(p.id), p]));
  const wsMap = new Map(workspaces.map((w) => [String(w.owner_id), w]));
  const subMap = new Map(subscriptions.map((s) => [String(s.user_id), s]));
  const appMap = new Map(applications.map((a) => [String(a.user_id), a]));

  const creators = users
    .map((u) => {
      const uid = String(u.id);
      const profile = profileMap.get(uid);
      if (profile?.system_role === "super_admin") return null;
      const sub = subMap.get(uid);
      const plan = sub ? planMap.get(String(sub.plan_id)) : null;
      return {
        user_id: uid,
        email: String(u.email),
        created_at: String(u.created_at),
        profile: profile ?? null,
        workspace: wsMap.get(uid) ?? null,
        subscription: sub ?? null,
        plan: plan ?? null,
        application: appMap.get(uid) ?? null,
      };
    })
    .filter(Boolean);

  return jsonOk(creators);
}

export async function PATCH(request: Request) {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!raw || typeof raw.user_id !== "string") {
    return jsonError("user_id obrigatório.", 400);
  }
  const targetUserId = raw.user_id;

  const parsed = adminUpdateCreatorSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Dados inválidos.", 400);
  }
  const data = parsed.data;

  const profilePatch: Record<string, unknown> = {};
  if (data.is_active !== undefined) profilePatch.is_active = data.is_active;
  if (data.account_status !== undefined) {
    profilePatch.account_status = data.account_status;
    if (data.account_status === "approved") {
      profilePatch.approved_at = new Date().toISOString();
      profilePatch.approved_by = ctx.userId;
    }
  }
  if (typeof raw.private_business_authorized === "boolean") {
    profilePatch.private_business_authorized = raw.private_business_authorized;
    profilePatch.private_business_authorized_by = raw.private_business_authorized
      ? ctx.userId
      : null;
    profilePatch.private_business_authorized_at = raw.private_business_authorized
      ? new Date().toISOString()
      : null;
  }

  if (Object.keys(profilePatch).length > 0) {
    await dbUpdate(ctx.userId, "profiles", { id: targetUserId }, profilePatch);
  }

  if (data.plan_id) {
    const ws = await dbSelectOne<{ id: string }>(ctx.userId, "workspaces", {
      owner_id: targetUserId,
    });
    if (ws) {
      const existingSub = await dbSelectOne<{ id: string }>(
        ctx.userId,
        "subscriptions",
        { workspace_id: ws.id }
      );
      if (existingSub) {
        await dbUpdate(
          ctx.userId,
          "subscriptions",
          { id: existingSub.id },
          {
            plan_id: data.plan_id,
            status: "ativa",
            auto_billing_enabled: false,
            assigned_by: ctx.userId,
            ...(data.notes !== undefined ? { notes: data.notes } : {}),
          }
        );
      } else {
        await dbInsert(ctx.userId, "subscriptions", {
          workspace_id: ws.id,
          user_id: targetUserId,
          plan_id: data.plan_id,
          status: "ativa",
          auto_billing_enabled: false,
          assigned_by: ctx.userId,
          notes: data.notes || "Plano atribuído pelo Super Admin.",
        });
      }
    }
  }

  await recordAuditLog({
    userId: ctx.userId,
    workspaceId: null,
    action: "admin.creator_updated",
    entityType: "profile",
    entityId: targetUserId,
    metadata: { ...profilePatch, plan_id: data.plan_id ?? null },
  });

  return jsonOk({ updated: true });
}
