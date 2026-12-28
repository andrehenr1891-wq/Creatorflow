"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  MessageSquareHeart,
  Wrench,
} from "lucide-react";
import {
  DEV_TASK_STATUSES,
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  formatDateBR,
} from "@/lib/domain/constants";
import {
  Badge,
  Button,
  Card,
  Label,
  Modal,
  PageHeader,
  Select,
  StatCard,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface FeedbackRow {
  [key: string]: unknown;
  id: string;
  creator_name: string;
  title: string;
  description: string;
  category: string;
  suggested_priority: string;
  status: string;
  admin_response: string;
  responded_at: string | null;
  internal_task_id: string | null;
  created_at: string;
}

interface DevTaskRow {
  [key: string]: unknown;
  id: string;
  feedback_id: string | null;
  title: string;
  priority: string;
  status: string;
  created_at: string;
}

export function AdminFeedbackClient({
  initialFeedbacks,
  initialDevTasks,
}: {
  initialFeedbacks: Array<Record<string, unknown>>;
  initialDevTasks: Array<Record<string, unknown>>;
}) {
  const { notify } = useToast();
  const [feedbacks, setFeedbacks] = useState<FeedbackRow[]>(
    initialFeedbacks as FeedbackRow[]
  );
  const [devTasks, setDevTasks] = useState<DevTaskRow[]>(
    initialDevTasks as DevTaskRow[]
  );
  const [catFilter, setCatFilter] = useState("all");
  const [selected, setSelected] = useState<FeedbackRow | null>(null);
  const [status, setStatus] = useState("em_analise");
  const [response, setResponse] = useState("");
  const [createTask, setCreateTask] = useState(false);
  const [saving, setSaving] = useState(false);

  const metrics = useMemo(() => {
    const resolved = feedbacks.filter((f) => f.status === "implementado").length;
    const problems = feedbacks.filter(
      (f) => f.category === "problema_tecnico" || f.category === "dificuldade_uso"
    ).length;
    const features = feedbacks.filter(
      (f) => f.category === "solicitacao_funcionalidade" || f.category === "sugestao"
    ).length;
    const responded = feedbacks.filter((f) => f.responded_at);
    const avgHours =
      responded.length > 0
        ? (
            responded.reduce((acc, f) => {
              const hrs =
                (new Date(String(f.responded_at)).getTime() -
                  new Date(f.created_at).getTime()) /
                (1000 * 60 * 60);
              return acc + Math.max(0, hrs);
            }, 0) / responded.length
          ).toFixed(1)
        : "—";
    return { resolved, problems, features, avgHours };
  }, [feedbacks]);

  const filtered = useMemo(() => {
    return feedbacks.filter((f) =>
      catFilter === "all" ? true : f.category === catFilter
    );
  }, [feedbacks, catFilter]);

  function openManage(f: FeedbackRow) {
    setSelected(f);
    setStatus(f.status);
    setResponse(f.admin_response || "");
    setCreateTask(false);
  }

  async function handleUpdateFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/feedback/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          admin_response: response,
          create_dev_task: createTask,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao responder feedback." });
        return;
      }
      setFeedbacks((prev) =>
        prev.map((f) =>
          f.id === selected.id
            ? {
                ...f,
                ...json.data.feedback,
                creator_name: selected.creator_name,
              }
            : f
        )
      );
      if (createTask && json.data.internalTaskId) {
        const tasksRes = await fetch("/api/admin/dev-tasks");
        const tasksJson = await tasksRes.json();
        if (tasksRes.ok) setDevTasks(tasksJson.data || []);
      }
      setSelected(null);
      notify({
        type: "success",
        title: createTask
          ? "Feedback respondido e convertido em tarefa interna!"
          : "Feedback atualizado e criadora notificada!",
      });
    } finally {
      setSaving(false);
    }
  }

  async function updateDevTaskStatus(id: string, nextStatus: string) {
    const res = await fetch("/api/admin/dev-tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: nextStatus }),
    });
    if (res.ok) {
      setDevTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status: nextStatus } : t))
      );
    }
  }

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Central Administrativa de Feedbacks"
        subtitle="Analise tendências, responda às criadoras, acompanhe tempo de resposta e transforme feedbacks em tarefas internas de desenvolvimento."
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Sugestões & Recursos" value={metrics.features} icon={<MessageSquareHeart className="h-5 w-5" />} tone="lavender" />
        <StatCard label="Problemas & Dificuldades" value={metrics.problems} />
        <StatCard label="Implementados" value={metrics.resolved} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" />
        <StatCard label="Tempo médio resposta" value={metrics.avgHours === "—" ? "—" : `${metrics.avgHours}h`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="flex items-center gap-2">
            <Select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="w-60"
            >
              <option value="all">Todas as categorias</option>
              {FEEDBACK_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </Select>
          </div>

          {filtered.length === 0 ? (
            <Card className="p-8 text-center text-xs text-[#6B768B]">
              Nenhum feedback registrado nesta categoria ainda.
            </Card>
          ) : (
            filtered.map((f) => {
              const statusMeta =
                FEEDBACK_STATUSES.find((s) => s.key === f.status) ||
                FEEDBACK_STATUSES[0];
              return (
                <Card key={f.id} className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      <Badge tone="neutral">
                        {FEEDBACK_CATEGORIES.find((c) => c.key === f.category)?.label}
                      </Badge>
                      {f.internal_task_id && (
                        <Badge tone="lavender">Tarefa interna vinculada</Badge>
                      )}
                    </div>
                    <span className="font-mono text-xs text-[#6B768B]">
                      {formatDateBR(f.created_at)}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#172238]">{f.title}</h3>
                  <p className="text-xs font-medium text-[#6D4AFF]">
                    Enviado por: {f.creator_name} · Prioridade sugerida: {f.suggested_priority}
                  </p>
                  <p className="text-xs text-[#4B5568]">{f.description}</p>
                  <div className="flex justify-end pt-2 border-t border-[#EDF0F4]">
                    <Button size="sm" variant="lavender" onClick={() => openManage(f)}>
                      Responder / Encaminhar
                    </Button>
                  </div>
                </Card>
              );
            })
          )}
        </div>

        {/* Tarefas Internas de Desenvolvimento */}
        <Card className="p-5 lg:col-span-4 h-fit">
          <div className="flex items-center gap-2 mb-3">
            <ClipboardList className="h-4 w-4 text-[#6D4AFF]" />
            <h2 className="text-sm font-bold text-[#172238]">
              Tarefas Internas de Produto ({devTasks.length})
            </h2>
          </div>
          {devTasks.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#6B768B]">
              Converta feedbacks das criadoras em tarefas internas para priorizar o roadmap.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {devTasks.map((t) => (
                <li key={t.id} className="rounded-xl border border-[#EDF0F4] p-3 text-xs space-y-2">
                  <p className="font-semibold text-[#172238]">{t.title}</p>
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="neutral">{t.priority}</Badge>
                    <Select
                      value={t.status}
                      onChange={(e) => updateDevTaskStatus(t.id, e.target.value)}
                      className="h-7 w-36 py-0.5 text-[11px]"
                    >
                      {DEV_TASK_STATUSES.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Modal Gerenciar Feedback */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title || "Responder feedback"}
        subtitle={`Criadora: ${selected?.creator_name || ""}`}
      >
        {selected && (
          <form onSubmit={handleUpdateFeedback} className="space-y-4">
            <p className="rounded-xl bg-[#FAFBFD] p-3 text-xs text-[#4B5568]">
              {selected.description}
            </p>
            <div>
              <Label htmlFor="adm-fb-status">Status</Label>
              <Select
                id="adm-fb-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {FEEDBACK_STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="adm-fb-resp">Resposta para a criadora</Label>
              <Textarea
                id="adm-fb-resp"
                rows={3}
                value={response}
                onChange={(e) => setResponse(e.target.value)}
                placeholder="Agradeça o envio e informe o encaminhamento..."
              />
            </div>
            {!selected.internal_task_id && (
              <label className="flex items-center gap-2 rounded-xl border border-[#DDD6FE] bg-[#FAF8FF] p-3 text-xs font-medium text-[#172238] cursor-pointer">
                <input
                  type="checkbox"
                  checked={createTask}
                  onChange={(e) => setCreateTask(e.target.checked)}
                  className="accent-[#172238]"
                />
                <Wrench className="h-4 w-4 text-[#6D4AFF]" />
                Transformar este feedback em tarefa interna de desenvolvimento
              </label>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setSelected(null)}>
                Cancelar
              </Button>
              <Button type="submit" loading={saving}>
                Salvar e notificar criadora
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
