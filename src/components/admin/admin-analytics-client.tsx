"use client";

import React, { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  APPLICATION_STATUSES,
  CREATOR_CATEGORIES,
  FEEDBACK_CATEGORIES,
} from "@/lib/domain/constants";
import { Card, PageHeader, StatCard } from "@/components/ui/primitives";

export function AdminAnalyticsClient({
  applications,
  profiles,
  feedbacks,
  aiCount,
  devTasks,
}: {
  applications: Array<Record<string, unknown>>;
  profiles: Array<Record<string, unknown>>;
  feedbacks: Array<Record<string, unknown>>;
  aiCount: number;
  devTasks: Array<Record<string, unknown>>;
}) {
  const appChart = useMemo(
    () =>
      APPLICATION_STATUSES.map((s) => ({
        name: s.label,
        total: applications.filter((a) => a.status === s.key).length,
      })),
    [applications]
  );

  const feedbackChart = useMemo(
    () =>
      FEEDBACK_CATEGORIES.map((c) => ({
        name: c.label.slice(0, 14),
        total: feedbacks.filter((f) => f.category === c.key).length,
      })),
    [feedbacks]
  );

  const categoryChart = useMemo(
    () =>
      CREATOR_CATEGORIES.map((cat) => ({
        name: cat.label.slice(0, 12),
        total: profiles.filter(
          (p) =>
            Array.isArray(p.creator_categories) &&
            (p.creator_categories as string[]).includes(cat.key)
        ).length,
      })).filter((d) => d.total > 0),
    [profiles]
  );

  const avgResponseHours = useMemo(() => {
    const responded = feedbacks.filter((f) => f.responded_at && f.created_at);
    if (responded.length === 0) return null;
    const sumHours = responded.reduce((acc, f) => {
      const diff =
        (new Date(String(f.responded_at)).getTime() -
          new Date(String(f.created_at)).getTime()) /
        (1000 * 60 * 60);
      return acc + Math.max(0, diff);
    }, 0);
    return (sumHours / responded.length).toFixed(1);
  }, [feedbacks]);

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Indicadores do SaaS"
        subtitle="Métricas reais de adesão, aprovação, uso de IA, feedbacks e velocidade de resposta."
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label="Taxa de aprovação"
          value={
            applications.length > 0
              ? `${Math.round(
                  (applications.filter((a) => a.status === "aprovado").length /
                    applications.length) *
                    100
                )}%`
              : "—"
          }
          tone="green"
        />
        <StatCard
          label="Tempo médio resposta feedback"
          value={avgResponseHours !== null ? `${avgResponseHours}h` : "—"}
          tone="lavender"
        />
        <StatCard
          label="Interações de IA totais"
          value={aiCount}
          hint="Controladas por limite mensal"
        />
        <StatCard
          label="Tarefas internas de produto"
          value={devTasks.length}
          hint={`${devTasks.filter((t) => t.status === "concluida").length} concluída(s)`}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-bold text-[#172238]">
            Solicitações de cadastro por status
          </h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={appChart}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#5C667A" }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#5C667A" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="total" name="Solicitações" fill="#172238" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-sm font-bold text-[#172238]">
            Feedbacks por categoria
          </h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={feedbackChart}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#5C667A" }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#5C667A" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="total" name="Feedbacks" fill="#A78BFA" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {categoryChart.length > 0 && (
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-bold text-[#172238]">
            Distribuição de criadoras por categoria de atuação
          </h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChart}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#5C667A" }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#5C667A" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="total" name="Criadoras" fill="#10B981" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
    </div>
  );
}
