"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import { PLATFORMS } from "@/lib/domain/constants";
import { Button, Card, Input, Label, Textarea, cn } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

const CONTENT_TYPES = [
  "Educativo / Tutoriais",
  "Lifestyle & Rotina",
  "Bastidores",
  "Entretenimento / Humor",
  "Reviews & UGC",
  "Moda / Beleza",
  "Negócios & Carreira",
  "Tecnologia",
  "Opinião & Storytelling",
];

const FREQUENCIES = [
  { key: "diaria", label: "Todos os dias", target: 7 },
  { key: "3_5_semana", label: "3 a 5 vezes por semana", target: 4 },
  { key: "1_2_semana", label: "1 a 2 vezes por semana", target: 2 },
  { key: "variavel", label: "Frequência flexível / por projeto", target: 3 },
];

const DEMAND_CHANNELS = [
  "Direct do Instagram",
  "E-mail comercial",
  "WhatsApp",
  "Agência / Assessoria",
  "Formulário / Mídia kit",
  "TikTok / YouTube",
];

const CHALLENGES = [
  "Ideias espalhadas em vários lugares",
  "Esquecer prazos de gravação ou edição",
  "Perder mensagens e propostas comerciais",
  "Acompanhar entregáveis de parcerias",
  "Manter constância sem sobrecarga",
  "Controlar valores a receber de publis",
];

const GOALS = [
  "Organizar minha rotina semanal",
  "Publicar com mais constância",
  "Profissionalizar gestão de parcerias",
  "Economizar tempo operacional",
  "Crescer receita com marcas e UGC",
  "Ter apoio de IA sem perder minha voz",
];

export function OnboardingWizard({
  initialNiche,
  initialPreferences,
}: {
  initialNiche: string;
  initialPreferences: Record<string, unknown> | null;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  const [niche, setNiche] = useState(initialNiche);
  const [contentTypes, setContentTypes] = useState<string[]>(
    (initialPreferences?.content_types as string[]) || []
  );
  const [platforms, setPlatforms] = useState<string[]>(
    ((initialPreferences?.platforms as string[])?.length
      ? (initialPreferences?.platforms as string[])
      : ["instagram"])
  );
  const [postingFrequency, setPostingFrequency] = useState(
    (initialPreferences?.posting_frequency as string) || "3_5_semana"
  );
  const [weeklyTarget, setWeeklyTarget] = useState<number>(
    Number(initialPreferences?.weekly_content_target) || 4
  );
  const [ideaMethod, setIdeaMethod] = useState(
    (initialPreferences?.idea_organization_method as string) || ""
  );
  const [productionStyle, setProductionStyle] = useState(
    (initialPreferences?.production_workflow_style as string) || ""
  );
  const [demandChannels, setDemandChannels] = useState<string[]>(
    (initialPreferences?.demand_intake_channels as string[]) || []
  );
  const [partnershipStyle, setPartnershipStyle] = useState(
    (initialPreferences?.partnership_management_style as string) || ""
  );
  const [challenges, setChallenges] = useState<string[]>(
    (initialPreferences?.main_operational_challenges as string[]) || []
  );
  const [goals, setGoals] = useState<string[]>(
    (initialPreferences?.professional_goals as string[]) || []
  );
  const [hoursBefore, setHoursBefore] = useState<string>("");
  const [publishedBefore, setPublishedBefore] = useState<string>("");

  function toggleItem(list: string[], value: string, setter: (v: string[]) => void) {
    if (list.includes(value)) {
      setter(list.filter((i) => i !== value));
    } else {
      setter([...list, value]);
    }
  }

  async function finishOnboarding() {
    if (platforms.length === 0) {
      notify({
        type: "error",
        title: "Selecione ao menos uma plataforma principal.",
      });
      setStep(1);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          niche,
          content_types: contentTypes,
          platforms,
          posting_frequency: postingFrequency,
          weekly_content_target: weeklyTarget,
          idea_organization_method: ideaMethod,
          production_workflow_style: productionStyle,
          demand_intake_channels: demandChannels,
          partnership_management_style: partnershipStyle,
          main_operational_challenges: challenges,
          professional_goals: goals,
          baseline_metrics: {
            hours_organizing_per_week: hoursBefore ? Number(hoursBefore) : null,
            weekly_published_before: publishedBefore ? Number(publishedBefore) : null,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao salvar preferências." });
        return;
      }
      notify({
        type: "success",
        title: "Ambiente personalizado com sucesso!",
        description: "Seu dashboard e categorias já refletem a sua rotina.",
      });
      router.push("/dashboard");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const totalSteps = 4;

  return (
    <Card className="p-6 sm:p-8">
      {/* Progress Bar */}
      <div className="mb-6">
        <div className="flex items-center justify-between text-xs font-medium text-[#5C667A]">
          <span>
            Etapa {step} de {totalSteps}
          </span>
          <button
            type="button"
            onClick={finishOnboarding}
            disabled={saving}
            className="text-xs font-medium text-[#6D4AFF] hover:underline"
          >
            Pular e ajustar depois
          </button>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#EDF0F4]">
          <div
            className="h-full rounded-full bg-[#A78BFA] transition-all duration-300"
            style={{ width: `${(step / totalSteps) * 100}%` }}
          />
        </div>
      </div>

      {step === 1 && (
        <div className="space-y-6 cf-animate-in">
          <div>
            <h1 className="text-2xl font-bold text-[#172238]">
              Conte sobre o que você cria
            </h1>
            <p className="mt-1 text-sm text-[#5C667A]">
              Usamos isso para organizar suas plataformas e categorias iniciais. Nenhum campo opcional é obrigatório.
            </p>
          </div>

          <div>
            <Label htmlFor="ob-niche">Seu nicho ou tema principal (opcional)</Label>
            <Input
              id="ob-niche"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              placeholder="Ex.: Lifestyle, produtividade, culinária prática, educação financeira..."
            />
          </div>

          <div>
            <Label>Onde você publica hoje?</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PLATFORMS.slice(0, 9).map((p) => {
                const selected = platforms.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleItem(platforms, p.id, setPlatforms)}
                    className={cn(
                      "flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-medium transition cursor-pointer",
                      selected
                        ? "border-[#A78BFA] bg-[#EDE9FE] text-[#172238]"
                        : "border-[#E2E6EE] bg-white text-[#4B5568] hover:bg-[#F8F9FB]"
                    )}
                  >
                    <span>{p.label}</span>
                    {selected && <Check className="h-4 w-4 text-[#6D4AFF]" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <Label>Tipos de conteúdo que você mais produz (opcional)</Label>
            <div className="flex flex-wrap gap-2">
              {CONTENT_TYPES.map((ct) => {
                const selected = contentTypes.includes(ct);
                return (
                  <button
                    key={ct}
                    type="button"
                    onClick={() => toggleItem(contentTypes, ct, setContentTypes)}
                    className={cn(
                      "rounded-full border px-3.5 py-1.5 text-xs font-medium transition cursor-pointer",
                      selected
                        ? "border-[#172238] bg-[#172238] text-white"
                        : "border-[#DCE1EA] bg-white text-[#4B5568] hover:bg-[#F4F5F7]"
                    )}
                  >
                    {ct}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-6 cf-animate-in">
          <div>
            <h1 className="text-2xl font-bold text-[#172238]">
              Qual é o seu ritmo de publicação?
            </h1>
            <p className="mt-1 text-sm text-[#5C667A]">
              Assim o Dashboard acompanha sua meta semanal sem criar pressão irreal.
            </p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {FREQUENCIES.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => {
                  setPostingFrequency(f.key);
                  setWeeklyTarget(f.target);
                }}
                className={cn(
                  "rounded-xl border p-4 text-left transition cursor-pointer",
                  postingFrequency === f.key
                    ? "border-[#A78BFA] bg-[#EDE9FE]/70"
                    : "border-[#E2E6EE] bg-white hover:bg-[#F8F9FB]"
                )}
              >
                <p className="text-sm font-semibold text-[#172238]">{f.label}</p>
                <p className="mt-0.5 text-xs text-[#5C667A]">
                  Meta sugerida: {f.target} conteúdos/semana
                </p>
              </button>
            ))}
          </div>

          <div>
            <Label htmlFor="ob-target">
              Quantidade aproximada de conteúdos por semana
            </Label>
            <Input
              id="ob-target"
              type="number"
              min={1}
              max={70}
              value={weeklyTarget}
              onChange={(e) => setWeeklyTarget(Number(e.target.value) || 1)}
              className="max-w-xs"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="ob-ideas">Como você anota suas ideias hoje? (opcional)</Label>
              <Textarea
                id="ob-ideas"
                rows={3}
                value={ideaMethod}
                onChange={(e) => setIdeaMethod(e.target.value)}
                placeholder="Ex.: Bloco de notas do celular, áudios no WhatsApp, pastas salvas..."
              />
            </div>
            <div>
              <Label htmlFor="ob-prod">Como organiza gravações e edições? (opcional)</Label>
              <Textarea
                id="ob-prod"
                rows={3}
                value={productionStyle}
                onChange={(e) => setProductionStyle(e.target.value)}
                placeholder="Ex.: Gravo em lote 1 dia por semana ou produzo no dia..."
              />
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-6 cf-animate-in">
          <div>
            <h1 className="text-2xl font-bold text-[#172238]">
              Demandas e parcerias
            </h1>
            <p className="mt-1 text-sm text-[#5C667A]">
              Entender por onde chegam seus contatos ajuda a organizar sua Central de Demandas e CRM.
            </p>
          </div>

          <div>
            <Label>Por onde você costuma receber solicitações? (opcional)</Label>
            <div className="flex flex-wrap gap-2">
              {DEMAND_CHANNELS.map((ch) => {
                const selected = demandChannels.includes(ch);
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => toggleItem(demandChannels, ch, setDemandChannels)}
                    className={cn(
                      "rounded-full border px-3.5 py-1.5 text-xs font-medium transition cursor-pointer",
                      selected
                        ? "border-[#172238] bg-[#172238] text-white"
                        : "border-[#DCE1EA] bg-white text-[#4B5568] hover:bg-[#F4F5F7]"
                    )}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <Label htmlFor="ob-part">Como você administra suas parcerias atualmente? (opcional)</Label>
            <Textarea
              id="ob-part"
              rows={3}
              value={partnershipStyle}
              onChange={(e) => setPartnershipStyle(e.target.value)}
              placeholder="Ex.: Planilha simples, e-mail, assessoria externa ou estou começando agora..."
            />
          </div>

          <div>
            <Label>Maiores dificuldades operacionais hoje (opcional)</Label>
            <div className="grid gap-2 sm:grid-cols-2">
              {CHALLENGES.map((item) => {
                const selected = challenges.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleItem(challenges, item, setChallenges)}
                    className={cn(
                      "flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition cursor-pointer",
                      selected
                        ? "border-[#A78BFA] bg-[#EDE9FE] text-[#172238]"
                        : "border-[#E2E6EE] bg-white text-[#4B5568] hover:bg-[#F8F9FB]"
                    )}
                  >
                    <span>{item}</span>
                    {selected && <Check className="h-4 w-4 shrink-0 text-[#6D4AFF]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-6 cf-animate-in">
          <div>
            <h1 className="text-2xl font-bold text-[#172238]">
              Seus objetivos com o CreatorFlow
            </h1>
            <p className="mt-1 text-sm text-[#5C667A]">
              Último passo! Também deixamos um registro opcional da sua rotina atual para você medir o ganho de tempo no piloto.
            </p>
          </div>

          <div>
            <Label>O que você mais quer conquistar nos próximos meses?</Label>
            <div className="grid gap-2 sm:grid-cols-2">
              {GOALS.map((g) => {
                const selected = goals.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => toggleItem(goals, g, setGoals)}
                    className={cn(
                      "flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition cursor-pointer",
                      selected
                        ? "border-[#172238] bg-[#172238] text-white"
                        : "border-[#E2E6EE] bg-white text-[#4B5568] hover:bg-[#F8F9FB]"
                    )}
                  >
                    <span>{g}</span>
                    {selected && <Check className="h-4 w-4 shrink-0 text-[#A78BFA]" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7EAF0] bg-[#F8F9FB] p-4">
            <p className="text-xs font-semibold text-[#172238]">
              Linha de base da rotina (opcional — para comparar antes x depois no Piloto)
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="ob-hours">Horas/semana organizando conteúdo hoje</Label>
                <Input
                  id="ob-hours"
                  type="number"
                  min={0}
                  max={80}
                  value={hoursBefore}
                  onChange={(e) => setHoursBefore(e.target.value)}
                  placeholder="Ex.: 6"
                />
              </div>
              <div>
                <Label htmlFor="ob-pub-before">Média de posts/semana hoje</Label>
                <Input
                  id="ob-pub-before"
                  type="number"
                  min={0}
                  max={70}
                  value={publishedBefore}
                  onChange={(e) => setPublishedBefore(e.target.value)}
                  placeholder="Ex.: 3"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Footer */}
      <div className="mt-8 flex items-center justify-between border-t border-[#EDF0F4] pt-5">
        {step > 1 ? (
          <Button
            type="button"
            variant="secondary"
            onClick={() => setStep((s) => s - 1)}
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </Button>
        ) : (
          <div />
        )}

        {step < totalSteps ? (
          <Button type="button" onClick={() => setStep((s) => s + 1)}>
            Continuar
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button type="button" loading={saving} onClick={finishOnboarding}>
            <Sparkles className="h-4 w-4 text-[#A78BFA]" />
            Montar meu estúdio
          </Button>
        )}
      </div>
    </Card>
  );
}
