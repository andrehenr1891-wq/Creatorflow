import { requireAuthContext } from "@/lib/auth/session";
import { dbSelect, dbSelectOne } from "@/lib/db/adapter";
import { SettingsClient } from "@/components/modules/settings-client";

export default async function ConfiguracoesPage() {
  const ctx = await requireAuthContext();

  const [prefs, socialAccounts, auditLogs] = await Promise.all([
    dbSelectOne<Record<string, unknown>>(ctx.userId, "creator_preferences", {
      workspace_id: ctx.workspaceId,
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "social_accounts", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "created_at", ascending: true },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "audit_logs", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "created_at", ascending: false },
      limit: 30,
    }),
  ]);

  return (
    <SettingsClient
      profile={ctx.profile}
      email={ctx.email}
      workspaceName={ctx.workspaceName}
      preferences={prefs}
      initialSocialAccounts={socialAccounts}
      auditLogs={auditLogs}
    />
  );
}
