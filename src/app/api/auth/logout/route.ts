import { getAuthContext, signOutAccount } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit";
import { jsonOk } from "@/lib/http";

export async function POST() {
  const ctx = await getAuthContext();
  if (ctx) {
    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
      action: "auth.logout",
      entityType: "user",
      entityId: ctx.userId,
    });
  }
  await signOutAccount();
  return jsonOk({ loggedOut: true });
}
