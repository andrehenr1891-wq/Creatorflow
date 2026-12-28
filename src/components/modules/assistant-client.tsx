"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
  Plus,
  Trash2,
} from "lucide-react";
import { AI_ACTIONS, type AiActionKey, formatDateBR } from "@/lib/domain/constants";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  PageHeader,
  Textarea,
  cn,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface InteractionRow {
  [key: string]: unknown;
  id: string;
  action_type: string;
  prompt_input: string;
  context_summary: string;
  response_output: string;
  represents_creator_voice: boolean | null;
  feedback_note: string;
  corrected_output: string;
  created_at: string;
}

interface ApprovedExample {
  title: string;
  text: string;
  platform?: string;
}

export function AssistantClient({
  initialConsent,
  initialProfile,
  initialInteractions,
  hasExternalLlm,
}: {
  initialConsent: boolean;
  initialProfile: Record<string, unknown> | null;
  initialInteractions: Array<Record<string, unknown>>;
  hasExternalLlm: boolean;
}) {
  const { notify } = useToast();
  const [tab, setTab] = useState<"assistente" | "perfil">("assistente");
  const [consent, setConsent] = useState(initialConsent);
  const [togglingConsent, setTogglingConsent] = useState(false);

  // Assistente
  const [action, setAction] = useState<AiActionKey>("sugestao_ideias");
  const [promptInput, setPromptInput] = useState("");
  const [generating, setGenerating] = useState(false);
  const [interactions, setInteractions] = useState<InteractionRow[]>(
    initialInteractions as InteractionRow[]
  );
  const [correctingId, setCorrectingId] = useState<string | null>(null);
  const [correctionText, setCorrectionText] = useState("");
  const [correctionNote, setCorrectionNote] = useState("");
  const [saveAsExample, setSaveAsExample] = useState(true);

  // Perfil de Comunicação
  const [toneOfVoice, setToneOfVoice] = useState(
    String(initialProfile?.tone_of_voice || "Autêntico, acolhedor e direto")
  );
  const [writingStyle, setWritingStyle] = useState(
    String(initialProfile?.writing_style || "Frases claras, ritmo leve e linguagem natural")
  );
  const [expressions, setExpressions] = useState(
    ((initialProfile?.habitual_expressions as string[]) || []).join(", ")
  );
  const [preferredWords, setPreferredWords] = useState(
    ((initialProfile?.preferred_words as string[]) || []).join(", ")
  );
  const [avoidedWords, setAvoidedWords] = useState(
    ((initialProfile?.avoided_words as string[]) || []).join(", ")
  );
  const [audienceStyle, setAudienceStyle] = useState(
    String(initialProfile?.audience_relationship_style || "")
  );
  const [commPrefs, setCommPrefs] = useState(
    String(initialProfile?.communication_preferences || "")
  );
  const [examples, setExamples] = useState<ApprovedExample[]>(
    Array.isArray(initialProfile?.approved_examples)
      ? (initialProfile?.approved_examples as ApprovedExample[])
      : []
  );
  const [exTitle, setExTitle] = useState("");
  const [exText, setExText] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const selectedMeta = AI_ACTIONS.find((a) => a.key === action) ?? AI_ACTIONS[0];

  async function toggleConsent(next: boolean) {
    setTogglingConsent(true);
    try {
      const res = await fetch("/api/ai/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ai_data_consent: next }),
      });
      if (res.ok) {
        setConsent(next);
        notify({
          type: "success",
          title: next
            ? "Consentimento LGPD ativado para a Assistente IA."
            : "Consentimento revogado. A IA não usará seus dados.",
        });
      }
    } finally {
      setTogglingConsent(false);
    }
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!consent) {
      notify({
        type: "error",
        title: "Ative o consentimento LGPD antes de consultar a Assistente.",
      });
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action_type: action,
          prompt_input: promptInput,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao gerar sugestão." });
        return;
      }
      setInteractions((prev) => [json.data.interaction, ...prev]);
      setPromptInput("");
      notify({
        type: "success",
        title: "Sugestão gerada com base no seu contexto!",
      });
    } finally {
      setGenerating(false);
    }
  }

  async function sendVoiceFeedback(
    item: InteractionRow,
    represents: boolean,
    withCorrection = false
  ) {
    const res = await fetch(`/api/ai/interactions/${item.id}/feedback`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        represents_creator_voice: represents,
        feedback_note: withCorrection ? correctionNote : "",
        corrected_output: withCorrection ? correctionText : "",
        add_to_approved_examples: withCorrection && saveAsExample,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setInteractions((prev) =>
        prev.map((i) => (i.id === item.id ? json.data : i))
      );
      if (withCorrection && saveAsExample && correctionText.trim().length >= 5) {
        setExamples((prev) => [
          {
            title: `Ajuste aprovado (${new Date().toLocaleDateString("pt-BR")})`,
            text: correctionText.trim(),
          },
          ...prev,
        ]);
      }
      setCorrectingId(null);
      notify({
        type: "success",
        title: represents
          ? "Feedback salvo: ótimo saber que representa a sua voz!"
          : "Correção salva para calibrar sua Assistente!",
      });
    }
  }

  async function saveCommunicationProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const splitCsv = (s: string) =>
        s
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean);

      const res = await fetch("/api/ai/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tone_of_voice: toneOfVoice,
          writing_style: writingStyle,
          habitual_expressions: splitCsv(expressions),
          preferred_words: splitCsv(preferredWords),
          avoided_words: splitCsv(avoidedWords),
          audience_relationship_style: audienceStyle,
          communication_preferences: commPrefs,
          approved_examples: examples,
          ai_enabled: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao salvar perfil." });
        return;
      }
      notify({
        type: "success",
        title: "Perfil de Comunicação salvo!",
        description: "Todas as próximas sugestões usarão sua identidade como contexto.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  function addApprovedExample() {
    if (exTitle.trim().length < 2 || exText.trim().length < 5) return;
    setExamples((prev) => [
      { title: exTitle.trim(), text: exText.trim(), platform: "geral" },
      ...prev,
    ]);
    setExTitle("");
    setExText("");
  }

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Assistente Inteligente"
        subtitle="Apoio contextualizado na sua rotina e no seu Perfil de Comunicação — sem nunca substituir sua voz ou agir sem permissão."
        actions={
          <Badge tone={hasExternalLlm ? "green" : "lavender"}>
            {hasExternalLlm
              ? "LLM externo conectado"
              : "Modo Contextual Local (dados reais do workspace)"}
          </Badge>
        }
      />

      {/* Banner LGPD + Controle Humano */}
      <Card className="p-4 border-[#DDD6FE] bg-[#FAF8FF]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#6D4AFF]" />
            <div>
              <p className="text-xs font-bold text-[#172238]">
                Consentimento LGPD & Controle Humano Explícito
              </p>
              <p className="mt-0.5 text-xs text-[#5C667A]">
                A Assistente só consulta suas tarefas, ideias, demandas e Perfil de
                Comunicação quando você autoriza. Ela nunca envia mensagens, publica
                conteúdos ou fecha propostas sozinha.
              </p>
            </div>
          </div>
          <Button
            variant={consent ? "secondary" : "primary"}
            size="sm"
            loading={togglingConsent}
            onClick={() => toggleConsent(!consent)}
            className="shrink-0"
          >
            {consent ? "Consentimento ativo (Revogar)" : "Autorizar uso pela IA"}
          </Button>
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex gap-1 rounded-xl border border-[#E2E6EE] bg-white p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab("assistente")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer",
            tab === "assistente" ? "bg-[#172238] text-white" : "text-[#5C667A]"
          )}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Assistente & Histórico
        </button>
        <button
          type="button"
          onClick={() => setTab("perfil")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer",
            tab === "perfil" ? "bg-[#172238] text-white" : "text-[#5C667A]"
          )}
        >
          <UserCheck className="h-3.5 w-3.5" />
          Perfil de Comunicação ({examples.length} exemplos)
        </button>
      </div>

      {tab === "assistente" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Seletor das 10 capacidades */}
          <Card className="p-4 lg:col-span-1 h-fit">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#6B768B]">
              O que você quer fazer agora?
            </h2>
            <div className="space-y-1.5">
              {AI_ACTIONS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setAction(item.key)}
                  className={cn(
                    "w-full rounded-xl border px-3 py-2.5 text-left transition cursor-pointer",
                    action === item.key
                      ? "border-[#A78BFA] bg-[#EDE9FE] text-[#172238]"
                      : "border-transparent hover:bg-[#F4F5F7] text-[#4B5568]"
                  )}
                >
                  <p className="text-xs font-semibold text-[#172238]">{item.label}</p>
                  <p className="mt-0.5 text-[11px] text-[#5C667A] line-clamp-2">
                    {item.description}
                  </p>
                </button>
              ))}
            </div>
          </Card>

          {/* Prompt + Histórico com Feedback de Personalidade */}
          <div className="space-y-5 lg:col-span-2">
            <Card className="p-5">
              <h3 className="text-base font-bold text-[#172238]">
                {selectedMeta.label}
              </h3>
              <p className="mt-1 text-xs text-[#5C667A]">{selectedMeta.description}</p>

              <form onSubmit={handleGenerate} className="mt-4 space-y-3">
                <Textarea
                  rows={4}
                  required
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder={selectedMeta.placeholder}
                  disabled={!consent}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-[#6B768B]">
                    Tom ativo: <strong className="text-[#172238]">{toneOfVoice}</strong>
                  </p>
                  <Button type="submit" loading={generating} disabled={!consent}>
                    <Sparkles className="h-4 w-4 text-[#A78BFA]" />
                    Gerar sugestão
                  </Button>
                </div>
              </form>
            </Card>

            {/* Histórico */}
            <div className="space-y-4">
              {interactions.length === 0 ? (
                <Card className="p-8 text-center">
                  <Sparkles className="mx-auto h-7 w-7 text-[#A78BFA]" />
                  <p className="mt-2 text-sm font-semibold text-[#172238]">
                    Nenhuma interação ainda
                  </p>
                  <p className="mt-1 text-xs text-[#5C667A]">
                    Escolha uma das 10 ações ao lado e teste sua Assistente respeitando seu perfil.
                  </p>
                </Card>
              ) : (
                interactions.map((item) => {
                  const actionLabel =
                    AI_ACTIONS.find((a) => a.key === item.action_type)?.label ??
                    item.action_type;
                  const isCorrecting = correctingId === item.id;

                  return (
                    <Card key={item.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge tone="lavender">{actionLabel}</Badge>
                          <span className="font-mono text-[11px] text-[#6B768B]">
                            {formatDateBR(item.created_at)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(
                              item.corrected_output || item.response_output
                            );
                            notify({ type: "info", title: "Texto copiado!" });
                          }}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#5C667A] hover:bg-[#F4F5F7]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copiar
                        </button>
                      </div>

                      <p className="rounded-xl bg-[#F8F9FB] px-3.5 py-2 text-xs text-[#4B5568]">
                        <strong>Seu pedido:</strong> {item.prompt_input}
                      </p>

                      <div className="space-y-1.5 rounded-xl border border-[#EDF0F4] bg-white p-4 text-sm text-[#172238] leading-relaxed">
                        {(item.corrected_output || item.response_output)
                          .split("\n")
                          .map((line, lineIdx) => {
                            const trimmed = line.trim();
                            if (!trimmed) return <div key={lineIdx} className="h-1.5" />;
                            const renderInline = (txt: string) =>
                              txt.split(/(\*\*[^*]+\*\*)/g).map((part, pIdx) =>
                                part.startsWith("**") && part.endsWith("**") ? (
                                  <strong key={pIdx} className="font-semibold text-[#172238]">
                                    {part.slice(2, -2)}
                                  </strong>
                                ) : (
                                  <React.Fragment key={pIdx}>{part}</React.Fragment>
                                )
                              );

                            if (trimmed.startsWith("### ")) {
                              return (
                                <h4 key={lineIdx} className="pt-1 text-sm font-bold text-[#172238]">
                                  {renderInline(trimmed.slice(4))}
                                </h4>
                              );
                            }
                            if (trimmed.startsWith("> ")) {
                              return (
                                <p
                                  key={lineIdx}
                                  className="rounded-lg border-l-2 border-[#A78BFA] bg-[#FAF8FF] px-3 py-1.5 text-xs text-[#4B5568] italic"
                                >
                                  {renderInline(trimmed.slice(2).replace(/^\*|\*$/g, ""))}
                                </p>
                              );
                            }
                            return <p key={lineIdx}>{renderInline(line)}</p>;
                          })}
                      </div>

                      {/* Avaliação de Personalidade */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF0F4] pt-3">
                        <div className="flex items-center gap-2 text-xs text-[#5C667A]">
                          <span>Esse resultado representa a sua personalidade?</span>
                          {item.represents_creator_voice === true && (
                            <Badge tone="green">Sim, representa minha voz</Badge>
                          )}
                          {item.represents_creator_voice === false && (
                            <Badge tone="amber">Ajustado pela criadora</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => sendVoiceFeedback(item, true)}
                          >
                            <ThumbsUp className="h-3.5 w-3.5 text-emerald-600" />
                            Parece comigo
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setCorrectingId(isCorrecting ? null : item.id);
                              setCorrectionText(
                                item.corrected_output || item.response_output
                              );
                              setCorrectionNote(item.feedback_note || "");
                            }}
                          >
                            <ThumbsDown className="h-3.5 w-3.5 text-amber-600" />
                            Corrigir tom
                          </Button>
                        </div>
                      </div>

                      {isCorrecting && (
                        <div className="space-y-3 rounded-xl border border-[#DDD6FE] bg-[#FAF8FF] p-4">
                          <div>
                            <Label>O que não representou sua personalidade?</Label>
                            <Input
                              value={correctionNote}
                              onChange={(e) => setCorrectionNote(e.target.value)}
                              placeholder="Ex.: Ficou formal demais, prefiro algo mais leve..."
                            />
                          </div>
                          <div>
                            <Label>Sua versão corrigida</Label>
                            <Textarea
                              rows={4}
                              value={correctionText}
                              onChange={(e) => setCorrectionText(e.target.value)}
                            />
                          </div>
                          <label className="flex items-center gap-2 text-xs text-[#334155]">
                            <input
                              type="checkbox"
                              checked={saveAsExample}
                              onChange={(e) => setSaveAsExample(e.target.checked)}
                              className="accent-[#172238]"
                            />
                            Salvar versão corrigida nos meus Exemplos Aprovados para futuras sugestões
                          </label>
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setCorrectingId(null)}
                            >
                              Cancelar
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => sendVoiceFeedback(item, false, true)}
                            >
                              <Check className="h-3.5 w-3.5" />
                              Salvar correção
                            </Button>
                          </div>
                        </div>
                      )}
                    </Card>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ABA PERFIL DE COMUNICAÇÃO */
        <Card className="p-6 max-w-3xl">
          <h2 className="text-lg font-bold text-[#172238]">
            Perfil de Comunicação e Identidade
          </h2>
          <p className="mt-1 text-xs text-[#5C667A]">
            Ensine à Assistente como você fala, quais expressões ama e quais palavras nunca usaria.
          </p>

          <form onSubmit={saveCommunicationProfile} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="cp-tone">Tom de voz</Label>
                <Input
                  id="cp-tone"
                  required
                  value={toneOfVoice}
                  onChange={(e) => setToneOfVoice(e.target.value)}
                  placeholder="Ex.: Acolhedor, bem-humorado, direto..."
                />
              </div>
              <div>
                <Label htmlFor="cp-style">Estilo de escrita</Label>
                <Input
                  id="cp-style"
                  required
                  value={writingStyle}
                  onChange={(e) => setWritingStyle(e.target.value)}
                  placeholder="Ex.: Frases curtas, sem jargões, tom de conversa"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="cp-rel">Estilo de relacionamento com o público</Label>
              <Input
                id="cp-rel"
                value={audienceStyle}
                onChange={(e) => setAudienceStyle(e.target.value)}
                placeholder="Ex.: Conversa entre amigas, mentora próxima, bastidores sinceros..."
              />
            </div>

            <div>
              <Label htmlFor="cp-expr">Expressões habituais (separadas por vírgula)</Label>
              <Input
                id="cp-expr"
                value={expressions}
                onChange={(e) => setExpressions(e.target.value)}
                placeholder="Ex.: bora lá, olha só que legal, sem neura"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="cp-pref">Palavras que você costuma utilizar</Label>
                <Input
                  id="cp-pref"
                  value={preferredWords}
                  onChange={(e) => setPreferredWords(e.target.value)}
                  placeholder="Ex.: leveza, prática, real, comunidade"
                />
              </div>
              <div>
                <Label htmlFor="cp-avoid">Palavras que você prefere EVITAR</Label>
                <Input
                  id="cp-avoid"
                  value={avoidedWords}
                  onChange={(e) => setAvoidedWords(e.target.value)}
                  placeholder="Ex.: hack, mindset, imperdível, arrasta pra cima"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="cp-prefs">Preferências adicionais de comunicação</Label>
              <Textarea
                id="cp-prefs"
                rows={2}
                value={commPrefs}
                onChange={(e) => setCommPrefs(e.target.value)}
                placeholder="Ex.: Uso poucos emojis, evito sensacionalismo, prefiro CTAs gentis..."
              />
            </div>

            {/* Exemplos Aprovados */}
            <div className="rounded-xl border border-[#E7EAF0] bg-[#FAFBFD] p-4 space-y-3">
              <Label>Exemplos de textos aprovados por você</Label>
              <div className="space-y-2">
                <Input
                  value={exTitle}
                  onChange={(e) => setExTitle(e.target.value)}
                  placeholder="Título do exemplo (ex.: Legenda de Reels que teve ótima resposta)"
                />
                <Textarea
                  rows={3}
                  value={exText}
                  onChange={(e) => setExText(e.target.value)}
                  placeholder="Cole um trecho de legenda, roteiro ou resposta escrita por você..."
                />
                <Button type="button" variant="secondary" size="sm" onClick={addApprovedExample}>
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar exemplo
                </Button>
              </div>

              {examples.length > 0 && (
                <ul className="space-y-2 pt-2">
                  {examples.map((ex, idx) => (
                    <li
                      key={idx}
                      className="flex items-start justify-between gap-2 rounded-xl border border-[#E7EAF0] bg-white p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#172238]">{ex.title}</p>
                        <p className="mt-1 text-[#5C667A] line-clamp-3">{ex.text}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setExamples((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded-lg p-1 text-[#6B768B] hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex justify-end">
              <Button type="submit" loading={savingProfile}>
                Salvar Perfil de Comunicação
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
