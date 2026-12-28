"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Plus,
  Trash2,
  ArrowRight,
} from "lucide-react";
import { PILOT_FEEDBACK_CATEGORIES, formatDateBR } from "@/lib/domain/constants";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  PageHeader,
  Select,
  StatCard,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface FeedbackRow {
  [key: string]: unknown;
  id: string;
  category: string;
  title: string;
  description: string;
  time_saved_minutes_week: number | null;
  rating: number | null;
  created_at: string;
}

export function PilotClient({
  baselineMetrics,
  weeklyTarget,
  stats,
  initialFeedback,
}: {
  baselineMetrics: Record<string, number | null>;
  weeklyTarget: number;
  stats: {
    ideasCount: number;
    contentsPublished: number;
    contentsActive: number;
    tasksCompleted: number;
    demandsTracked: number;
    partnershipsTracked: number;
    aiInteractionsCount: number;
  };
  initialFeedback: Array<Record<string, unknown>>;
}) {
  const { notify } = useToast();
  const [feedbackList, setFeedbackList] = useState<FeedbackRow[]>(
    initialFeedback as FeedbackRow[]
  );
  const [category, setCategory] = useState("economia_tempo");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [timeSaved, setTimeSaved] = useState("");
  const [rating, setRating] = useState("5");
  const [saving, setSaving] = useState(false);

  const avgMinutesSaved = useMemo(() => {
    const valid = feedbackList
      .map((f) => f.time_saved_minutes_week)
      .filter((v): v is number => typeof v === "number" && v > 0);
    if (valid.length === 0) return 0;
    return Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
  }, [feedbackList]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/pilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          title,
          description,
          time_saved_minutes_week: timeSaved ? Number(timeSaved) : null,
          rating: rating ? Number(rating) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao salvar feedback." });
        return;
      }
      setFeedbackList((prev) => [json.data, ...prev]);
      setTitle("");
      setDescription("");
      setTimeSaved("");
      notify({
        type: "success",
        title: "Feedback do piloto registrado!",
        description: "Obrigada — isso orienta diretamente a evolução do CreatorFlow.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/pilot?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setFeedbackList((prev) => prev.filter((f) => f.id !== id));
    }
  }

  const checklist = [
    { label: "Cadastrar rotina no onboarding", done: true, href: "/onboarding" },
    { label: "Importar ou anotar ideias reais", done: stats.ideasCount > 0, href: "/ideias" },
    { label: "Organizar conteúdos em produção", done: stats.contentsActive + stats.contentsPublished > 0, href: "/producao" },
    { label: "Registrar demandas reais", done: stats.demandsTracked > 0, href: "/demandas" },
    { label: "Cadastrar parcerias no CRM", done: stats.partnershipsTracked > 0, href: "/parcerias" },
    { label: "Testar a Assistente com seu Perfil de Voz", done: stats.aiInteractionsCount > 0, href: "/assistente" },
  ];

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Área do Piloto"
        subtitle="Acompanhe a evolução da sua rotina antes x depois do CreatorFlow e registre feedbacks reais de uso."
      />

      {/* Comparativo Antes x Depois */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label="Rotina anterior"
          value={
            baselineMetrics?.hours_organizing_per_week != null
              ? `${baselineMetrics.hours_organizing_per_week}h/sem`
              : "Não informado"
          }
          hint={
            baselineMetrics?.weekly_published_before != null
              ? `Publicava ${baselineMetrics.weekly_published_before}/sem`
              : "Configure no onboarding"
          }
          icon={<Clock className="h-5 w-5" />}
        />
        <StatCard
          label="Economia percebida"
          value={avgMinutesSaved > 0 ? `${avgMinutesSaved} min/sem` : "—"}
          hint="Média registrada nos feedbacks"
          icon={<ClipboardCheck className="h-5 w-5" />}
          tone="green"
        />
        <StatCard
          label="Tarefas concluídas"
          value={stats.tasksCompleted}
          hint={`${stats.contentsPublished} publicado(s) · meta ${weeklyTarget}/sem`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="lavender"
        />
        <StatCard
          label="Operação centralizada"
          value={`${stats.ideasCount + stats.demandsTracked + stats.partnershipsTracked}`}
          hint={`${stats.ideasCount} ideias · ${stats.demandsTracked} demandas · ${stats.partnershipsTracked} parcerias`}
        />
      </div>

      {/* Checklist da Criadora Piloto */}
      <Card className="p-5">
        <h2 className="text-base font-bold text-[#172238]">
          Jornada de validação do Piloto
        </h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {checklist.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#EDF0F4] bg-[#FAFBFD] px-3.5 py-2.5 text-xs font-medium hover:border-[#C7B8FA]"
            >
              <span className="flex items-center gap-2 text-[#172238]">
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 ${
                    item.done ? "text-emerald-600" : "text-[#CBD5E1]"
                  }`}
                />
                {item.label}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#8B95A8]" />
            </Link>
          ))}
        </div>
      </Card>

      {/* Formulário + Histórico de Feedback */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-base font-bold text-[#172238]">
            Registrar percepção ou feedback do piloto
          </h2>
          <p className="mt-1 text-xs text-[#5C667A]">
            Anote dificuldades, recursos mais úteis, o que achou desnecessário ou quanto tempo economizou.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <Label htmlFor="pf-cat">Tipo de registro</Label>
              <Select
                id="pf-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {PILOT_FEEDBACK_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="pf-title">Resumo</Label>
              <Input
                id="pf-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Conversão de ideia para Kanban economizou muito tempo"
              />
            </div>
            <div>
              <Label htmlFor="pf-desc">Detalhes</Label>
              <Textarea
                id="pf-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Conte o contexto real de uso..."
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="pf-min">Tempo economizado (min/semana, opcional)</Label>
                <Input
                  id="pf-min"
                  type="number"
                  min={0}
                  value={timeSaved}
                  onChange={(e) => setTimeSaved(e.target.value)}
                  placeholder="Ex.: 90"
                />
              </div>
              <div>
                <Label htmlFor="pf-rate">Nota da experiência (1 a 5)</Label>
                <Select
                  id="pf-rate"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                >
                  <option value="5">5 — Excelente</option>
                  <option value="4">4 — Muito bom</option>
                  <option value="3">3 — Regular</option>
                  <option value="2">2 — Precisa melhorar</option>
                  <option value="1">1 — Difícil de usar</option>
                </Select>
              </div>
            </div>
            <Button type="submit" loading={saving}>
              <Plus className="h-4 w-4" />
              Registrar feedback
            </Button>
          </form>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-bold text-[#172238]">
            Diário de feedbacks ({feedbackList.length})
          </h2>
          {feedbackList.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#6B768B]">
              Nenhum feedback registrado ainda durante o piloto.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {feedbackList.map((f) => (
                <li
                  key={f.id}
                  className="rounded-xl border border-[#EDF0F4] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="lavender">
                        {PILOT_FEEDBACK_CATEGORIES.find((c) => c.key === f.category)
                          ?.label ?? f.category}
                      </Badge>
                      {f.time_saved_minutes_week ? (
                        <Badge tone="green">
                          +{f.time_saved_minutes_week} min/sem economizados
                        </Badge>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(f.id)}
                      className="text-[#8B95A8] hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[#172238]">{f.title}</p>
                  {f.description && (
                    <p className="mt-1 text-xs text-[#5C667A]">{f.description}</p>
                  )}
                  <p className="mt-1.5 font-mono text-[11px] text-[#8B95A8]">
                    {formatDateBR(f.created_at)}
                    {f.rating ? ` • Nota ${f.rating}/5` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
