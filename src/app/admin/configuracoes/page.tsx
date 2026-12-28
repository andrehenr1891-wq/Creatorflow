import { requireSuperAdmin } from "@/lib/auth/session";
import { dbSelect, dbSelectOne } from "@/lib/db/adapter";
import { getIntegrationRegistry } from "@/lib/integrations/registry";
import { AdminSettingsClient } from "@/components/admin/admin-settings-client";

export default async function AdminConfiguracoesPage() {
  const ctx = await requireSuperAdmin();

  const [settings, abuseReports, auditLogs, plans] = await Promise.all([
    dbSelectOne<Record<string, unknown>>(ctx.userId, "platform_settings", {
      id: "global",
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "abuse_incident_reports", {
      orderBy: { column: "created_at", ascending: false },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "audit_logs", {
      orderBy: { column: "created_at", ascending: false },
      limit: 40,
    }),
    dbSelect<{ code: string; name: string }>(ctx.userId, "plans"),
  ]);

  return (
    <AdminSettingsClient
      initialSettings={settings}
      initialAbuseReports={abuseReports}
      auditLogs={auditLogs}
      plans={plans}
      integrations={getIntegrationRegistry()}
    />
  );
}
