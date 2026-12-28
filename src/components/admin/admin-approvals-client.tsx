"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  MessageSquareMore,
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  APPLICATION_STATUSES,
  CREATOR_CATEGORIES,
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
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface ApplicationRow {
  [key: string]: unknown;
  id: string;
  user_id: string;
  full_name: string;
  professional_name: string;
  email: string;
  content_types: string[];
  creator_categories: string[];
  platforms: string[];
  profile_links: Array<{ platform: string; url: string }>;
  followers_estimate: string;
  main_challenges: string;
  platform_goals: string;
  status: string;
  admin_notes: string;
  info_request_message: string;
  creator_additional_info: string;
  rejection_reason: string;
  allow_resubmission: boolean;
  requests_private_business?: boolean;
  adult_age_affirmed?: boolean;
  created_at: string;
  reviewed_at: string | null;
}

export function AdminApprovalsClient({
  initialApplications,
  plans,
}: {
  initialApplications: Array<Record<string, unknown>>;
  plans: Array<{ code: string; name: string }>;
}) {
  const { notify } = useToast();
  const [applications, setApplications] = useState<ApplicationRow[]>(
    initialApplications as ApplicationRow[]
  );
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<ApplicationRow | null>(null);

  const [adminNotes, setAdminNotes] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [allowResubmission, setAllowResubmission] = useState(true);
  const [planCode, setPlanCode] = useState("partner_free");
  const [processing, setProcessing] = useState(false);

  const filtered = useMemo(() => {
    return applications.filter((a) => {
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${a.full_name} ${a.professional_name} ${a.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [applications, statusFilter, search]);

  function openReview(app: ApplicationRow) {
    setSelected(app);
    setAdminNotes(app.admin_notes || "");
    setInfoMessage(app.info_request_message || "");
    setRejectionReason(app.rejection_reason || "");
    setAllowResubmission(app.allow_resubmission !== false);
    setPlanCode("partner_free");
  }

  async function submitDecision(
    action: "em_analise" | "aguardando_informacoes" | "aprovar" | "rejeitar"
  ) {
    if (!selected) return;
    setProcessing(true);
    try {
      const res = await fetch(`/api/admin/applications/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          admin_notes: adminNotes,
          info_request_message: infoMessage,
          rejection_reason: rejectionReason,
          allow_resubmission: allowResubmission,
          plan_code: planCode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao processar decisão." });
        return;
      }
      const updatedApp = json.data.application || json.data;
      setApplications((prev) =>
        prev.map((a) => (a.id === selected.id ? { ...a, ...updatedApp } : a))
      );
      setSelected(null);
      notify({
        type: "success",
        title:
          action === "aprovar"
            ? "Criadora aprovada! Plano Founders e Chat liberados."
            : action === "rejeitar"
            ? "Solicitação rejeitada com registro administrativo."
            : action === "aguardando_informacoes"
            ? "Pedido de informações enviado à criadora."
            : "Marcada como Em análise.",
      });
    } finally {
      setProcessing(false);
    }
  }

  function categoryLabel(key: string) {
    return CREATOR_CATEGORIES.find((c) => c.key === key)?.label ?? key;
  }

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Aprovação de Cadastros"
        subtitle="Analise cada solicitação, solicite informações adicionais, rejeite respeitosamente ou aprove vinculando ao plano gratuito Founders."
      />

      <div className="flex flex-wrap gap-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome ou e-mail..."
          className="max-w-xs"
        />
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-52"
        >
          <option value="all">Todos os status</option>
          {APPLICATION_STATUSES.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="h-6 w-6 text-[#6D4AFF]" />}
          title="Nenhuma solicitação encontrada"
          description="Quando novas criadoras se cadastrarem na página pública, as solicitações aparecerão aqui automaticamente."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((app) => {
            const statusMeta =
              APPLICATION_STATUSES.find((s) => s.key === app.status) ||
              APPLICATION_STATUSES[0];
            return (
              <Card key={app.id} className="p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-[#172238]">
                        {app.professional_name || app.full_name}
                      </h3>
                      <p className="text-xs text-[#6B768B]">
                        {app.full_name} · {app.email}
                      </p>
                    </div>
                    <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(app.creator_categories || []).map((c) => (
                      <Badge key={c} tone="lavender">
                        {categoryLabel(c)}
                      </Badge>
                    ))}
                    {(app.platforms || []).map((p) => (
                      <Badge key={p} tone="neutral">
                        {getPlatformLabel(p)}
                      </Badge>
                    ))}
                  </div>

                  {app.followers_estimate && (
                    <p className="mt-2 text-xs text-[#4B5568]">
                      <strong>Seguidores:</strong> {app.followers_estimate}
                    </p>
                  )}
                  {app.main_challenges && (
                    <p className="mt-1.5 text-xs text-[#5C667A] line-clamp-2">
                      <strong>Dificuldades:</strong> {app.main_challenges}
                    </p>
                  )}
                  {app.creator_additional_info && (
                    <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
                      <strong>Complemento enviado:</strong> {app.creator_additional_info}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-[#EDF0F4] pt-3">
                  <span className="font-mono text-[11px] text-[#6B768B]">
                    Enviada em {formatDateBR(app.created_at)}
                  </span>
                  <Button size="sm" onClick={() => openReview(app)}>
                    Analisar & Decidir
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal de Análise Administrativa */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Análise — ${selected?.professional_name || selected?.full_name || ""}`}
        subtitle={selected?.email}
        maxWidth="max-w-2xl"
      >
        {selected && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E7EAF0] bg-[#FAFBFD] p-4 space-y-2 text-xs">
              <p>
                <strong>Nome completo:</strong> {selected.full_name}
              </p>
              <p>
                <strong>Categorias:</strong>{" "}
                {(selected.creator_categories || []).map(categoryLabel).join(", ") || "Não informado"}
              </p>
              <p>
                <strong>Tipos de conteúdo:</strong>{" "}
                {(selected.content_types || []).join(", ") || "Não informado"}
              </p>
              <p>
                <strong>Dificuldades:</strong> {selected.main_challenges || "—"}
              </p>
              <p>
                <strong>Objetivos:</strong> {selected.platform_goals || "—"}
              </p>
              {Array.isArray(selected.profile_links) &&
                selected.profile_links.length > 0 && (
                  <div>
                    <strong>Links públicos:</strong>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {selected.profile_links.map((l, i) => (
                        <a
                          key={i}
                          href={l.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#6D4AFF] hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          {getPlatformLabel(l.platform)}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              {selected.requests_private_business && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-amber-900">
                  Solicitou acesso ao módulo <strong>Private Business (18+)</strong> (aferição etária declarada:{" "}
                  {selected.adult_age_affirmed ? "Sim" : "Não"}). Você poderá autorizar separadamente em Criadoras.
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="rev-plan">Plano a vincular na aprovação</Label>
              <Select
                id="rev-plan"
                value={planCode}
                onChange={(e) => setPlanCode(e.target.value)}
              >
                {plans.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <Label htmlFor="rev-notes">Observações internas (visíveis apenas ao Super Admin)</Label>
              <Textarea
                id="rev-notes"
                rows={2}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Notas sobre perfil, fit com turma Founders..."
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="rev-info">Mensagem para solicitar informações adicionais</Label>
                <Textarea
                  id="rev-info"
                  rows={2}
                  value={infoMessage}
                  onChange={(e) => setInfoMessage(e.target.value)}
                  placeholder="Ex.: Poderia enviar o link do seu canal principal?"
                />
              </div>
              <div>
                <Label htmlFor="rev-rej">Mensagem respeitosa em caso de rejeição</Label>
                <Textarea
                  id="rev-rej"
                  rows={2}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Ex.: No momento estamos priorizando criadoras com produção ativa..."
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#334155]">
              <input
                type="checkbox"
                checked={allowResubmission}
                onChange={(e) => setAllowResubmission(e.target.checked)}
                className="accent-[#172238]"
              />
              Permitir nova solicitação futura caso seja rejeitada
            </label>

            <div className="flex flex-wrap justify-between gap-2 border-t border-[#EDF0F4] pt-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  loading={processing}
                  onClick={() => submitDecision("rejeitar")}
                >
                  <XCircle className="h-4 w-4" />
                  Rejeitar
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={processing}
                  onClick={() => submitDecision("aguardando_informacoes")}
                >
                  <MessageSquareMore className="h-4 w-4" />
                  Pedir info
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={processing}
                  onClick={() => submitDecision("em_analise")}
                >
                  Em análise
                </Button>
              </div>
              <Button
                loading={processing}
                onClick={() => submitDecision("aprovar")}
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Aprovar e liberar acesso
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
