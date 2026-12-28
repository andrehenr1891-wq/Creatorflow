import { requireApprovedCreator } from "@/lib/auth/session";
import { dbSelect, dbSelectOne } from "@/lib/db/adapter";
import { PrivateBusinessClient } from "@/components/modules/private-business-client";

export default async function PrivateBusinessPage() {
  const ctx = await requireApprovedCreator();

  const profile = await dbSelectOne<{
    adult_age_affirmed: boolean;
    private_business_authorized: boolean;
  }>(ctx.userId, "profiles", { id: ctx.userId });

  const authorized = Boolean(
    profile?.adult_age_affirmed && profile?.private_business_authorized
  );

  const abuseReports = await dbSelect<Record<string, unknown>>(
    ctx.userId,
    "abuse_incident_reports",
    {
      eq: { reporter_user_id: ctx.userId },
      orderBy: { column: "created_at", ascending: false },
    }
  );

  if (!authorized) {
    return (
      <PrivateBusinessClient
        authorized={false}
        adultAgeAffirmed={Boolean(profile?.adult_age_affirmed)}
        initialProfile={null}
        initialPackages={[]}
        initialAvailability={[]}
        accessLogs={[]}
        initialAbuseReports={abuseReports}
      />
    );
  }

  const [pbProfile, packages, availability, accessLogs] = await Promise.all([
    dbSelectOne<Record<string, unknown>>(ctx.userId, "private_business_profiles", {
      workspace_id: ctx.workspaceId,
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "private_business_packages", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "created_at", ascending: false },
    }),
    dbSelect<Record<string, unknown>>(
      ctx.userId,
      "private_business_availability",
      {
        eq: { workspace_id: ctx.workspaceId },
        orderBy: { column: "available_date", ascending: true },
      }
    ),
    dbSelect<Record<string, unknown>>(
      ctx.userId,
      "private_business_access_logs",
      {
        eq: { workspace_id: ctx.workspaceId },
        orderBy: { column: "created_at", ascending: false },
        limit: 15,
      }
    ),
  ]);

  return (
    <PrivateBusinessClient
      authorized={true}
      adultAgeAffirmed={true}
      initialProfile={pbProfile}
      initialPackages={packages}
      initialAvailability={availability}
      accessLogs={accessLogs}
      initialAbuseReports={abuseReports}
    />
  );
}
