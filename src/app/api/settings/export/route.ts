import { NextResponse } from "next/server";
import { dbSelect, dbSelectOne } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { requireApiAuth } from "@/lib/http";

export async function GET() {
  const { ctx, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const ws = { workspace_id: ctx.workspaceId };

  const [
    profile,
    workspace,
    preferences,
    communicationProfile,
    socialAccounts,
    ideas,
    contentItems,
    tasks,
    calendar,
    demands,
    brands,
    contacts,
    partnerships,
    proposals,
    deliverables,
    published,
    metrics,
    financial,
    files,
    aiInteractions,
    pilotFeedback,
    auditLogs,
  ] = await Promise.all([
    dbSelectOne(ctx.userId, "profiles", { id: ctx.userId }),
    dbSelectOne(ctx.userId, "workspaces", { id: ctx.workspaceId }),
    dbSelectOne(ctx.userId, "creator_preferences", ws),
    dbSelectOne(ctx.userId, "communication_profiles", ws),
    dbSelect(ctx.userId, "social_accounts", { eq: ws }),
    dbSelect(ctx.userId, "ideas", { eq: ws }),
    dbSelect(ctx.userId, "content_items", { eq: ws }),
    dbSelect(ctx.userId, "production_tasks", { eq: ws }),
    dbSelect(ctx.userId, "editorial_calendar", { eq: ws }),
    dbSelect(ctx.userId, "demands", { eq: ws }),
    dbSelect(ctx.userId, "brands", { eq: ws }),
    dbSelect(ctx.userId, "contacts", { eq: ws }),
    dbSelect(ctx.userId, "partnerships", { eq: ws }),
    dbSelect(ctx.userId, "proposals", { eq: ws }),
    dbSelect(ctx.userId, "deliverables", { eq: ws }),
    dbSelect(ctx.userId, "published_content", { eq: ws }),
    dbSelect(ctx.userId, "content_metrics", { eq: ws }),
    dbSelect(ctx.userId, "financial_transactions", { eq: ws }),
    dbSelect(ctx.userId, "files", { eq: ws }),
    dbSelect(ctx.userId, "ai_interactions", { eq: ws }),
    dbSelect(ctx.userId, "pilot_feedback", { eq: ws }),
    dbSelect(ctx.userId, "audit_logs", { eq: ws, limit: 200 }),
  ]);

  await recordAuditLog({
    userId: ctx.userId,
    workspaceId: ctx.workspaceId,
    action: "lgpd.data_exported",
    entityType: "workspace",
    entityId: ctx.workspaceId,
  });

  const payload = {
    exported_at: new Date().toISOString(),
    platform: "CreatorFlow",
    lgpd_notice: "Exportação integral dos dados da titular conforme Art. 18 da LGPD.",
    profile,
    workspace,
    preferences,
    communication_profile: communicationProfile,
    social_accounts: socialAccounts,
    ideas,
    content_items: contentItems,
    production_tasks: tasks,
    editorial_calendar: calendar,
    demands,
    brands,
    contacts,
    partnerships,
    proposals,
    deliverables,
    published_content: published,
    content_metrics: metrics,
    financial_transactions: financial,
    files,
    ai_interactions: aiInteractions,
    pilot_feedback: pilotFeedback,
    audit_logs: auditLogs,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="creatorflow-export-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
