"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clapperboard,
  Clock,
  Columns3,
  History,
  List,
  Plus,
  Trash2,
} from "lucide-react";
import {
  CONTENT_FORMATS,
  PLATFORMS,
  PRIORITY_OPTIONS,
  PRODUCTION_STAGES,
  formatDateBR,
  getPlatformLabel,
  getProductionStageLabel,
} from "@/lib/domain/constants";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  Textarea,
  cn,
} from "@/components/ui/primitives";
import { FileAttachments } from "@/components/ui/file-attachments";
import { useToast } from "@/components/ui/toast";

interface ContentTask {
  id: string;
  title: string;
  status: string;
  due_date: string | null;
}

interface ContentItem {
  [key: string]: unknown;
  id: string;
  title: string;
  description: string;
  objective: string;
  primary_platform: string;
  platforms: string[];
  format: string;
  script: string;
  caption: string;
  hashtags: string[];
  status: string;
  priority: string;
  due_date: string | null;
  history: Array<{ at: string; by: string; action: string }>;
  tasks: ContentTask[];
}

export function ProductionClient({
  initialItems,
  ownerName,
}: {
  initialItems: Array<Record<string, unknown>>;
  ownerName: string;
}) {
  const { notify } = useToast();
  const [items, setItems] = useState<ContentItem[]>(initialItems as ContentItem[]);
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const [platformFilter, setPlatformFilter] = useState("all");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<"geral" | "roteiro" | "tarefas" | "historico">("geral");
  const [editing, setEditing] = useState<ContentItem | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [objective, setObjective] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(["instagram"]);
  const [format, setFormat] = useState<string>(CONTENT_FORMATS[0]);
  const [script, setScript] = useState("");
  const [caption, setCaption] = useState("");
  const [hashtagsText, setHashtagsText] = useState("");
  const [status, setStatus] = useState("ideia");
  const [priority, setPriority] = useState("media");
  const [dueDate, setDueDate] = useState("");
  const [saving, setSaving] = useState(false);

  // Task inside content modal
  const [newTaskTitle, setNewTaskTitle] = useState("");

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (platformFilter === "all") return true;
      const plats = item.platforms?.length ? item.platforms : [item.primary_platform];
      return plats.includes(platformFilter);
    });
  }, [items, platformFilter]);

  function openNewModal(defaultStage = "ideia") {
    setEditing(null);
    setModalTab("geral");
    setTitle("");
    setDescription("");
    setObjective("");
    setSelectedPlatforms(["instagram"]);
    setFormat(CONTENT_FORMATS[0]);
    setScript("");
    setCaption("");
    setHashtagsText("");
    setStatus(defaultStage);
    setPriority("media");
    setDueDate("");
    setNewTaskTitle("");
    setModalOpen(true);
  }

  function openEditModal(item: ContentItem) {
    setEditing(item);
    setModalTab("geral");
    setTitle(item.title);
    setDescription(item.description || "");
    setObjective(item.objective || "");
    setSelectedPlatforms(
      item.platforms?.length ? item.platforms : [item.primary_platform]
    );
    setFormat(item.format || CONTENT_FORMATS[0]);
    setScript(item.script || "");
    setCaption(item.caption || "");
    setHashtagsText((item.hashtags || []).join(" "));
    setStatus(item.status || "ideia");
    setPriority(item.priority || "media");
    setDueDate(item.due_date ? String(item.due_date).slice(0, 10) : "");
    setNewTaskTitle("");
    setModalOpen(true);
  }

  function togglePlatform(id: string) {
    setSelectedPlatforms((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((p) => p !== id)
          : prev
        : [...prev, id]
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        description,
        objective,
        primary_platform: selectedPlatforms[0] || "instagram",
        platforms: selectedPlatforms,
        format,
        script,
        caption,
        hashtags: hashtagsText
          .split(/[\s,]+/)
          .map((h) => h.replace(/^#/, "").trim())
          .filter(Boolean),
        status,
        priority,
        due_date: dueDate || null,
      };

      const url = editing ? `/api/content/${editing.id}` : "/api/content";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao salvar conteúdo." });
        return;
      }

      if (editing) {
        const merged: ContentItem = {
          ...editing,
          ...json.data,
          platforms: selectedPlatforms,
          tasks: editing.tasks || [],
        };
        setItems((prev) => prev.map((i) => (i.id === editing.id ? merged : i)));
        setEditing(merged);
        notify({ type: "success", title: "Conteúdo atualizado!" });
      } else {
        setItems((prev) => [json.data, ...prev]);
        notify({ type: "success", title: "Projeto de conteúdo criado!" });
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function moveStage(item: ContentItem, nextStatus: string) {
    const res = await fetch(`/api/content/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const json = await res.json();
    if (res.ok) {
      setItems((prev) =>
        prev.map((i) =>
          i.id === item.id
            ? { ...i, ...json.data, platforms: i.platforms, tasks: i.tasks }
            : i
        )
      );
      notify({
        type: "success",
        title: `Movido para "${getProductionStageLabel(nextStatus)}"`,
      });
    }
  }

  async function addLinkedTask() {
    if (!editing || newTaskTitle.trim().length < 2) return;
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTaskTitle.trim(),
        content_item_id: editing.id,
        due_date: dueDate || null,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      const updatedTasks = [...(editing.tasks || []), json.data];
      const next = { ...editing, tasks: updatedTasks };
      setEditing(next);
      setItems((prev) => prev.map((i) => (i.id === editing.id ? next : i)));
      setNewTaskTitle("");
    }
  }

  async function toggleLinkedTask(task: ContentTask) {
    if (!editing) return;
    const nextStatus = task.status === "concluida" ? "pendente" : "concluida";
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      const updatedTasks = editing.tasks.map((t) =>
        t.id === task.id ? { ...t, status: nextStatus } : t
      );
      const next = { ...editing, tasks: updatedTasks };
      setEditing(next);
      setItems((prev) => prev.map((i) => (i.id === editing.id ? next : i)));
    }
  }

  async function deleteItem(id: string) {
    const res = await fetch(`/api/content/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((i) => i.id !== id));
      setModalOpen(false);
      notify({ type: "info", title: "Projeto de conteúdo excluído." });
    }
  }

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Produção de Conteúdo"
        subtitle="Acompanhe cada entrega da ideia até a publicação em 9 etapas claras, com roteiro, legenda, tarefas e histórico."
        actions={
          <>
            <Select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="w-36"
            >
              <option value="all">Todas redes</option>
              {PLATFORMS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </Select>
            <div className="flex rounded-xl border border-[#E2E6EE] bg-white p-1">
              <button
                type="button"
                onClick={() => setViewMode("kanban")}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer",
                  viewMode === "kanban"
                    ? "bg-[#EDE9FE] text-[#172238]"
                    : "text-[#5C667A]"
                )}
              >
                <Columns3 className="h-3.5 w-3.5" />
                Kanban
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer",
                  viewMode === "list"
                    ? "bg-[#EDE9FE] text-[#172238]"
                    : "text-[#5C667A]"
                )}
              >
                <List className="h-3.5 w-3.5" />
                Lista
              </button>
            </div>
            <Button size="sm" onClick={() => openNewModal()}>
              <Plus className="h-4 w-4" />
              Novo conteúdo
            </Button>
          </>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Clapperboard className="h-6 w-6 text-[#6D4AFF]" />}
          title="Nenhum conteúdo em produção ainda"
          description="Crie seu primeiro projeto de conteúdo ou converta uma ideia do Banco de Ideias para começar seu fluxo."
          action={
            <Button onClick={() => openNewModal("planejamento")}>
              <Plus className="h-4 w-4" />
              Criar primeiro conteúdo
            </Button>
          }
        />
      ) : viewMode === "kanban" ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {PRODUCTION_STAGES.map((stage, stageIdx) => {
            const stageItems = filtered.filter((i) => i.status === stage.key);
            const nextStage = PRODUCTION_STAGES[stageIdx + 1];

            return (
              <div
                key={stage.key}
                className="flex w-72 shrink-0 flex-col rounded-2xl border border-[#E7EAF0] bg-[#FAFBFD] p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xs font-bold uppercase tracking-wide text-[#172238]">
                        {stage.label}
                      </h2>
                      <span className="rounded-full bg-[#EDE9FE] px-2 py-0.5 text-[11px] font-bold text-[#4C1D95]">
                        {stageItems.length}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openNewModal(stage.key)}
                    className="rounded-lg p-1 text-[#6B768B] hover:bg-white hover:text-[#172238]"
                    title={`Criar em ${stage.label}`}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-2.5">
                  {stageItems.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#DCE1EA] py-6 text-center text-[11px] text-[#9CA6B8]">
                      Sem itens em {stage.label.toLowerCase()}
                    </p>
                  ) : (
                    stageItems.map((item) => (
                      <Card key={item.id} className="p-3.5 hover:border-[#C7B8FA] transition">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="w-full text-left cursor-pointer"
                        >
                          <div className="flex flex-wrap gap-1">
                            {(item.platforms?.length
                              ? item.platforms
                              : [item.primary_platform]
                            ).map((pl) => (
                              <Badge key={pl} tone="lavender" className="text-[10px]">
                                {getPlatformLabel(pl)}
                              </Badge>
                            ))}
                            {item.priority === "urgente" && (
                              <Badge tone="rose" className="text-[10px]">
                                Urgente
                              </Badge>
                            )}
                          </div>
                          <h3 className="mt-2 text-sm font-semibold text-[#172238] leading-snug">
                            {item.title}
                          </h3>
                          <p className="mt-1 text-[11px] text-[#6B768B]">
                            {item.format}
                          </p>
                        </button>

                        <div className="mt-3 flex items-center justify-between border-t border-[#EDF0F4] pt-2.5">
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#6B768B]">
                            <Clock className="h-3 w-3" />
                            {item.due_date ? formatDateBR(item.due_date) : "Sem prazo"}
                          </span>
                          {nextStage && (
                            <button
                              type="button"
                              onClick={() => moveStage(item, nextStage.key)}
                              className="inline-flex items-center gap-0.5 rounded-lg bg-[#EDE9FE] px-2 py-1 text-[11px] font-semibold text-[#4C1D95] hover:bg-[#DDD6FE] cursor-pointer"
                              title={`Avançar para ${nextStage.label}`}
                            >
                              {nextStage.label}
                              <ChevronRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </Card>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EDF0F4] bg-[#F8F9FB] text-xs font-semibold text-[#5C667A]">
                <tr>
                  <th className="px-4 py-3">Conteúdo</th>
                  <th className="px-4 py-3">Plataformas</th>
                  <th className="px-4 py-3">Formato</th>
                  <th className="px-4 py-3">Etapa</th>
                  <th className="px-4 py-3">Prazo</th>
                  <th className="px-4 py-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F4]">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAFBFD]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#172238]">{item.title}</p>
                      <p className="text-xs text-[#6B768B]">
                        Responsável: {ownerName}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {(item.platforms?.length
                        ? item.platforms
                        : [item.primary_platform]
                      )
                        .map(getPlatformLabel)
                        .join(", ")}
                    </td>
                    <td className="px-4 py-3 text-xs">{item.format}</td>
                    <td className="px-4 py-3">
                      <Select
                        value={item.status}
                        onChange={(e) => moveStage(item, e.target.value)}
                        className="h-8 py-1 text-xs w-36"
                      >
                        {PRODUCTION_STAGES.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.label}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-4 py-3 text-xs font-mono">
                      {formatDateBR(item.due_date)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openEditModal(item)}
                      >
                        Abrir
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Modal Completo de Produção */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? editing.title : "Novo projeto de conteúdo"}
        subtitle="Gerencie briefing, roteiro, legenda, checklist de tarefas, arquivos e histórico."
        maxWidth="max-w-2xl"
      >
        <div className="mb-4 flex flex-wrap gap-1 border-b border-[#EDF0F4] pb-3">
          {(
            [
              { id: "geral", label: "Geral" },
              { id: "roteiro", label: "Roteiro & Legenda" },
              ...(editing
                ? [
                    { id: "tarefas", label: `Tarefas (${editing.tasks?.length || 0})` },
                    { id: "historico", label: "Anexos & Histórico" },
                  ]
                : []),
            ] as Array<{ id: "geral" | "roteiro" | "tarefas" | "historico"; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setModalTab(tab.id)}
              className={cn(
                "rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer",
                modalTab === tab.id
                  ? "bg-[#172238] text-white"
                  : "bg-[#F4F5F7] text-[#4B5568] hover:text-[#172238]"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {modalTab === "geral" && (
            <>
              <div>
                <Label htmlFor="prod-title">Título do conteúdo</Label>
                <Input
                  id="prod-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: Tour pela minha rotina semanal de gravações"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="prod-stage">Etapa atual</Label>
                  <Select
                    id="prod-stage"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    {PRODUCTION_STAGES.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="prod-format">Formato</Label>
                  <Select
                    id="prod-format"
                    value={format}
                    onChange={(e) => setFormat(e.target.value)}
                  >
                    {CONTENT_FORMATS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="prod-priority">Prioridade</Label>
                  <Select
                    id="prod-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                  >
                    {PRIORITY_OPTIONS.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="prod-due">Prazo</Label>
                  <Input
                    id="prod-due"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <Label>Plataformas de destino</Label>
                <div className="flex flex-wrap gap-2">
                  {PLATFORMS.slice(0, 9).map((p) => {
                    const active = selectedPlatforms.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => togglePlatform(p.id)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer",
                          active
                            ? "border-[#A78BFA] bg-[#EDE9FE] text-[#172238]"
                            : "border-[#DCE1EA] bg-white text-[#5C667A]"
                        )}
                      >
                        {active && <Check className="h-3 w-3 text-[#6D4AFF]" />}
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <Label htmlFor="prod-obj">Objetivo do conteúdo</Label>
                <Input
                  id="prod-obj"
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  placeholder="Ex.: Educar audiência, gerar salvamentos, entregar publi..."
                />
              </div>

              <div>
                <Label htmlFor="prod-desc">Descrição / Notas de produção</Label>
                <Textarea
                  id="prod-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Cenário, figurino, takes importantes, briefing..."
                />
              </div>
            </>
          )}

          {modalTab === "roteiro" && (
            <>
              <div>
                <Label htmlFor="prod-script">Roteiro completo</Label>
                <Textarea
                  id="prod-script"
                  rows={7}
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  placeholder="Gancho (0-3s): ...\nDesenvolvimento: ...\nChamada para ação (CTA): ..."
                />
              </div>
              <div>
                <Label htmlFor="prod-caption">Legenda</Label>
                <Textarea
                  id="prod-caption"
                  rows={4}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Escreva a legenda no seu tom de voz..."
                />
              </div>
              <div>
                <Label htmlFor="prod-hashtags">Hashtags</Label>
                <Input
                  id="prod-hashtags"
                  value={hashtagsText}
                  onChange={(e) => setHashtagsText(e.target.value)}
                  placeholder="#rotinacriativa #creator #bastidores"
                />
              </div>
            </>
          )}

          {modalTab === "tarefas" && editing && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Adicionar etapa (ex.: gravar B-roll, aprovar com marca)..."
                />
                <Button type="button" variant="secondary" onClick={addLinkedTask}>
                  Adicionar
                </Button>
              </div>
              {(editing.tasks || []).length === 0 ? (
                <p className="py-6 text-center text-xs text-[#6B768B]">
                  Nenhuma subtarefa vinculada a este conteúdo.
                </p>
              ) : (
                <ul className="space-y-2">
                  {editing.tasks.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between rounded-xl border border-[#EDF0F4] px-3 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => toggleLinkedTask(t)}
                        className="flex items-center gap-2.5 text-sm cursor-pointer"
                      >
                        {t.status === "concluida" ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Circle className="h-4 w-4 text-[#9CA6B8]" />
                        )}
                        <span
                          className={
                            t.status === "concluida"
                              ? "line-through text-[#8B95A8]"
                              : "text-[#172238]"
                          }
                        >
                          {t.title}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {modalTab === "historico" && editing && (
            <div className="space-y-4">
              <FileAttachments entityType="content_item" entityId={editing.id} />
              <div className="rounded-xl border border-[#E7EAF0] p-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#172238]">
                  <History className="h-4 w-4 text-[#6D4AFF]" />
                  Histórico de alterações
                </div>
                <ul className="space-y-2 text-xs text-[#5C667A]">
                  {(editing.history || []).map((h, idx) => (
                    <li key={idx} className="flex justify-between gap-2 border-b border-[#F1F3F7] pb-1.5 last:border-0">
                      <span>
                        <strong className="text-[#172238]">{h.by}:</strong> {h.action}
                      </span>
                      <span className="shrink-0 font-mono text-[11px]">
                        {formatDateBR(h.at)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-[#EDF0F4] pt-4">
            {editing ? (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => deleteItem(editing.id)}
              >
                <Trash2 className="h-4 w-4" />
                Excluir
              </Button>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setModalOpen(false)}
              >
                Fechar
              </Button>
              <Button type="submit" loading={saving}>
                {editing ? "Salvar alterações" : "Criar conteúdo"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
