import { redirect } from "next/navigation";
import { requireAuthContext } from "@/lib/auth/session";
import { dbSelectOne } from "@/lib/db/adapter";
import { PendingApprovalClient } from "@/components/modules/pending-approval-client";

export default async function AguardandoAprovacaoPage() {
  const ctx = await requireAuthContext();

  if (ctx.isSuperAdmin) {
    redirect("/admin");
  }
  if (ctx.isApproved) {
    redirect(ctx.profile.onboarding_completed ? "/dashboard" : "/onboarding");
  }

  const application = await dbSelectOne<Record<string, unknown>>(
    ctx.userId,
    "creator_applications",
    { user_id: ctx.userId }
  );

  return (
    <PendingApprovalClient
      fullName={ctx.profile.full_name}
      email={ctx.email}
      accountStatus={ctx.accountStatus}
      application={application}
    />
  );
}
