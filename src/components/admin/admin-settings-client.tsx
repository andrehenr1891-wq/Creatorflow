"use client";

import React, { useState } from "react";
import { AlertTriangle, Plug, ShieldCheck } from "lucide-react";
import type { IntegrationAdapterStatus } from "@/lib/integrations/registry";
import { ABUSE_REPORT_CATEGORIES, formatDateBR } from "@/lib/domain/constants";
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

export function AdminSettingsClient({
  initialSettings,
  initialAbuseReports,
  auditLogs,
  plans,
  integrations,
}: {
  initialSettings: Record<string, unknown> | null;
  initialAbuseReports: Array<Record<string, unknown>>;
  auditLogs: Array<Record<string, unknown>>;
  plans: Array<{ code: string; name: string }>;
  integrations: IntegrationAdapterStatus[];
}) {
  const { notify } = useToast();
  const [registrationOpen, setRegistrationOpen] = useState(
    initialSettings?.registration_open !== false
  );
  const [requireApproval, setRequireApproval] = useState(
    initialSettings?.require_manual_approval !== false
  );
  const [defaultPlan, setDefaultPlan] = useState(
    String(initialSettings?.default_partner_plan_code || "partner_free")
  );
  const [defaultAiLimit, setDefaultAiLimit] = useState(
    String(initialSettings?.default_ai_monthly_limit || 80)
  );
  const [welcomeMsg, setWelcomeMsg] = useState(
    String(initialSettings?.welcome_chat_message || "")
  );
  const [supportEmail, setSupportEmail] = useState(
    String(initialSettings?.support_email || "contato@creatorflow.app")
  );
  const [saving, setSaving] = useState(false);

  const [reports, setReports] = useState(initialAbuseReports);

  async function saveGlobalSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registration_open: registrationOpen,
          require_manual_approval: requireApproval,
          default_partner_plan_code: defaultPlan,
          default_ai_monthly_limit: Number(defaultAiLimit) || 80,
          welcome_chat_message: welcomeMsg,
          support_email: supportEmail,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao salvar." });
        return;
      }
      notify({ type: "success", title: "Configurações globais salvas!" });
    } finally {
      setSaving(false);
    }
  }

  async function updateReportStatus(id: string, status: string) {
    const res = await fetch("/api/admin/abuse-reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        status,
        admin_resolution_notes: `Status atualizado para ${status} pela administração.`,
      }),
    });
    if (res.ok) {
      setReports((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status } : r))
      );
      notify({ type: "success", title: "Ocorrência atualizada." });
    }
  }

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Configurações Globais & Segurança"
        subtitle="Governança do SaaS, adaptadores de integrações oficiais, fila de incidentes de segurança e trilha de auditoria."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-bold text-[#172238]">
            Parâmetros Globais da Plataforma
          </h2>
          <form onSubmit={saveGlobalSettings} className="mt-4 space-y-4">
            <label className="flex items-center gap-2 text-xs text-[#334155]">
              <input
                type="checkbox"
                checked={registrationOpen}
                onChange={(e) => setRegistrationOpen(e.target.checked)}
                className="accent-[#172238]"
              />
              Permitir novas solicitações públicas de cadastro
            </label>
            <label className="flex items-center gap-2 text-xs text-[#334155]">
              <input
                type="checkbox"
                checked={requireApproval}
                onChange={(e) => setRequireApproval(e.target.checked)}
                className="accent-[#172238]"
              />
              Exigir aprovação manual do Super Admin antes de liberar acesso
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="gs-plan">Plano padrão na aprovação</Label>
                <Select
                  id="gs-plan"
                  value={defaultPlan}
                  onChange={(e) => setDefaultPlan(e.target.value)}
                >
                  {plans.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="gs-ai">Limite mensal padrão de IA</Label>
                <Input
                  id="gs-ai"
                  type="number"
                  min={0}
                  value={defaultAiLimit}
                  onChange={(e) => setDefaultAiLimit(e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="gs-email">E-mail oficial de suporte</Label>
              <Input
                id="gs-email"
                type="email"
                required
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="gs-welcome">
                Mensagem automática inicial no Chat ao aprovar criadora
              </Label>
              <Textarea
                id="gs-welcome"
                rows={3}
                required
                value={welcomeMsg}
                onChange={(e) => setWelcomeMsg(e.target.value)}
              />
            </div>

            <Button type="submit" loading={saving}>
              Salvar configurações globais
            </Button>
          </form>
        </Card>

        {/* Registro de Adaptadores de Integração */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Plug className="h-4 w-4 text-[#6D4AFF]" />
            <h2 className="text-base font-bold text-[#172238]">
              Adaptadores de Integrações Oficiais
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#5C667A]">
            Arquitetura preparada sem simulações. Cada provedor é ativado apenas com credenciais válidas.
          </p>
          <ul className="mt-4 space-y-2.5">
            {integrations.map((intg) => (
              <li
                key={intg.id}
                className="rounded-xl border border-[#EDF0F4] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#172238]">{intg.name}</span>
                  <Badge
                    tone={
                      intg.configured
                        ? "green"
                        : intg.mode === "requer_aprovacao_oauth"
                        ? "neutral"
                        : "amber"
                    }
                  >
                    {intg.configured
                      ? "Ativo"
                      : intg.mode === "requer_aprovacao_oauth"
                      ? "OAuth futuro"
                      : "Aguardando chaves"}
                  </Badge>
                </div>
                <p className="mt-1 text-[#5C667A]">{intg.notes}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Fila de Denúncias e Incidentes de Segurança */}
      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-rose-600" />
          <h2 className="text-base font-bold text-[#172238]">
            Canal de Denúncias e Resposta a Incidentes ({reports.length})
          </h2>
        </div>
        {reports.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#6B768B]">
            Nenhuma denúncia ou incidente de abuso registrado.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {reports.map((r) => (
              <li
                key={String(r.id)}
                className="flex flex-col gap-2 rounded-xl border border-[#EDF0F4] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone={r.severity === "critica" ? "rose" : "amber"}>
                      {String(r.severity)}
                    </Badge>
                    <Badge tone="neutral">
                      {ABUSE_REPORT_CATEGORIES.find((c) => c.key === r.category)?.label ||
                        String(r.category)}
                    </Badge>
                    <span className="font-mono text-[11px] text-[#6B768B]">
                      {formatDateBR(String(r.created_at))}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#172238]">{String(r.description)}</p>
                </div>
                <Select
                  value={String(r.status)}
                  onChange={(e) => updateReportStatus(String(r.id), e.target.value)}
                  className="h-8 w-44 py-1 text-xs shrink-0"
                >
                  <option value="aberto">Aberto</option>
                  <option value="em_investigacao">Em investigação</option>
                  <option value="resolvido">Resolvido</option>
                  <option value="encerrado">Encerrado</option>
                </Select>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Auditoria Global */}
      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <h2 className="text-base font-bold text-[#172238]">
            Histórico de Ações Administrativas e Auditoria
          </h2>
        </div>
        <ul className="divide-y divide-[#EDF0F4] text-xs">
          {auditLogs.slice(0, 20).map((log) => (
            <li key={String(log.id)} className="flex items-center justify-between py-2">
              <span className="font-mono font-medium text-[#172238]">
                {String(log.action)}
              </span>
              <span className="text-[#6B768B]">
                {String(log.entity_type)} · {formatDateBR(String(log.created_at))}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
