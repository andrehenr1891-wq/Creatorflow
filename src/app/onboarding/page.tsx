import { requireApprovedCreator } from "@/lib/auth/session";
import { dbSelectOne } from "@/lib/db/adapter";
import { OnboardingWizard } from "@/components/modules/onboarding-wizard";

export default async function OnboardingPage() {
  const ctx = await requireApprovedCreator();
  const prefs = await dbSelectOne<Record<string, unknown>>(
    ctx.userId,
    "creator_preferences",
    { workspace_id: ctx.workspaceId }
  );

  return (
    <div className="min-h-screen bg-[#F4F5F7] px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#172238] text-sm font-bold text-white">
              CF
            </div>
            <div>
              <p className="text-sm font-bold text-[#172238]">CreatorFlow</p>
              <p className="text-xs text-[#6B768B]">Onboarding Inteligente</p>
            </div>
          </div>
          <span className="rounded-full bg-[#EDE9FE] px-3 py-1 text-xs font-semibold text-[#4C1D95]">
            Olá, {ctx.profile.display_name || "Criadora"}
          </span>
        </div>

        <OnboardingWizard
          initialNiche={ctx.profile.niche || ""}
          initialPreferences={prefs}
        />
      </div>
    </div>
  );
}
