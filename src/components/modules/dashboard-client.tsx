"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CheckCircle2,
  Circle,
  Clapperboard,
  Handshake,
  Inbox,
  Lightbulb,
  Plus,
  Sparkles,
  ArrowRight,
  Clock,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  PRODUCTION_STAGES,
  formatCurrencyBRL,
  formatDateBR,
  getPlatformLabel,
  getProductionStageLabel,
} from "@/lib/domain/constants";
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  StatCard,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface DashboardProps {
  displayName: string;
  niche: string;
  aiConsent: boolean;
  weeklyTarget: number;
  contentItems: Array<Record<string, unknown>>;
  initialTasks: Array<Record<string, unknown>>;
  calendarEntries: Array<Record<string, unknown>>;
  demands: Array<Record<string, unknown>>;
  partnerships: Array<Record<string, unknown>>;
  ideas: Array<Record<string, unknown>>;
  published: Array<Record<string, unknown>>;
}

export function DashboardClient({
  displayName,
  niche,
  aiConsent,
  weeklyTarget,
  contentItems,
  initialTasks,
  calendarEntries,
  demands,
  partnerships,
  ideas,
  published,
}: DashboardProps) {
  const { notify } = useToast();
  const [tasks, setTasks] = useState(initialTasks);
  const [quickTaskTitle, setQuickTaskTitle] = useState("");
  const [addingTask, setAddingTask] = useState(false);

  const todayStr = new Date().toISOString().slice(0, 10);

  const inProduction = useMemo(
    () =>
      contentItems.filter(
        (c) => c.status !== "publicado" && c.status !== "ideia"
      ),
    [contentItems]
  );

  const pendingTasks = useMemo(
    () =>
      tasks.filter(
        (t) => t.status === "pendente" || t.status === "em_andamento"
      ),
    [tasks]
  );

  const openDemands = useMemo(
    () =>
      demands.filter(
        (d) =>
          !["concluida", "recusada", "arquivada"].includes(String(d.status))
      ),
    [demands]
  );

  const commitments = useMemo(
    () =>
      openDemands.filter(
        (d) => d.category === "compromisso" || d.category === "evento"
      ),
    [openDemands]
  );

  const activePartnerships = useMemo(
    () =>
      partnerships.filter(
        (p) => !["concluida", "perdida"].includes(String(p.stage))
      ),
    [partnerships]
  );

  const upcomingCalendar = useMemo(
    () =>
      calendarEntries
        .filter(
          (e) =>
            String(e.scheduled_date || "") >= todayStr &&
            e.status !== "publicado"
        )
        .slice(0, 5),
    [calendarEntries, todayStr]
  );

  const overdueTasks = useMemo(
    () =>
      pendingTasks.filter(
        (t) => t.due_date && String(t.due_date) < todayStr
      ),
    [pendingTasks, todayStr]
  );

  const publishedLast7Days = useMemo(() => {
    const sevenDaysAgo = new Date(`${todayStr}T00:00:00`).getTime() - 7 * 24 * 60 * 60 * 1000;
    return published.filter((p) => {
      const dt = new Date(String(p.published_at || "")).getTime();
      return !Number.isNaN(dt) && dt >= sevenDaysAgo;
    }).length;
  }, [published, todayStr]);

  const stageChartData = useMemo(() => {
    return PRODUCTION_STAGES.slice(0, 8).map((s) => ({
      name: s.label.slice(0, 7),
      total: contentItems.filter((c) => c.status === s.key).length,
    }));
  }, [contentItems]);

  // Sugestões contextuais reais baseadas no estado atual do workspace
  const aiSuggestions = useMemo(() => {
    const tips: Array<{ title: string; detail: string; actionHref: string; actionLabel: string }> = [];

    if (overdueTasks.length > 0) {
      tips.push({
        title: `${overdueTasks.length} tarefa(s) com prazo ultrapassado`,
        detail: "Peça para a Assistente reorganizar suas prioridades da semana sem sobrecarga.",
        actionHref: "/assistente?acao=identificacao_atrasos",
        actionLabel: "Revisar atrasos com IA",
      });
    }

    if (openDemands.length > 0) {
      tips.push({
        title: `${openDemands.length} demanda(s) aguardando encaminhamento`,
        detail: "Prepare rascunhos de resposta profissional no seu tom de voz antes de enviar.",
        actionHref: "/assistente?acao=resposta_comercial",
        actionLabel: "Preparar rascunho",
      });
    }

    const readyIdeas = ideas.filter((i) => i.status === "ready" || i.status === "captured");
    if (readyIdeas.length > 0 && upcomingCalendar.length < weeklyTarget) {
      tips.push({
        title: `Você tem ${readyIdeas.length} ideia(s) prontas para virar calendário`,
        detail: `Sua meta semanal é de ${weeklyTarget} conteúdos. Transforme uma ideia em projeto de produção.`,
        actionHref: "/ideias",
        actionLabel: "Abrir Banco de Ideias",
      });
    }

    if (tips.length === 0) {
      tips.push({
        title: "Rotina sob controle — ótimo momento para planejar a próxima semana",
        detail: "Use a Assistente para gerar ideias ou roteiros alinhados ao seu Perfil de Comunicação.",
        actionHref: "/assistente?acao=planejamento_semanal",
        actionLabel: "Planejar semana",
      });
    }
    return tips.slice(0, 3);
  }, [overdueTasks.length, openDemands.length, ideas, upcomingCalendar.length, weeklyTarget]);

  async function toggleTask(task: Record<string, unknown>) {
    const nextStatus = task.status === "concluida" ? "pendente" : "concluida";
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      const json = await res.json();
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? json.data : t))
      );
      notify({
        type: "success",
        title:
          nextStatus === "concluida"
            ? "Tarefa concluída!"
            : "Tarefa reaberta.",
      });
    }
  }

  async function handleQuickTask(e: React.FormEvent) {
    e.preventDefault();
    if (quickTaskTitle.trim().length < 2) return;
    setAddingTask(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: quickTaskTitle.trim(),
          priority: "media",
          due_date: todayStr,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao adicionar tarefa." });
        return;
      }
      setTasks((prev) => [json.data, ...prev]);
      setQuickTaskTitle("");
      notify({ type: "success", title: "Prioridade adicionada ao seu dia." });
    } finally {
      setAddingTask(false);
    }
  }

  // Indicador de Sobrecarga Operacional (Seção 12 — sem pressão nem gamificação excessiva)
  const overloadSignal = useMemo(() => {
    const in48h = new Date(
      new Date(`${todayStr}T00:00:00`).getTime() + 2 * 24 * 60 * 60 * 1000
    )
      .toISOString()
      .slice(0, 10);
    const dueSoonTasks = pendingTasks.filter(
      (t) => t.due_date && String(t.due_date) <= in48h
    );
    const dueSoonPubs = upcomingCalendar.filter(
      (e) => String(e.scheduled_date || "") <= in48h
    );
    const urgentDemands = openDemands.filter((d) => d.priority === "urgente");
    const loadScore =
      overdueTasks.length * 2 +
      dueSoonTasks.length +
      dueSoonPubs.length +
      urgentDemands.length * 2;

    if (loadScore >= 6) {
      return {
        level: "concentrada" as const,
        label: "Semana concentrada — vale redistribuir",
        detail: `${overdueTasks.length} atraso(s), ${dueSoonTasks.length} tarefa(s) e ${dueSoonPubs.length} publicação(ões) nas próximas 48h. Considere reagendar 1 ou 2 entregas para manter leveza.`,
        tone: "amber" as const,
      };
    }
    if (loadScore >= 3) {
      return {
        level: "atencao" as const,
        label: "Atenção leve aos prazos próximos",
        detail: `${dueSoonTasks.length} tarefa(s) e ${dueSoonPubs.length} publicação(ões) chegando nos próximos 2 dias.`,
        tone: "lavender" as const,
      };
    }
    return {
      level: "equilibrada" as const,
      label: "Ritmo equilibrado",
      detail: "Sem conflitos críticos de prazo detectados para as próximas 48h.",
      tone: "green" as const,
    };
  }, [pendingTasks, upcomingCalendar, openDemands, overdueTasks.length, todayStr]);

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title={`Olá, ${displayName || "Criadora"}`}
        subtitle={
          niche
            ? `Central de comando do seu estúdio de ${niche} — organização leve e no seu ritmo.`
            : "Central de comando: seu dia, produção, demandas, parcerias, sobrecarga e chat com a equipe."
        }
        actions={
          <>
            <Link href="/chat">
              <Button variant="lavender" size="sm">
                Chat com Admin
              </Button>
            </Link>
            <Link href="/ideias">
              <Button variant="secondary" size="sm">
                <Lightbulb className="h-4 w-4 text-[#6D4AFF]" />
                Nova ideia
              </Button>
            </Link>
            <Link href="/producao">
              <Button size="sm">
                <Plus className="h-4 w-4" />
                Novo conteúdo
              </Button>
            </Link>
          </>
        }
      />

      {/* Indicador de Sobrecarga Operacional (Seção 12) */}
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between border-[#E7EAF0]">
        <div className="flex items-start gap-3">
          <Badge tone={overloadSignal.tone}>{overloadSignal.label}</Badge>
          <p className="text-xs text-[#4B5568] leading-relaxed">
            {overloadSignal.detail}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link href="/calendario">
            <Button variant="secondary" size="sm">
              Ajustar prazos
            </Button>
          </Link>
          <Link href="/feedback">
            <Button variant="ghost" size="sm">
              Enviar feedback
            </Button>
          </Link>
        </div>
      </Card>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Em produção"
          value={inProduction.length}
          hint={`Meta semanal: ${weeklyTarget} posts`}
          icon={<Clapperboard className="h-5 w-5" />}
          tone="lavender"
        />
        <StatCard
          label="Tarefas pendentes"
          value={pendingTasks.length}
          hint={
            overdueTasks.length > 0
              ? `${overdueTasks.length} com prazo vencido`
              : "Sem atrasos registrados"
          }
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone={overdueTasks.length === 0 ? "green" : "default"}
        />
        <StatCard
          label="Demandas em aberto"
          value={openDemands.length}
          hint={`${commitments.length} compromisso(s)/evento(s)`}
          icon={<Inbox className="h-5 w-5" />}
        />
        <StatCard
          label="Parcerias ativas"
          value={activePartnerships.length}
          hint={formatCurrencyBRL(
            activePartnerships.reduce(
              (acc, p) => acc + Number(p.agreed_value || 0),
              0
            )
          )}
          icon={<Handshake className="h-5 w-5" />}
          tone="green"
        />
      </div>

      {/* SEÇÃO MEU DIA + ASSISTENTE */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-5 sm:p-6 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#172238]">Meu dia</h2>
              <p className="text-xs text-[#5C667A]">
                Suas prioridades imediatas em um só lugar — simples e sem ruído.
              </p>
            </div>
            <Badge tone="lavender">
              {publishedLast7Days}/{weeklyTarget} publicados nos últimos 7 dias
            </Badge>
          </div>

          <form onSubmit={handleQuickTask} className="mt-4 flex gap-2">
            <Input
              value={quickTaskTitle}
              onChange={(e) => setQuickTaskTitle(e.target.value)}
              placeholder="Adicionar prioridade rápida para hoje (ex.: gravar gancho do Reels)..."
              aria-label="Nova prioridade do dia"
            />
            <Button type="submit" loading={addingTask} className="shrink-0">
              <Plus className="h-4 w-4" />
              Adicionar
            </Button>
          </form>

          <div className="mt-5 space-y-2">
            {tasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D6DCE8] bg-[#F8F9FB] p-6 text-center">
                <p className="text-sm font-medium text-[#172238]">
                  Nenhuma tarefa pendente hoje
                </p>
                <p className="mt-1 text-xs text-[#5C667A]">
                  Adicione uma prioridade acima ou crie tarefas dentro dos seus projetos de produção.
                </p>
              </div>
            ) : (
              tasks.slice(0, 7).map((task) => {
                const done = task.status === "concluida";
                const isLate =
                  !done && task.due_date && String(task.due_date) < todayStr;
                return (
                  <div
                    key={String(task.id)}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#EDF0F4] bg-white px-3.5 py-2.5 transition hover:border-[#D9DEEA]"
                  >
                    <button
                      type="button"
                      onClick={() => toggleTask(task)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                    >
                      {done ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      ) : (
                        <Circle className="h-5 w-5 shrink-0 text-[#9CA6B8]" />
                      )}
                      <span
                        className={
                          done
                            ? "truncate text-sm text-[#8B95A8] line-through"
                            : "truncate text-sm font-medium text-[#172238]"
                        }
                      >
                        {String(task.title)}
                      </span>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      {Boolean(isLate) && <Badge tone="rose">Atrasada</Badge>}
                      {task.due_date ? (
                        <span className="text-xs text-[#6B768B]">
                          {formatDateBR(String(task.due_date))}
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        {/* Sugestões da Assistente Inteligente */}
        <Card className="flex flex-col justify-between p-5 sm:p-6 bg-gradient-to-b from-[#FAF8FF] to-white">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#6D4AFF]">
                  <Sparkles className="h-4 w-4" />
                </div>
                <h2 className="text-base font-bold text-[#172238]">
                  Sugestões da Assistente
                </h2>
              </div>
              <Badge tone={aiConsent ? "green" : "neutral"}>
                {aiConsent ? "IA ativa" : "Consentimento"}
              </Badge>
            </div>
            <p className="mt-2 text-xs text-[#5C667A]">
              Baseadas nos seus dados reais. Nenhuma ação externa é feita sem sua aprovação.
            </p>

            <div className="mt-4 space-y-3">
              {aiSuggestions.map((tip) => (
                <div
                  key={tip.title}
                  className="rounded-xl border border-[#E6E0FA] bg-white p-3.5"
                >
                  <p className="text-xs font-semibold text-[#172238]">{tip.title}</p>
                  <p className="mt-1 text-xs text-[#5C667A] leading-relaxed">
                    {tip.detail}
                  </p>
                  <Link
                    href={tip.actionHref}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#6D4AFF] hover:underline"
                  >
                    {tip.actionLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </div>

          <Link href="/assistente" className="mt-4 block">
            <Button variant="lavender" className="w-full" size="sm">
              Abrir Assistente Inteligente
            </Button>
          </Link>
        </Card>
      </div>

      {/* PRÓXIMAS PUBLICAÇÕES + CONTEÚDOS EM PRODUÇÃO */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#6D4AFF]" />
              <h2 className="text-base font-bold text-[#172238]">
                Próximas publicações
              </h2>
            </div>
            <Link
              href="/calendario"
              className="text-xs font-semibold text-[#6D4AFF] hover:underline"
            >
              Ver calendário
            </Link>
          </div>
          {upcomingCalendar.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#6B768B]">
              Nenhuma publicação agendada nos próximos dias.{" "}
              <Link href="/calendario" className="font-semibold text-[#172238] underline">
                Agendar agora
              </Link>
            </p>
          ) : (
            <ul className="space-y-2.5">
              {upcomingCalendar.map((item) => (
                <li
                  key={String(item.id)}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#EDF0F4] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#172238]">
                      {String(item.title)}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B768B]">
                      {((item.platforms as string[]) || [String(item.platform)])
                        .map(getPlatformLabel)
                        .join(" • ")}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-xs font-semibold text-[#172238]">
                      {formatDateBR(String(item.scheduled_date))}
                    </p>
                    <p className="text-[11px] text-[#6B768B]">
                      {String(item.scheduled_time || "18:00")}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clapperboard className="h-4 w-4 text-[#6D4AFF]" />
              <h2 className="text-base font-bold text-[#172238]">
                Indicador de produção por etapa
              </h2>
            </div>
            <Link
              href="/producao"
              className="text-xs font-semibold text-[#6D4AFF] hover:underline"
            >
              Abrir Kanban
            </Link>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageChartData} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#6B768B", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#6B768B", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #E7EAF0",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="total" name="Conteúdos" fill="#A78BFA" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* DEMANDAS + PARCERIAS + CONTEÚDOS RECENTES */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#172238]">Demandas e compromissos</h3>
            <Link href="/demandas" className="text-xs font-semibold text-[#6D4AFF]">
              Ver todas
            </Link>
          </div>
          {openDemands.length === 0 ? (
            <p className="py-5 text-xs text-[#6B768B]">
              Nenhuma demanda em aberto no momento.
            </p>
          ) : (
            <ul className="space-y-2">
              {openDemands.slice(0, 4).map((d) => (
                <li
                  key={String(d.id)}
                  className="rounded-xl border border-[#EDF0F4] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-[#172238]">
                      {String(d.title)}
                    </p>
                    <Badge tone={d.priority === "urgente" ? "rose" : "lavender"}>
                      {String(d.priority)}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-[#5C667A]">
                    {String(d.contact_name)}
                    {d.due_date ? ` • Prazo: ${formatDateBR(String(d.due_date))}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#172238]">Parcerias em andamento</h3>
            <Link href="/parcerias" className="text-xs font-semibold text-[#6D4AFF]">
              Ver CRM
            </Link>
          </div>
          {activePartnerships.length === 0 ? (
            <p className="py-5 text-xs text-[#6B768B]">
              Nenhuma parceria ativa cadastrada ainda.
            </p>
          ) : (
            <ul className="space-y-2">
              {activePartnerships.slice(0, 4).map((p) => (
                <li
                  key={String(p.id)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#EDF0F4] p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#172238]">
                      {String(p.title)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5C667A]">
                      Etapa: {String(p.stage).replace("_", " ")}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-emerald-700">
                    {formatCurrencyBRL(Number(p.agreed_value || 0))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#172238]">Conteúdos em produção</h3>
            <Link href="/producao" className="text-xs font-semibold text-[#6D4AFF]">
              Gerenciar
            </Link>
          </div>
          {inProduction.length === 0 ? (
            <p className="py-5 text-xs text-[#6B768B]">
              Nenhum conteúdo em produção ativa. Comece convertendo uma ideia!
            </p>
          ) : (
            <ul className="space-y-2">
              {inProduction.slice(0, 4).map((c) => (
                <li
                  key={String(c.id)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#EDF0F4] p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#172238]">
                      {String(c.title)}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#5C667A]">
                      <Clock className="h-3 w-3" />
                      {c.due_date ? formatDateBR(String(c.due_date)) : "Sem prazo"}
                    </p>
                  </div>
                  <Badge tone="lavender">
                    {getProductionStageLabel(String(c.status))}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
