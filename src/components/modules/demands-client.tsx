"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Handshake,
  History,
  Inbox,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import {
  DEMAND_CATEGORIES,
  DEMAND_STATUSES,
  PRIORITY_OPTIONS,
  formatDateBR,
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
} from "@/components/ui/primitives";
import { FileAttachments } from "@/components/ui/file-attachments";
import { useToast } from "@/components/ui/toast";

interface DemandRow {
  [key: string]: unknown;
  id: string;
  title: string;
  contact_name: string;
  contact_email: string;
  description: string;
  category: string;
  custom_category: string;
  priority: string;
  received_at: string;
  due_date: string | null;
  status: string;
  notes: string;
  history: Array<{ at: string; by: string; action: string }>;
}

export function DemandsClient({
  initialDemands,
}: {
  initialDemands: Array<Record<string, unknown>>;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [demands, setDemands] = useState<DemandRow[]>(initialDemands as DemandRow[]);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DemandRow | null>(null);
  const [title, setTitle] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [category, setCategory] = useState("solicitacao_comercial");
  const [customCategory, setCustomCategory] = useState("");
  const [priority, setPriority] = useState("media");
  const [receivedAt, setReceivedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [status, setStatus] = useState("recebida");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    return demands.filter((d) => {
      if (categoryFilter !== "all" && d.category !== categoryFilter) return false;
      if (statusFilter !== "all" && d.status !== statusFilter) return false;
      return true;
    });
  }, [demands, categoryFilter, statusFilter]);

  function openNew() {
    setEditing(null);
    setTitle("");
    setContactName("");
    setContactEmail("");
    setCategory("solicitacao_comercial");
    setCustomCategory("");
    setPriority("media");
    setReceivedAt(new Date().toISOString().slice(0, 10));
    setDueDate("");
    setStatus("recebida");
    setDescription("");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(d: DemandRow) {
    setEditing(d);
    setTitle(d.title);
    setContactName(d.contact_name);
    setContactEmail(d.contact_email || "");
    setCategory(d.category);
    setCustomCategory(d.custom_category || "");
    setPriority(d.priority);
    setReceivedAt(String(d.received_at || "").slice(0, 10));
    setDueDate(d.due_date ? String(d.due_date).slice(0, 10) : "");
    setStatus(d.status);
    setDescription(d.description || "");
    setNotes(d.notes || "");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        contact_name: contactName,
        contact_email: contactEmail,
        category,
        custom_category: customCategory,
        priority,
        received_at: receivedAt,
        due_date: dueDate || null,
        status,
        description,
        notes,
      };
      const url = editing ? `/api/demands/${editing.id}` : "/api/demands";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao salvar demanda." });
        return;
      }
      if (editing) {
        setDemands((prev) => prev.map((d) => (d.id === editing.id ? json.data : d)));
        notify({ type: "success", title: "Demanda atualizada!" });
      } else {
        setDemands((prev) => [json.data, ...prev]);
        notify({ type: "success", title: "Demanda registrada!" });
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function quickStatus(d: DemandRow, nextStatus: string) {
    const res = await fetch(`/api/demands/${d.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const json = await res.json();
    if (res.ok) {
      setDemands((prev) => prev.map((item) => (item.id === d.id ? json.data : item)));
      notify({ type: "success", title: "Status da demanda atualizado." });
    }
  }

  async function convertToPartnership(d: DemandRow) {
    const res = await fetch("/api/partnerships", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `${d.title} — ${d.contact_name}`,
        demand_id: d.id,
        stage: "proposta_recebida",
        notes: d.description || d.notes || "",
      }),
    });
    if (res.ok) {
      notify({
        type: "success",
        title: "Enviada para o CRM de Parcerias!",
        description: "Agora você pode negociar propostas, valores e entregáveis.",
      });
      router.push("/parcerias");
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/demands/${id}`, { method: "DELETE" });
    if (res.ok) {
      setDemands((prev) => prev.filter((d) => d.id !== id));
      setModalOpen(false);
      notify({ type: "info", title: "Demanda removida." });
    }
  }

  function categoryLabel(d: DemandRow) {
    if (d.category === "outra" && d.custom_category) return d.custom_category;
    return DEMAND_CATEGORIES.find((c) => c.key === d.category)?.label ?? d.category;
  }

  function priorityTone(p: string): "rose" | "amber" | "lavender" | "neutral" {
    if (p === "urgente") return "rose";
    if (p === "alta") return "amber";
    if (p === "media") return "lavender";
    return "neutral";
  }

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Central de Demandas"
        subtitle="Registre solicitações comerciais, convites, orçamentos e compromissos do recebimento até a conclusão."
        actions={
          <Button size="sm" onClick={openNew}>
            <Plus className="h-4 w-4" />
            Nova demanda
          </Button>
        }
      />

      <div className="flex items-start gap-3 rounded-2xl border border-[#DDD6FE] bg-[#F8F6FF] px-4 py-3 text-xs text-[#3B2E6B]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#6D4AFF]" />
        <p>
          <strong>Controle humano garantido:</strong> o CreatorFlow nunca envia respostas
          automáticas, aceita propostas ou confirma compromissos sem sua autorização explícita.
        </p>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-2">
        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-52"
        >
          <option value="all">Todas categorias</option>
          {DEMAND_CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </Select>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-44"
        >
          <option value="all">Todos status</option>
          {DEMAND_STATUSES.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-6 w-6 text-[#6D4AFF]" />}
          title="Nenhuma demanda registrada"
          description="Centralize aqui solicitações de marcas, convites para eventos, pedidos de orçamento e compromissos."
          action={
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" />
              Registrar primeira demanda
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((d) => (
            <Card key={d.id} className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="lavender">{categoryLabel(d)}</Badge>
                    <Badge tone={priorityTone(d.priority)}>{d.priority}</Badge>
                  </div>
                  <Select
                    value={d.status}
                    onChange={(e) => quickStatus(d, e.target.value)}
                    className="h-8 w-40 py-1 text-xs"
                  >
                    {DEMAND_STATUSES.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                </div>

                <h3 className="mt-3 text-base font-bold text-[#172238]">{d.title}</h3>
                <p className="mt-1 text-xs font-medium text-[#4B5568]">
                  Contato: {d.contact_name}
                  {d.contact_email ? ` (${d.contact_email})` : ""}
                </p>
                {d.description && (
                  <p className="mt-2 text-xs text-[#5C667A] line-clamp-3 leading-relaxed">
                    {d.description}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-[#6B768B]">
                  <span>Recebida: {formatDateBR(d.received_at)}</span>
                  <span>Prazo: {formatDateBR(d.due_date)}</span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF0F4] pt-3">
                <Button variant="ghost" size="sm" onClick={() => openEdit(d)}>
                  <Pencil className="h-3.5 w-3.5" />
                  Detalhes & Anexos
                </Button>
                {["solicitacao_comercial", "parceria", "publicidade", "orcamento"].includes(
                  d.category
                ) && (
                  <Button
                    variant="lavender"
                    size="sm"
                    onClick={() => convertToPartnership(d)}
                  >
                    <Handshake className="h-3.5 w-3.5" />
                    Abrir no CRM
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Modal Criar / Editar Demanda */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Detalhes da demanda" : "Registrar nova demanda"}
        subtitle="Acompanhe prazo, observações, arquivos e histórico completo."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="dem-title">Assunto / Título</Label>
              <Input
                id="dem-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Proposta de campanha de lançamento — Marca X"
              />
            </div>
            <div>
              <Label htmlFor="dem-contact">Nome do contato / empresa</Label>
              <Input
                id="dem-contact"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Ex.: Mariana (Agência Pulse)"
              />
            </div>
            <div>
              <Label htmlFor="dem-email">E-mail do contato (opcional)</Label>
              <Input
                id="dem-email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="contato@marca.com"
              />
            </div>
            <div>
              <Label htmlFor="dem-cat">Categoria</Label>
              <Select
                id="dem-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {DEMAND_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="dem-priority">Prioridade</Label>
              <Select
                id="dem-priority"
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
            {category === "outra" && (
              <div className="sm:col-span-2">
                <Label htmlFor="dem-custom">Nome da categoria personalizada</Label>
                <Input
                  id="dem-custom"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Ex.: Palestra, Entrevista Podcast..."
                />
              </div>
            )}
            <div>
              <Label htmlFor="dem-rec">Data de recebimento</Label>
              <Input
                id="dem-rec"
                type="date"
                value={receivedAt}
                onChange={(e) => setReceivedAt(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="dem-due">Prazo de retorno / entrega</Label>
              <Input
                id="dem-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="dem-status">Status</Label>
              <Select
                id="dem-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {DEMAND_STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="dem-desc">Descrição da solicitação</Label>
            <Textarea
              id="dem-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalhes do briefing, condições, prazos..."
            />
          </div>

          <div>
            <Label htmlFor="dem-notes">Observações internas</Label>
            <Textarea
              id="dem-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Suas anotações de negociação ou follow-up..."
            />
          </div>

          {editing && (
            <>
              <FileAttachments entityType="demand" entityId={editing.id} />
              <div className="rounded-xl border border-[#E7EAF0] p-3.5">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#172238]">
                  <History className="h-3.5 w-3.5 text-[#6D4AFF]" />
                  Histórico
                </div>
                <ul className="space-y-1.5 text-xs text-[#5C667A]">
                  {(editing.history || []).map((h, i) => (
                    <li key={i} className="flex justify-between gap-2">
                      <span>
                        <strong>{h.by}:</strong> {h.action}
                      </span>
                      <span className="font-mono text-[11px]">{formatDateBR(h.at)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          <div className="flex items-center justify-between border-t border-[#EDF0F4] pt-4">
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
                {editing ? "Salvar alterações" : "Registrar demanda"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
