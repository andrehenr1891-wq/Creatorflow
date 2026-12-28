import { requireAuthContext } from "@/lib/auth/session";
import { dbSelect, dbSelectOne } from "@/lib/db/adapter";
import { AssistantClient } from "@/components/modules/assistant-client";

export default async function AssistentePage() {
  const ctx = await requireAuthContext();

  const [commProfile, interactions] = await Promise.all([
    dbSelectOne<Record<string, unknown>>(ctx.userId, "communication_profiles", {
      workspace_id: ctx.workspaceId,
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "ai_interactions", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "created_at", ascending: false },
      limit: 20,
    }),
  ]);

  return (
    <AssistantClient
      initialConsent={ctx.profile.ai_data_consent}
      initialProfile={commProfile}
      initialInteractions={interactions}
      hasExternalLlm={Boolean(process.env.OPENAI_API_KEY)}
    />
  );
}
