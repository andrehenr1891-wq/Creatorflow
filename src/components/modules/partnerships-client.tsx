"use client";

import React, { useMemo, useState } from "react";
import {
  Building2,
  ChevronRight,
  FileText,
  Handshake,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import {
  CONTENT_FORMATS,
  DELIVERABLE_STATUSES,
  PARTNERSHIP_STAGES,
  PLATFORMS,
  formatCurrencyBRL,
  formatDateBR,
  getPlatformLabel,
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
  StatCard,
  Textarea,
  cn,
} from "@/components/ui/primitives";
import { FileAttachments } from "@/components/ui/file-attachments";
import { useToast } from "@/components/ui/toast";

interface BrandRow {
  [key: string]: unknown;
  id: string;
  name: string;
  segment: string;
  website: string;
  instagram_handle: string;
  notes: string;
}

interface ContactRow {
  [key: string]: unknown;
  id: string;
  brand_id: string | null;
  name: string;
  email: string;
  phone: string;
  role: string;
  organization_type: string;
  organization_name: string;
}

interface ProposalRow {
  id: string;
  direction: string;
  title: string;
  scope: string;
  amount: number | string;
  status: string;
  valid_until: string | null;
}

interface DeliverableRow {
  id: string;
  title: string;
  platform: string;
  format: string;
  due_date: string | null;
  status: string;
}

interface PartnershipRow {
  [key: string]: unknown;
  id: string;
  brand_id: string | null;
  contact_id: string | null;
  title: string;
  stage: string;
  agreed_value: number | string;
  start_date: string | null;
  end_date: string | null;
  contract_notes: string;
  notes: string;
  proposals: ProposalRow[];
  deliverables: DeliverableRow[];
}

export function PartnershipsClient({
  initialPartnerships,
  initialBrands,
  initialContacts,
}: {
  initialPartnerships: Array<Record<string, unknown>>;
  initialBrands: Array<Record<string, unknown>>;
  initialContacts: Array<Record<string, unknown>>;
}) {
  const { notify } = useToast();
  const [tab, setTab] = useState<"funil" | "marcas" | "contatos">("funil");
  const [partnerships, setPartnerships] = useState<PartnershipRow[]>(
    initialPartnerships as PartnershipRow[]
  );
  const [brands, setBrands] = useState<BrandRow[]>(initialBrands as BrandRow[]);
  const [contacts, setContacts] = useState<ContactRow[]>(
    initialContacts as ContactRow[]
  );

  // Partnership Modal
  const [partModalOpen, setPartModalOpen] = useState(false);
  const [editingPart, setEditingPart] = useState<PartnershipRow | null>(null);
  const [pTitle, setPTitle] = useState("");
  const [pBrandId, setPBrandId] = useState("");
  const [pContactId, setPContactId] = useState("");
  const [pStage, setPStage] = useState("lead");
  const [pValue, setPValue] = useState("0");
  const [pStart, setPStart] = useState("");
  const [pEnd, setPEnd] = useState("");
  const [pContractNotes, setPContractNotes] = useState("");
  const [pNotes, setPNotes] = useState("");
  const [savingPart, setSavingPart] = useState(false);

  // Inline proposal & deliverable inside partnership modal
  const [propTitle, setPropTitle] = useState("");
  const [propDirection, setPropDirection] = useState("enviada");
  const [propAmount, setPropAmount] = useState("");
  const [delTitle, setDelTitle] = useState("");
  const [delPlatform, setDelPlatform] = useState("instagram");
  const [delDue, setDelDue] = useState("");

  // Brand Modal
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [bName, setBName] = useState("");
  const [bSegment, setBSegment] = useState("");
  const [bInsta, setBInsta] = useState("");
  const [bWebsite, setBWebsite] = useState("");

  // Contact Modal
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [cName, setCName] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cOrgType, setCOrgType] = useState("marca");
  const [cOrgName, setCOrgName] = useState("");
  const [cRole, setCRole] = useState("");

  const stats = useMemo(() => {
    const pipeline = partnerships
      .filter((p) => !["concluida", "perdida"].includes(p.stage))
      .reduce((acc, p) => acc + Number(p.agreed_value || 0), 0);
    const closed = partnerships
      .filter((p) => ["fechada", "em_execucao", "concluida"].includes(p.stage))
      .reduce((acc, p) => acc + Number(p.agreed_value || 0), 0);
    return { pipeline, closed };
  }, [partnerships]);

  function openNewPartnership(defaultStage = "lead") {
    setEditingPart(null);
    setPTitle("");
    setPBrandId("");
    setPContactId("");
    setPStage(defaultStage);
    setPValue("0");
    setPStart("");
    setPEnd("");
    setPContractNotes("");
    setPNotes("");
    setPartModalOpen(true);
  }

  function openEditPartnership(p: PartnershipRow) {
    setEditingPart(p);
    setPTitle(p.title);
    setPBrandId(p.brand_id || "");
    setPContactId(p.contact_id || "");
    setPStage(p.stage);
    setPValue(String(p.agreed_value || 0));
    setPStart(p.start_date ? String(p.start_date).slice(0, 10) : "");
    setPEnd(p.end_date ? String(p.end_date).slice(0, 10) : "");
    setPContractNotes(p.contract_notes || "");
    setPNotes(p.notes || "");
    setPartModalOpen(true);
  }

  async function savePartnership(e: React.FormEvent) {
    e.preventDefault();
    setSavingPart(true);
    try {
      const payload = {
        title: pTitle,
        brand_id: pBrandId || null,
        contact_id: pContactId || null,
        stage: pStage,
        agreed_value: Number(pValue) || 0,
        start_date: pStart || null,
        end_date: pEnd || null,
        contract_notes: pContractNotes,
        notes: pNotes,
      };
      const url = editingPart
        ? `/api/partnerships/${editingPart.id}`
        : "/api/partnerships";
      const method = editingPart ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao salvar parceria." });
        return;
      }
      if (editingPart) {
        const merged = {
          ...editingPart,
          ...json.data,
          proposals: editingPart.proposals,
          deliverables: editingPart.deliverables,
        };
        setPartnerships((prev) =>
          prev.map((item) => (item.id === editingPart.id ? merged : item))
        );
        notify({ type: "success", title: "Parceria atualizada!" });
      } else {
        setPartnerships((prev) => [json.data, ...prev]);
        notify({ type: "success", title: "Parceria adicionada ao funil!" });
      }
      setPartModalOpen(false);
    } finally {
      setSavingPart(false);
    }
  }

  async function moveStage(p: PartnershipRow, nextStage: string) {
    const res = await fetch(`/api/partnerships/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: nextStage }),
    });
    const json = await res.json();
    if (res.ok) {
      setPartnerships((prev) =>
        prev.map((item) =>
          item.id === p.id
            ? {
                ...item,
                ...json.data,
                proposals: item.proposals,
                deliverables: item.deliverables,
              }
            : item
        )
      );
      notify({ type: "success", title: "Etapa atualizada no funil." });
    }
  }

  async function addProposal() {
    if (!editingPart || propTitle.trim().length < 2) return;
    const res = await fetch("/api/proposals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        partnership_id: editingPart.id,
        direction: propDirection,
        title: propTitle.trim(),
        amount: Number(propAmount) || 0,
        status: propDirection === "enviada" ? "enviada" : "recebida",
      }),
    });
    const json = await res.json();
    if (res.ok) {
      const updated = {
        ...editingPart,
        proposals: [json.data, ...(editingPart.proposals || [])],
      };
      setEditingPart(updated);
      setPartnerships((prev) =>
        prev.map((p) => (p.id === editingPart.id ? updated : p))
      );
      setPropTitle("");
      setPropAmount("");
      notify({ type: "success", title: "Proposta registrada!" });
    }
  }

  async function addDeliverable() {
    if (!editingPart || delTitle.trim().length < 2) return;
    const res = await fetch("/api/deliverables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        partnership_id: editingPart.id,
        title: delTitle.trim(),
        platform: delPlatform,
        format: CONTENT_FORMATS[0],
        due_date: delDue || null,
        status: "pendente",
      }),
    });
    const json = await res.json();
    if (res.ok) {
      const updated = {
        ...editingPart,
        deliverables: [...(editingPart.deliverables || []), json.data],
      };
      setEditingPart(updated);
      setPartnerships((prev) =>
        prev.map((p) => (p.id === editingPart.id ? updated : p))
      );
      setDelTitle("");
      setDelDue("");
      notify({ type: "success", title: "Entregável adicionado!" });
    }
  }

  async function updateDeliverableStatus(delId: string, nextStatus: string) {
    if (!editingPart) return;
    const res = await fetch("/api/deliverables", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: delId, status: nextStatus }),
    });
    if (res.ok) {
      const updated = {
        ...editingPart,
        deliverables: editingPart.deliverables.map((d) =>
          d.id === delId ? { ...d, status: nextStatus } : d
        ),
      };
      setEditingPart(updated);
      setPartnerships((prev) =>
        prev.map((p) => (p.id === editingPart.id ? updated : p))
      );
    }
  }

  async function deletePartnership(id: string) {
    const res = await fetch(`/api/partnerships/${id}`, { method: "DELETE" });
    if (res.ok) {
      setPartnerships((prev) => prev.filter((p) => p.id !== id));
      setPartModalOpen(false);
      notify({ type: "info", title: "Parceria removida." });
    }
  }

  async function saveBrand(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/brands", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: bName,
        segment: bSegment,
        instagram_handle: bInsta,
        website: bWebsite,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify({ type: "error", title: json.error || "Erro ao cadastrar marca." });
      return;
    }
    setBrands((prev) => [...prev, json.data]);
    setBName("");
    setBSegment("");
    setBInsta("");
    setBWebsite("");
    setBrandModalOpen(false);
    notify({ type: "success", title: "Marca cadastrada!" });
  }

  async function saveContact(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: cName,
        email: cEmail,
        phone: cPhone,
        organization_type: cOrgType,
        organization_name: cOrgName,
        role: cRole,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify({ type: "error", title: json.error || "Erro ao cadastrar contato." });
      return;
    }
    setContacts((prev) => [...prev, json.data]);
    setCName("");
    setCEmail("");
    setCPhone("");
    setCOrgName("");
    setCRole("");
    setContactModalOpen(false);
    notify({ type: "success", title: "Contato cadastrado!" });
  }

  const brandMap = useMemo(
    () => new Map(brands.map((b) => [b.id, b.name])),
    [brands]
  );

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="CRM de Parcerias"
        subtitle="Gerencie marcas, agências, propostas enviadas e recebidas, entregáveis e contratos em um funil visual."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setBrandModalOpen(true)}>
              <Building2 className="h-4 w-4" />
              Nova marca
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setContactModalOpen(true)}>
              <Users className="h-4 w-4" />
              Novo contato
            </Button>
            <Button size="sm" onClick={() => openNewPartnership()}>
              <Plus className="h-4 w-4" />
              Nova parceria
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Parcerias no funil" value={partnerships.length} icon={<Handshake className="h-5 w-5" />} tone="lavender" />
        <StatCard label="Em negociação / ativas" value={formatCurrencyBRL(stats.pipeline)} />
        <StatCard label="Total fechado" value={formatCurrencyBRL(stats.closed)} tone="green" />
        <StatCard label="Marcas & contatos" value={`${brands.length} / ${contacts.length}`} icon={<Building2 className="h-5 w-5" />} />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-xl border border-[#E2E6EE] bg-white p-1 w-fit">
        {(
          [
            { id: "funil", label: "Funil Comercial" },
            { id: "marcas", label: `Marcas (${brands.length})` },
            { id: "contatos", label: `Contatos & Agências (${contacts.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer",
              tab === t.id ? "bg-[#172238] text-white" : "text-[#5C667A]"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* FUNIL COMERCIAL */}
      {tab === "funil" && (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {PARTNERSHIP_STAGES.map((stage, idx) => {
            const list = partnerships.filter((p) => p.stage === stage.key);
            const nextStage = PARTNERSHIP_STAGES[idx + 1];
            const stageTotal = list.reduce((a, b) => a + Number(b.agreed_value || 0), 0);

            return (
              <div
                key={stage.key}
                className="flex w-72 shrink-0 flex-col rounded-2xl border border-[#E7EAF0] bg-[#FAFBFD] p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-xs font-bold uppercase tracking-wide text-[#172238]">
                        {stage.label}
                      </h2>
                      <span className="rounded-full bg-[#EDE9FE] px-2 py-0.5 text-[11px] font-bold text-[#4C1D95]">
                        {list.length}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-[#6B768B]">
                      {formatCurrencyBRL(stageTotal)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openNewPartnership(stage.key)}
                    className="rounded-lg p-1 text-[#6B768B] hover:bg-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-2.5">
                  {list.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#DCE1EA] py-6 text-center text-[11px] text-[#9CA6B8]">
                      Sem negociações
                    </p>
                  ) : (
                    list.map((p) => (
                      <Card key={p.id} className="p-3.5 hover:border-[#C7B8FA] transition">
                        <button
                          type="button"
                          onClick={() => openEditPartnership(p)}
                          className="w-full text-left cursor-pointer"
                        >
                          {p.brand_id && brandMap.get(p.brand_id) && (
                            <Badge tone="neutral" className="mb-1.5 text-[10px]">
                              {brandMap.get(p.brand_id)}
                            </Badge>
                          )}
                          <h3 className="text-sm font-semibold text-[#172238]">
                            {p.title}
                          </h3>
                          <p className="mt-1 font-mono text-sm font-bold text-emerald-700">
                            {formatCurrencyBRL(p.agreed_value)}
                          </p>
                          <p className="mt-1 text-[11px] text-[#6B768B]">
                            {p.proposals?.length || 0} proposta(s) •{" "}
                            {p.deliverables?.length || 0} entregável(is)
                          </p>
                        </button>
                        {nextStage && stage.key !== "concluida" && (
                          <div className="mt-3 flex justify-end border-t border-[#EDF0F4] pt-2">
                            <button
                              type="button"
                              onClick={() => moveStage(p, nextStage.key)}
                              className="inline-flex items-center gap-0.5 rounded-lg bg-[#EDE9FE] px-2 py-1 text-[11px] font-semibold text-[#4C1D95] hover:bg-[#DDD6FE] cursor-pointer"
                            >
                              {nextStage.label}
                              <ChevronRight className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </Card>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MARCAS */}
      {tab === "marcas" &&
        (brands.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6 text-[#6D4AFF]" />}
            title="Nenhuma marca cadastrada"
            description="Cadastre marcas com as quais você já trabalhou ou deseja fechar parcerias."
            action={<Button onClick={() => setBrandModalOpen(true)}>Cadastrar marca</Button>}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {brands.map((b) => (
              <Card key={b.id} className="p-4">
                <h3 className="text-base font-bold text-[#172238]">{b.name}</h3>
                {b.segment && <p className="text-xs text-[#6B768B]">{b.segment}</p>}
                {b.instagram_handle && (
                  <p className="mt-1.5 text-xs font-medium text-[#6D4AFF]">
                    {b.instagram_handle}
                  </p>
                )}
              </Card>
            ))}
          </div>
        ))}

      {/* CONTATOS & AGÊNCIAS */}
      {tab === "contatos" &&
        (contacts.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6 text-[#6D4AFF]" />}
            title="Nenhum contato cadastrado"
            description="Centralize assessores, agências de influência e contatos diretos de marketing."
            action={<Button onClick={() => setContactModalOpen(true)}>Cadastrar contato</Button>}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {contacts.map((c) => (
              <Card key={c.id} className="p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#172238]">{c.name}</h3>
                  <Badge tone="lavender">{c.organization_type}</Badge>
                </div>
                {c.organization_name && (
                  <p className="mt-1 text-xs font-medium text-[#4B5568]">
                    {c.organization_name} {c.role ? `• ${c.role}` : ""}
                  </p>
                )}
                {c.email && <p className="mt-1 text-xs text-[#6B768B]">{c.email}</p>}
                {c.phone && <p className="text-xs text-[#6B768B]">{c.phone}</p>}
              </Card>
            ))}
          </div>
        ))}

      {/* MODAL PARCERIA */}
      <Modal
        open={partModalOpen}
        onClose={() => setPartModalOpen(false)}
        title={editingPart ? editingPart.title : "Nova parceria comercial"}
        subtitle="Propostas, entregáveis, valores, prazos e documentos contratuais."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={savePartnership} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="part-title">Título da campanha / parceria</Label>
              <Input
                id="part-title"
                required
                value={pTitle}
                onChange={(e) => setPTitle(e.target.value)}
                placeholder="Ex.: Campanha Verão — 2 Reels + 1 Combo Stories"
              />
            </div>
            <div>
              <Label htmlFor="part-brand">Marca (opcional)</Label>
              <Select
                id="part-brand"
                value={pBrandId}
                onChange={(e) => setPBrandId(e.target.value)}
              >
                <option value="">— Selecionar marca —</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="part-contact">Contato / Agência (opcional)</Label>
              <Select
                id="part-contact"
                value={pContactId}
                onChange={(e) => setPContactId(e.target.value)}
              >
                <option value="">— Selecionar contato —</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="part-stage">Etapa no funil</Label>
              <Select
                id="part-stage"
                value={pStage}
                onChange={(e) => setPStage(e.target.value)}
              >
                {PARTNERSHIP_STAGES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="part-val">Valor negociado (R$)</Label>
              <Input
                id="part-val"
                type="number"
                step="0.01"
                min="0"
                value={pValue}
                onChange={(e) => setPValue(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="part-start">Início</Label>
              <Input
                id="part-start"
                type="date"
                value={pStart}
                onChange={(e) => setPStart(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="part-end">Término / Prazo final</Label>
              <Input
                id="part-end"
                type="date"
                value={pEnd}
                onChange={(e) => setPEnd(e.target.value)}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="part-contract">Termos de contrato / uso de imagem</Label>
            <Textarea
              id="part-contract"
              rows={2}
              value={pContractNotes}
              onChange={(e) => setPContractNotes(e.target.value)}
              placeholder="Prazo de exclusividade, impulsionamento (whitelisting), condição de pagamento..."
            />
          </div>

          {editingPart && (
            <>
              {/* Propostas */}
              <div className="rounded-xl border border-[#E7EAF0] bg-[#FAFBFD] p-4 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#172238]">
                  <FileText className="h-4 w-4 text-[#6D4AFF]" />
                  Propostas recebidas e enviadas ({editingPart.proposals?.length || 0})
                </div>
                <div className="grid gap-2 sm:grid-cols-4">
                  <Select
                    value={propDirection}
                    onChange={(e) => setPropDirection(e.target.value)}
                  >
                    <option value="enviada">Enviada</option>
                    <option value="recebida">Recebida</option>
                  </Select>
                  <Input
                    value={propTitle}
                    onChange={(e) => setPropTitle(e.target.value)}
                    placeholder="Escopo da proposta"
                    className="sm:col-span-2"
                  />
                  <div className="flex gap-1.5">
                    <Input
                      type="number"
                      value={propAmount}
                      onChange={(e) => setPropAmount(e.target.value)}
                      placeholder="R$"
                    />
                    <Button type="button" variant="secondary" onClick={addProposal}>
                      +
                    </Button>
                  </div>
                </div>
                {(editingPart.proposals || []).map((pr) => (
                  <div
                    key={pr.id}
                    className="flex items-center justify-between rounded-lg bg-white border border-[#EDF0F4] px-3 py-2 text-xs"
                  >
                    <div>
                      <Badge tone="lavender" className="mr-2 text-[10px]">
                        {pr.direction}
                      </Badge>
                      <span className="font-medium text-[#172238]">{pr.title}</span>
                    </div>
                    <span className="font-mono font-semibold text-emerald-700">
                      {formatCurrencyBRL(pr.amount)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Entregáveis */}
              <div className="rounded-xl border border-[#E7EAF0] bg-[#FAFBFD] p-4 space-y-3">
                <p className="text-xs font-bold text-[#172238]">
                  Entregáveis contratados ({editingPart.deliverables?.length || 0})
                </p>
                <div className="grid gap-2 sm:grid-cols-4">
                  <Input
                    value={delTitle}
                    onChange={(e) => setDelTitle(e.target.value)}
                    placeholder="Ex.: 1 Reels 45s"
                    className="sm:col-span-2"
                  />
                  <Select
                    value={delPlatform}
                    onChange={(e) => setDelPlatform(e.target.value)}
                  >
                    {PLATFORMS.slice(0, 8).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </Select>
                  <div className="flex gap-1.5">
                    <Input
                      type="date"
                      value={delDue}
                      onChange={(e) => setDelDue(e.target.value)}
                    />
                    <Button type="button" variant="secondary" onClick={addDeliverable}>
                      +
                    </Button>
                  </div>
                </div>
                {(editingPart.deliverables || []).map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white border border-[#EDF0F4] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#172238]">{d.title}</p>
                      <p className="text-[11px] text-[#6B768B]">
                        {getPlatformLabel(d.platform)} • Prazo: {formatDateBR(d.due_date)}
                      </p>
                    </div>
                    <Select
                      value={d.status}
                      onChange={(e) => updateDeliverableStatus(d.id, e.target.value)}
                      className="h-8 w-36 py-1 text-xs"
                    >
                      {DELIVERABLE_STATUSES.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                ))}
              </div>

              <FileAttachments entityType="partnership" entityId={editingPart.id} />
            </>
          )}

          <div className="flex items-center justify-between border-t border-[#EDF0F4] pt-4">
            {editingPart ? (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => deletePartnership(editingPart.id)}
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
                onClick={() => setPartModalOpen(false)}
              >
                Fechar
              </Button>
              <Button type="submit" loading={savingPart}>
                {editingPart ? "Salvar parceria" : "Criar parceria"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* MODAL MARCA */}
      <Modal
        open={brandModalOpen}
        onClose={() => setBrandModalOpen(false)}
        title="Cadastrar marca"
      >
        <form onSubmit={saveBrand} className="space-y-3">
          <div>
            <Label htmlFor="b-name">Nome da marca</Label>
            <Input id="b-name" required value={bName} onChange={(e) => setBName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="b-seg">Segmento</Label>
            <Input id="b-seg" value={bSegment} onChange={(e) => setBSegment(e.target.value)} placeholder="Ex.: Beleza, Tech, Moda..." />
          </div>
          <div>
            <Label htmlFor="b-ig">Instagram</Label>
            <Input id="b-ig" value={bInsta} onChange={(e) => setBInsta(e.target.value)} placeholder="@marca" />
          </div>
          <div>
            <Label htmlFor="b-web">Website</Label>
            <Input id="b-web" value={bWebsite} onChange={(e) => setBWebsite(e.target.value)} placeholder="https://..." />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setBrandModalOpen(false)}>Cancelar</Button>
            <Button type="submit">Salvar marca</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL CONTATO */}
      <Modal
        open={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        title="Cadastrar contato ou agência"
      >
        <form onSubmit={saveContact} className="space-y-3">
          <div>
            <Label htmlFor="c-name">Nome</Label>
            <Input id="c-name" required value={cName} onChange={(e) => setCName(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="c-type">Tipo</Label>
              <Select id="c-type" value={cOrgType} onChange={(e) => setCOrgType(e.target.value)}>
                <option value="marca">Marca</option>
                <option value="agencia">Agência</option>
                <option value="assessoria">Assessoria</option>
                <option value="produtora">Produtora</option>
                <option value="outro">Outro</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="c-org">Empresa / Agência</Label>
              <Input id="c-org" value={cOrgName} onChange={(e) => setCOrgName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="c-email">E-mail</Label>
              <Input id="c-email" type="email" value={cEmail} onChange={(e) => setCEmail(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="c-phone">Telefone / WhatsApp</Label>
              <Input id="c-phone" value={cPhone} onChange={(e) => setCPhone(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="c-role">Cargo</Label>
            <Input id="c-role" value={cRole} onChange={(e) => setCRole(e.target.value)} placeholder="Ex.: Influencer Marketing Manager" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setContactModalOpen(false)}>Cancelar</Button>
            <Button type="submit">Salvar contato</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
