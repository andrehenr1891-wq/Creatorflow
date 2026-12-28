"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Lock,
  Package,
  Plus,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  ABUSE_REPORT_CATEGORIES,
  formatCurrencyBRL,
  formatDateBR,
} from "@/lib/domain/constants";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

export function PrivateBusinessClient({
  authorized,
  adultAgeAffirmed: initialAgeAffirmed,
  initialProfile,
  initialPackages,
  initialAvailability,
  accessLogs,
  initialAbuseReports,
}: {
  authorized: boolean;
  adultAgeAffirmed: boolean;
  initialProfile: Record<string, unknown> | null;
  initialPackages: Array<Record<string, unknown>>;
  initialAvailability: Array<Record<string, unknown>>;
  accessLogs: Array<Record<string, unknown>>;
  initialAbuseReports: Array<Record<string, unknown>>;
}) {
  const { notify } = useToast();
  const [ageAffirmed, setAgeAffirmed] = useState(initialAgeAffirmed);
  const [confirmAdult, setConfirmAdult] = useState(false);
  const [acceptPolicy, setAcceptPolicy] = useState(false);
  const [requesting, setRequesting] = useState(false);

  // Boundaries
  const [boundaries, setBoundaries] = useState(
    String(initialProfile?.professional_boundaries || "")
  );
  const [limits, setLimits] = useState(
    String(initialProfile?.service_limits || "")
  );
  const [hoursNotes, setHoursNotes] = useState(
    String(initialProfile?.working_hours_notes || "")
  );
  const [savingBoundaries, setSavingBoundaries] = useState(false);

  // Packages
  const [packages, setPackages] = useState(initialPackages);
  const [pkgTitle, setPkgTitle] = useState("");
  const [pkgPrice, setPkgPrice] = useState("");
  const [pkgDays, setPkgDays] = useState("3");
  const [pkgTerms, setPkgTerms] = useState("");

  // Availability
  const [availability, setAvailability] = useState(initialAvailability);
  const [avDate, setAvDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [avStart, setAvStart] = useState("10:00");
  const [avEnd, setAvEnd] = useState("18:00");
  const [avNotes, setAvNotes] = useState("");

  // Abuse / Incident Report
  const [reports, setReports] = useState(initialAbuseReports);
  const [repCategory, setRepCategory] = useState("solicitacao_inadequada");
  const [repDesc, setRepDesc] = useState("");
  const [sendingReport, setSendingReport] = useState(false);

  async function requestEligibility(e: React.FormEvent) {
    e.preventDefault();
    setRequesting(true);
    try {
      const res = await fetch("/api/private-business", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "affirm_age_and_request",
          confirm_adult: confirmAdult,
          accept_acceptable_use: acceptPolicy,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Verifique as confirmações." });
        return;
      }
      setAgeAffirmed(true);
      notify({
        type: "success",
        title: "Solicitação de acesso 18+ registrada!",
        description: "O Super Admin pode autorizar sua conta em /admin/criadoras.",
      });
    } finally {
      setRequesting(false);
    }
  }

  async function saveBoundaries(e: React.FormEvent) {
    e.preventDefault();
    setSavingBoundaries(true);
    try {
      const res = await fetch("/api/private-business", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_boundaries",
          professional_boundaries: boundaries,
          service_limits: limits,
          working_hours_notes: hoursNotes,
          privacy_shield_enabled: true,
        }),
      });
      if (res.ok) {
        notify({ type: "success", title: "Limites profissionais e privacidade salvos." });
      }
    } finally {
      setSavingBoundaries(false);
    }
  }

  async function addPackage(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/private-business", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_package",
        title: pkgTitle,
        price_brl: Number(pkgPrice) || 0,
        delivery_days: Number(pkgDays) || 3,
        terms: pkgTerms,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setPackages((prev) => [json.data, ...prev]);
      setPkgTitle("");
      setPkgPrice("");
      setPkgTerms("");
      notify({ type: "success", title: "Pacote comercial criado!" });
    }
  }

  async function addAvailability(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/private-business", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_availability",
        available_date: avDate,
        start_time: avStart,
        end_time: avEnd,
        notes: avNotes,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setAvailability((prev) => [...prev, json.data]);
      setAvNotes("");
      notify({ type: "success", title: "Bloco de disponibilidade salvo!" });
    }
  }

  async function submitAbuseReport(e: React.FormEvent) {
    e.preventDefault();
    setSendingReport(true);
    try {
      const res = await fetch("/api/private-business", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "report_abuse",
          category: repCategory,
          description: repDesc,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao registrar ocorrência." });
        return;
      }
      setReports((prev) => [json.data, ...prev]);
      setRepDesc("");
      notify({
        type: "success",
        title: "Ocorrência registrada com prioridade de segurança.",
      });
    } finally {
      setSendingReport(false);
    }
  }

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Private Business (18+)"
        subtitle="Ambiente segregado de gestão estritamente profissional para criadores adultos elegíveis — privacidade reforçada, limites, pacotes, agenda e canal de segurança."
        actions={
          <Badge tone={authorized ? "green" : "amber"}>
            <Lock className="h-3 w-3" />
            {authorized ? "Ambiente autorizado e segregado" : "Acesso restrito 18+"}
          </Badge>
        }
      />

      {/* Política de Uso Aceitável — obrigatória e transparente */}
      <Card className="border-[#DDD6FE] bg-[#FAF8FF] p-4 text-xs text-[#3B2E6B] space-y-1">
        <p className="font-bold text-[#172238] flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-[#6D4AFF]" />
          Política de Uso Aceitável e Proteção Estrita
        </p>
        <p>
          O CreatorFlow é exclusivamente um <strong>sistema de gestão profissional</strong>.
          É estritamente proibida a hospedagem ou distribuição de material pornográfico/explícito,
          qualquer conteúdo envolvendo menores de idade, conteúdo não consensual ou armazenamento
          desnecessário de materiais íntimos. Os dados deste módulo são segregados por RLS e
          visíveis apenas à titular autorizada.
        </p>
      </Card>

      {!authorized ? (
        <Card className="p-6 max-w-2xl space-y-4">
          <h2 className="text-lg font-bold text-[#172238]">
            Aferição de elegibilidade (18+) e autorização
          </h2>
          {ageAffirmed ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              Sua declaração de maioridade (18+) e aceite da Política de Uso Aceitável foram
              registrados com minimização de dados. Aguarde a autorização administrativa para
              liberação do ambiente segregado.
            </div>
          ) : (
            <form onSubmit={requestEligibility} className="space-y-3">
              <label className="flex items-start gap-2.5 text-xs text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmAdult}
                  onChange={(e) => setConfirmAdult(e.target.checked)}
                  className="mt-0.5 accent-[#172238]"
                />
                <span>
                  Declaro ser pessoa maior de 18 anos e atuar profissionalmente como criador(a) adulto(a).
                </span>
              </label>
              <label className="flex items-start gap-2.5 text-xs text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptPolicy}
                  onChange={(e) => setAcceptPolicy(e.target.checked)}
                  className="mt-0.5 accent-[#172238]"
                />
                <span>
                  Aceito integralmente a Política de Uso Aceitável e concordo em não hospedar
                  materiais íntimos ou explícitos na plataforma.
                </span>
              </label>
              <Button type="submit" loading={requesting}>
                Confirmar maioridade e solicitar liberação
              </Button>
            </form>
          )}
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Limites Profissionais */}
          <Card className="p-5">
            <h2 className="text-base font-bold text-[#172238]">
              Limites Profissionais e Privacidade
            </h2>
            <form onSubmit={saveBoundaries} className="mt-4 space-y-3">
              <div>
                <Label htmlFor="pb-bound">Limites de atendimento e comunicação</Label>
                <Textarea
                  id="pb-bound"
                  rows={3}
                  value={boundaries}
                  onChange={(e) => setBoundaries(e.target.value)}
                  placeholder="Defina claramente o que aceita, o que não faz e regras de contato..."
                />
              </div>
              <div>
                <Label htmlFor="pb-lim">Limites operacionais / capacidade semanal</Label>
                <Textarea
                  id="pb-lim"
                  rows={2}
                  value={limits}
                  onChange={(e) => setLimits(e.target.value)}
                  placeholder="Ex.: Máximo 5 pedidos personalizados por semana, resposta apenas em horário comercial..."
                />
              </div>
              <div>
                <Label htmlFor="pb-hrs">Política de horários e privacidade</Label>
                <Input
                  id="pb-hrs"
                  value={hoursNotes}
                  onChange={(e) => setHoursNotes(e.target.value)}
                  placeholder="Ex.: Seg a Sex 10h–18h · Sem compartilhamento de dados pessoais"
                />
              </div>
              <Button type="submit" loading={savingBoundaries} size="sm">
                Salvar limites profissionais
              </Button>
            </form>
          </Card>

          {/* Pacotes Comerciais */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-[#6D4AFF]" />
              <h2 className="text-base font-bold text-[#172238]">
                Pacotes Comerciais ({packages.length})
              </h2>
            </div>
            <form onSubmit={addPackage} className="space-y-2.5">
              <div className="grid gap-2 sm:grid-cols-3">
                <Input
                  required
                  value={pkgTitle}
                  onChange={(e) => setPkgTitle(e.target.value)}
                  placeholder="Nome do pacote"
                  className="sm:col-span-2"
                />
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={pkgPrice}
                  onChange={(e) => setPkgPrice(e.target.value)}
                  placeholder="R$ Valor"
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <Input
                  type="number"
                  min={0}
                  value={pkgDays}
                  onChange={(e) => setPkgDays(e.target.value)}
                  placeholder="Prazo (dias)"
                />
                <Input
                  value={pkgTerms}
                  onChange={(e) => setPkgTerms(e.target.value)}
                  placeholder="Condições / pagamento antecipado..."
                  className="sm:col-span-2"
                />
              </div>
              <Button type="submit" size="sm" variant="secondary">
                <Plus className="h-3.5 w-3.5" />
                Adicionar pacote
              </Button>
            </form>
            <ul className="space-y-2">
              {packages.map((p) => (
                <li
                  key={String(p.id)}
                  className="flex items-center justify-between rounded-xl border border-[#EDF0F4] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#172238]">{String(p.title)}</p>
                    <p className="text-[#6B768B]">
                      Prazo: {String(p.delivery_days)} dia(s) {p.terms ? `· ${String(p.terms)}` : ""}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-700">
                    {formatCurrencyBRL(Number(p.price_brl || 0))}
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          {/* Agenda de Disponibilidade */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#6D4AFF]" />
              <h2 className="text-base font-bold text-[#172238]">
                Agenda de Disponibilidade
              </h2>
            </div>
            <form onSubmit={addAvailability} className="grid gap-2 sm:grid-cols-4">
              <Input type="date" value={avDate} onChange={(e) => setAvDate(e.target.value)} />
              <Input type="time" value={avStart} onChange={(e) => setAvStart(e.target.value)} />
              <Input type="time" value={avEnd} onChange={(e) => setAvEnd(e.target.value)} />
              <Button type="submit" size="sm">Adicionar</Button>
              <Input
                value={avNotes}
                onChange={(e) => setAvNotes(e.target.value)}
                placeholder="Observação do bloco (opcional)"
                className="sm:col-span-4"
              />
            </form>
            <ul className="space-y-2">
              {availability.map((a) => (
                <li
                  key={String(a.id)}
                  className="flex items-center justify-between rounded-xl border border-[#EDF0F4] px-3 py-2 text-xs"
                >
                  <span>
                    <strong>{formatDateBR(String(a.available_date))}</strong> ·{" "}
                    {String(a.start_time)}–{String(a.end_time)}
                  </span>
                  <Badge tone="lavender">{String(a.status)}</Badge>
                </li>
              ))}
            </ul>
          </Card>

          {/* Histórico de Acessos */}
          <Card className="p-5">
            <h2 className="mb-3 text-base font-bold text-[#172238]">
              Histórico de Acessos ao Ambiente Privado
            </h2>
            <ul className="divide-y divide-[#EDF0F4] text-xs">
              {accessLogs.map((l) => (
                <li key={String(l.id)} className="flex justify-between py-2">
                  <span className="font-mono text-[#172238]">{String(l.action)}</span>
                  <span className="text-[#6B768B]">{formatDateBR(String(l.created_at))}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {/* Canal de Denúncia de Abusos e Ocorrências (sempre disponível) */}
      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-rose-600" />
          <h2 className="text-base font-bold text-[#172238]">
            Canal de Segurança — Denunciar Abusos ou Solicitações Inadequadas
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#5C667A]">
          Registre tentativas de assédio, violação de limites, exposição indevida ou qualquer suspeita de violação legal.
        </p>

        <form onSubmit={submitAbuseReport} className="mt-4 space-y-3 max-w-2xl">
          <div>
            <Label htmlFor="rep-cat">Tipo de ocorrência</Label>
            <Select id="rep-cat" value={repCategory} onChange={(e) => setRepCategory(e.target.value)}>
              {ABUSE_REPORT_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="rep-desc">Relato objetivo da ocorrência</Label>
            <Textarea
              id="rep-desc"
              rows={3}
              required
              value={repDesc}
              onChange={(e) => setRepDesc(e.target.value)}
              placeholder="Descreva o ocorrido sem anexar material íntimo..."
            />
          </div>
          <Button type="submit" variant="danger" size="sm" loading={sendingReport}>
            <AlertTriangle className="h-4 w-4" />
            Registrar ocorrência de segurança
          </Button>
        </form>

        {reports.length > 0 && (
          <ul className="mt-4 space-y-2">
            {reports.map((r) => (
              <li key={String(r.id)} className="flex items-center justify-between rounded-xl border border-[#EDF0F4] px-3.5 py-2.5 text-xs">
                <span className="text-[#172238]">{String(r.description).slice(0, 120)}</span>
                <Badge tone="amber">{String(r.status)}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
