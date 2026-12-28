"use client";

import React, { useMemo, useState } from "react";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Trash2,
  Check,
} from "lucide-react";
import {
  CALENDAR_STATUSES,
  PLATFORMS,
  formatDateBR,
  getPlatformLabel,
} from "@/lib/domain/constants";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  Textarea,
  cn,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface CalendarEntry {
  [key: string]: unknown;
  id: string;
  content_item_id: string | null;
  title: string;
  platform: string;
  platforms: string[];
  scheduled_date: string;
  scheduled_time: string;
  status: string;
  notes: string;
}

export function CalendarClient({
  initialEntries,
  contentItems,
}: {
  initialEntries: Array<Record<string, unknown>>;
  contentItems: Array<{ id: string; title: string; primary_platform: string }>;
}) {
  const { notify } = useToast();
  const [entries, setEntries] = useState<CalendarEntry[]>(
    initialEntries as CalendarEntry[]
  );
  const [view, setView] = useState<"month" | "week" | "day">("month");
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [platformFilter, setPlatformFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEntry | null>(null);
  const [title, setTitle] = useState("");
  const [contentItemId, setContentItemId] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(["instagram"]);
  const [scheduledDate, setScheduledDate] = useState(() =>
    format(new Date(), "yyyy-MM-dd")
  );
  const [scheduledTime, setScheduledTime] = useState("18:00");
  const [status, setStatus] = useState("planejado");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const todayStr = format(new Date(), "yyyy-MM-dd");

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      const plats = Array.isArray(e.platforms) && e.platforms.length > 0 ? e.platforms : [e.platform];
      if (platformFilter !== "all" && !plats.includes(platformFilter)) return false;
      if (statusFilter !== "all" && e.status !== statusFilter) return false;
      return true;
    });
  }, [entries, platformFilter, statusFilter]);

  const urgentDeadlines = useMemo(() => {
    const in48h = format(addDays(new Date(), 2), "yyyy-MM-dd");
    return entries.filter(
      (e) =>
        e.status !== "publicado" &&
        e.scheduled_date <= in48h
    );
  }, [entries]);

  const monthGridDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursorDate), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(cursorDate), { weekStartsOn: 0 });
    const days: Date[] = [];
    let d = start;
    while (d <= end) {
      days.push(d);
      d = addDays(d, 1);
    }
    return days;
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursorDate, { weekStartsOn: 0 });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [cursorDate]);

  function openNewModal(dateStr?: string) {
    setEditing(null);
    setTitle("");
    setContentItemId("");
    setSelectedPlatforms(["instagram"]);
    setScheduledDate(dateStr || format(cursorDate, "yyyy-MM-dd"));
    setScheduledTime("18:00");
    setStatus("planejado");
    setNotes("");
    setModalOpen(true);
  }

  function openEditModal(entry: CalendarEntry) {
    setEditing(entry);
    setTitle(entry.title);
    setContentItemId(entry.content_item_id || "");
    setSelectedPlatforms(
      Array.isArray(entry.platforms) && entry.platforms.length > 0
        ? entry.platforms
        : [entry.platform]
    );
    setScheduledDate(entry.scheduled_date.slice(0, 10));
    setScheduledTime(entry.scheduled_time || "18:00");
    setStatus(entry.status || "planejado");
    setNotes(entry.notes || "");
    setModalOpen(true);
  }

  function togglePlatform(id: string) {
    setSelectedPlatforms((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((p) => p !== id) : prev;
      }
      return [...prev, id];
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        content_item_id: contentItemId || null,
        platform: selectedPlatforms[0] || "instagram",
        platforms: selectedPlatforms,
        scheduled_date: scheduledDate,
        scheduled_time: scheduledTime,
        status,
        notes,
      };
      const url = editing ? `/api/calendar/${editing.id}` : "/api/calendar";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao salvar agendamento." });
        return;
      }
      if (editing) {
        setEntries((prev) =>
          prev.map((item) => (item.id === editing.id ? json.data : item))
        );
        notify({ type: "success", title: "Agendamento atualizado!" });
      } else {
        setEntries((prev) => [...prev, json.data]);
        notify({ type: "success", title: "Conteúdo agendado no calendário!" });
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function quickReschedule(entry: CalendarEntry, daysOffset: number) {
    const nextDate = format(
      addDays(parseISO(entry.scheduled_date.slice(0, 10)), daysOffset),
      "yyyy-MM-dd"
    );
    const res = await fetch(`/api/calendar/${entry.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scheduled_date: nextDate }),
    });
    const json = await res.json();
    if (res.ok) {
      setEntries((prev) => prev.map((e) => (e.id === entry.id ? json.data : e)));
      notify({
        type: "info",
        title: `Reagendado para ${formatDateBR(nextDate)}`,
      });
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/calendar/${id}`, { method: "DELETE" });
    if (res.ok) {
      setEntries((prev) => prev.filter((e) => e.id !== id));
      setModalOpen(false);
      notify({ type: "info", title: "Agendamento removido." });
    }
  }

  function stepNav(direction: -1 | 1) {
    if (view === "month") {
      setCursorDate((d) => (direction === 1 ? addMonths(d, 1) : subMonths(d, 1)));
    } else if (view === "week") {
      setCursorDate((d) => addDays(d, direction * 7));
    } else {
      setCursorDate((d) => addDays(d, direction));
    }
  }

  function statusTone(s: string): "green" | "lavender" | "amber" | "neutral" {
    if (s === "publicado") return "green";
    if (s === "pronto" || s === "em_producao") return "lavender";
    if (s === "adiado") return "amber";
    return "neutral";
  }

  const dayEntries = (dateStr: string) =>
    filtered.filter((e) => e.scheduled_date.slice(0, 10) === dateStr);

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Planejamento Editorial"
        subtitle="Organize suas publicações por mês, semana ou dia com suporte a múltiplas plataformas."
        actions={
          <Button size="sm" onClick={() => openNewModal()}>
            <Plus className="h-4 w-4" />
            Agendar publicação
          </Button>
        }
      />

      {urgentDeadlines.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-xs font-medium text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>{urgentDeadlines.length} publicação(ões)</strong> com prazo nas próximas 48h ou atrasada(s).
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => openEditModal(urgentDeadlines[0])}
          >
            Revisar primeira
          </Button>
        </div>
      )}

      {/* Barra de controles */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => stepNav(-1)} aria-label="Anterior">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCursorDate(new Date())}
            >
              Hoje
            </Button>
            <Button variant="secondary" size="sm" onClick={() => stepNav(1)} aria-label="Próximo">
              <ChevronRight className="h-4 w-4" />
            </Button>
            <h2 className="ml-2 text-base font-bold capitalize text-[#172238]">
              {view === "day"
                ? format(cursorDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
                : format(cursorDate, "MMMM 'de' yyyy", { locale: ptBR })}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-36"
            >
              <option value="all">Todos status</option>
              {CALENDAR_STATUSES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </Select>
            <div className="flex rounded-xl border border-[#E2E6EE] bg-[#F8F9FB] p-1">
              {(
                [
                  { id: "month", label: "Mês" },
                  { id: "week", label: "Semana" },
                  { id: "day", label: "Dia" },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setView(mode.id)}
                  className={cn(
                    "rounded-lg px-3 py-1 text-xs font-medium cursor-pointer",
                    view === mode.id
                      ? "bg-[#172238] text-white"
                      : "text-[#5C667A] hover:text-[#172238]"
                  )}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* VISUALIZAÇÃO MENSAL */}
      {view === "month" && (
        <Card className="overflow-hidden">
          <div className="grid grid-cols-7 border-b border-[#EDF0F4] bg-[#F8F9FB] text-center text-xs font-semibold text-[#5C667A]">
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
              <div key={d} className="py-2.5">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-[#EDF0F4]">
            {monthGridDays.map((day) => {
              const ds = format(day, "yyyy-MM-dd");
              const list = dayEntries(ds);
              const inMonth = isSameMonth(day, cursorDate);
              const isToday = ds === todayStr;

              return (
                <div
                  key={ds}
                  className={cn(
                    "min-h-[106px] p-1.5 sm:p-2 transition",
                    inMonth ? "bg-white" : "bg-[#FAFBFD] text-[#9CA6B8]"
                  )}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                        isToday ? "bg-[#172238] text-white" : ""
                      )}
                    >
                      {format(day, "d")}
                    </span>
                    <button
                      type="button"
                      onClick={() => openNewModal(ds)}
                      className="rounded p-0.5 text-[#8B95A8] hover:bg-[#EDE9FE] hover:text-[#172238]"
                      title="Agendar neste dia"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-1">
                    {list.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => openEditModal(ev)}
                        className="block w-full truncate rounded-lg border border-[#DDD6FE] bg-[#F6F3FF] px-2 py-1 text-left text-[11px] font-medium text-[#172238] hover:bg-[#EDE9FE] cursor-pointer"
                      >
                        <span className="font-mono text-[10px] text-[#6D4AFF]">
                          {ev.scheduled_time}{" "}
                        </span>
                        {ev.title}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* VISUALIZAÇÃO SEMANAL */}
      {view === "week" && (
        <div className="grid gap-3 md:grid-cols-7">
          {weekDays.map((day) => {
            const ds = format(day, "yyyy-MM-dd");
            const list = dayEntries(ds);
            const isToday = ds === todayStr;
            return (
              <Card
                key={ds}
                className={cn("p-3", isToday && "ring-2 ring-[#A78BFA]")}
              >
                <div className="mb-3 flex items-center justify-between border-b border-[#EDF0F4] pb-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-[#6B768B]">
                      {format(day, "EEE", { locale: ptBR })}
                    </p>
                    <p className="text-base font-bold text-[#172238]">
                      {format(day, "dd/MM")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openNewModal(ds)}
                    className="rounded-lg p-1 text-[#6D4AFF] hover:bg-[#EDE9FE]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <div className="space-y-2">
                  {list.length === 0 ? (
                    <p className="py-4 text-center text-[11px] text-[#9CA6B8]">
                      Livre
                    </p>
                  ) : (
                    list.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-xl border border-[#E7EAF0] bg-[#FAFBFD] p-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => openEditModal(ev)}
                          className="w-full text-left cursor-pointer"
                        >
                          <p className="text-xs font-semibold text-[#172238]">
                            {ev.title}
                          </p>
                          <p className="mt-1 text-[10px] text-[#5C667A]">
                            {ev.scheduled_time} •{" "}
                            {(ev.platforms || [ev.platform])
                              .map(getPlatformLabel)
                              .join(", ")}
                          </p>
                        </button>
                        <div className="mt-2 flex items-center justify-between">
                          <Badge tone={statusTone(ev.status)} className="text-[10px]">
                            {CALENDAR_STATUSES.find((s) => s.key === ev.status)?.label}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => quickReschedule(ev, 1)}
                            className="text-[10px] font-semibold text-[#6D4AFF] hover:underline"
                          >
                            +1 dia
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* VISUALIZAÇÃO DIÁRIA */}
      {view === "day" && (
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-[#172238]">
              Agenda de {format(cursorDate, "EEEE, dd 'de' MMMM", { locale: ptBR })}
            </h3>
            <Button
              size="sm"
              onClick={() => openNewModal(format(cursorDate, "yyyy-MM-dd"))}
            >
              <Plus className="h-4 w-4" />
              Agendar neste dia
            </Button>
          </div>
          {dayEntries(format(cursorDate, "yyyy-MM-dd")).length === 0 ? (
            <div className="py-10 text-center">
              <CalendarDays className="mx-auto h-8 w-8 text-[#A78BFA]" />
              <p className="mt-2 text-sm font-medium text-[#172238]">
                Nenhuma publicação agendada para este dia.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {dayEntries(format(cursorDate, "yyyy-MM-dd")).map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-col gap-3 rounded-2xl border border-[#E7EAF0] p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#6D4AFF]">
                        <Clock className="h-3.5 w-3.5" />
                        {ev.scheduled_time}
                      </span>
                      <Badge tone={statusTone(ev.status)}>
                        {CALENDAR_STATUSES.find((s) => s.key === ev.status)?.label}
                      </Badge>
                    </div>
                    <h4 className="mt-1.5 text-base font-bold text-[#172238]">
                      {ev.title}
                    </h4>
                    <p className="mt-1 text-xs text-[#5C667A]">
                      Plataformas:{" "}
                      {(ev.platforms || [ev.platform])
                        .map(getPlatformLabel)
                        .join(" • ")}
                    </p>
                    {ev.notes && (
                      <p className="mt-1 text-xs text-[#6B768B]">{ev.notes}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => quickReschedule(ev, 1)}
                    >
                      Adiar +1 dia
                    </Button>
                    <Button
                      variant="lavender"
                      size="sm"
                      onClick={() => openEditModal(ev)}
                    >
                      Editar
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Modal Agendar / Editar */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Editar agendamento" : "Agendar no calendário editorial"}
        subtitle="Um mesmo conteúdo pode ser destinado a várias plataformas."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {contentItems.length > 0 && (
            <div>
              <Label htmlFor="cal-link">Vincular a projeto de produção (opcional)</Label>
              <Select
                id="cal-link"
                value={contentItemId}
                onChange={(e) => {
                  const id = e.target.value;
                  setContentItemId(id);
                  const found = contentItems.find((c) => c.id === id);
                  if (found && !title) {
                    setTitle(found.title);
                    setSelectedPlatforms([found.primary_platform]);
                  }
                }}
              >
                <option value="">— Nenhum projeto vinculado —</option>
                {contentItems.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div>
            <Label htmlFor="cal-title">Título da publicação</Label>
            <Input
              id="cal-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Reels — Rotina de gravação em lote"
            />
          </div>

          <div>
            <Label>Plataformas de destino (multiplataforma)</Label>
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

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="cal-date">Data</Label>
              <Input
                id="cal-date"
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="cal-time">Horário</Label>
              <Input
                id="cal-time"
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="cal-status">Status</Label>
              <Select
                id="cal-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {CALENDAR_STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="cal-notes">Observações e lembretes</Label>
            <Textarea
              id="cal-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="CTA, horário de stories de apoio, aprovação de marca..."
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            {editing ? (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => handleDelete(editing.id)}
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
                Cancelar
              </Button>
              <Button type="submit" loading={saving}>
                {editing ? "Salvar alterações" : "Agendar"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
