"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Download,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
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
import { FileAttachments } from "@/components/ui/file-attachments";
import { useToast } from "@/components/ui/toast";

interface SocialRow {
  [key: string]: unknown;
  id: string;
  platform: string;
  handle: string;
  profile_url: string;
  followers_count: number;
}

export function SettingsClient({
  profile,
  email,
  workspaceName: initialWorkspaceName,
  preferences,
  initialSocialAccounts,
  auditLogs,
}: {
  profile: {
    full_name: string;
    display_name: string;
    bio: string;
    niche: string;
    timezone: string;
    ai_data_consent: boolean;
    data_retention_days: number;
  };
  email: string;
  workspaceName: string;
  preferences: Record<string, unknown> | null;
  initialSocialAccounts: Array<Record<string, unknown>>;
  auditLogs: Array<Record<string, unknown>>;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [tab, setTab] = useState<
    "perfil" | "redes" | "preferencias" | "arquivos" | "seguranca"
  >("perfil");

  // Perfil
  const [fullName, setFullName] = useState(profile.full_name || "");
  const [displayName, setDisplayName] = useState(profile.display_name || "");
  const [workspaceName, setWorkspaceName] = useState(initialWorkspaceName);
  const [niche, setNiche] = useState(profile.niche || "");
  const [bio, setBio] = useState(profile.bio || "");
  const [timezone, setTimezone] = useState(profile.timezone || "America/Sao_Paulo");
  const [aiConsent, setAiConsent] = useState(profile.ai_data_consent);
  const [retentionDays, setRetentionDays] = useState(
    String(profile.data_retention_days || 365)
  );
  const [categoriesText, setCategoriesText] = useState(
    ((preferences?.custom_categories as string[]) || [
      "Educativo",
      "Bastidores",
      "Tendências",
      "Publi",
      "Opinião",
    ]).join(", ")
  );

  const notifDefaults = (preferences?.notification_settings as Record<string, unknown>) || {};
  const [deadlineAlerts, setDeadlineAlerts] = useState(
    notifDefaults.deadline_alerts !== false
  );
  const [deadlineHours, setDeadlineHours] = useState(
    String(notifDefaults.deadline_hours_before || 24)
  );
  const [demandReminders, setDemandReminders] = useState(
    notifDefaults.demand_reminders !== false
  );
  const [paymentAlerts, setPaymentAlerts] = useState(
    notifDefaults.payment_alerts !== false
  );
  const [weeklyDigest, setWeeklyDigest] = useState(
    notifDefaults.weekly_digest !== false
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Redes sociais (somente metadados públicos, nunca senhas)
  const [socialAccounts, setSocialAccounts] = useState<SocialRow[]>(
    initialSocialAccounts as SocialRow[]
  );
  const [sPlatform, setSPlatform] = useState("instagram");
  const [sHandle, setSHandle] = useState("");
  const [sUrl, setSUrl] = useState("");
  const [sFollowers, setSFollowers] = useState("0");

  // Exclusão LGPD
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          display_name: displayName,
          workspace_name: workspaceName,
          niche,
          bio,
          timezone,
          ai_data_consent: aiConsent,
          data_retention_days: Number(retentionDays) || 365,
          custom_categories: categoriesText
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean),
          notification_settings: {
            deadline_alerts: deadlineAlerts,
            deadline_hours_before: Number(deadlineHours) || 24,
            demand_reminders: demandReminders,
            payment_alerts: paymentAlerts,
            weekly_digest: weeklyDigest,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao salvar configurações." });
        return;
      }
      notify({ type: "success", title: "Configurações atualizadas com sucesso!" });
      router.refresh();
    } finally {
      setSavingSettings(false);
    }
  }

  async function addSocialAccount(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/social-accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        platform: sPlatform,
        handle: sHandle,
        profile_url: sUrl,
        followers_count: Number(sFollowers) || 0,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify({ type: "error", title: json.error || "Erro ao adicionar rede." });
      return;
    }
    setSocialAccounts((prev) => [...prev, json.data]);
    setSHandle("");
    setSUrl("");
    setSFollowers("0");
    notify({ type: "success", title: "Perfil social registrado!" });
  }

  async function removeSocialAccount(id: string) {
    const res = await fetch(`/api/social-accounts?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setSocialAccounts((prev) => prev.filter((s) => s.id !== id));
    }
  }

  async function handleDeleteAccount() {
    setDeletingAccount(true);
    try {
      const res = await fetch("/api/settings/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: deleteConfirm }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao excluir conta." });
        return;
      }
      notify({
        type: "info",
        title: "Sua conta e todos os seus dados foram excluídos permanentemente.",
      });
      router.push("/");
      router.refresh();
    } finally {
      setDeletingAccount(false);
    }
  }

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Configurações e Privacidade"
        subtitle="Gerencie seu perfil, redes sociais, categorias, notificações, arquivos, auditoria e direitos LGPD."
      />

      <div className="flex flex-wrap gap-1 rounded-xl border border-[#E2E6EE] bg-white p-1 w-fit">
        {(
          [
            { id: "perfil", label: "Perfil & Estúdio" },
            { id: "redes", label: `Redes Sociais (${socialAccounts.length})` },
            { id: "preferencias", label: "Categorias, Alertas & IA" },
            { id: "arquivos", label: "Arquivos" },
            { id: "seguranca", label: "Segurança & LGPD" },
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

      {(tab === "perfil" || tab === "preferencias") && (
        <Card className="p-6 max-w-3xl">
          <form onSubmit={saveSettings} className="space-y-4">
            {tab === "perfil" ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="set-full">Nome completo</Label>
                    <Input id="set-full" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="set-disp">Como prefere ser chamada</Label>
                    <Input id="set-disp" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="set-email">E-mail da conta</Label>
                    <Input id="set-email" disabled value={email} className="bg-[#F8F9FB]" />
                  </div>
                  <div>
                    <Label htmlFor="set-ws">Nome do estúdio / workspace</Label>
                    <Input id="set-ws" value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="set-niche">Nicho principal</Label>
                    <Input id="set-niche" value={niche} onChange={(e) => setNiche(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="set-tz">Fuso horário</Label>
                    <Input id="set-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} />
                  </div>
                </div>
                <div>
                  <Label htmlFor="set-bio">Bio profissional</Label>
                  <Textarea id="set-bio" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
                </div>
              </>
            ) : (
              <>
                <div>
                  <Label htmlFor="set-cats">Categorias personalizadas (separadas por vírgula)</Label>
                  <Input
                    id="set-cats"
                    value={categoriesText}
                    onChange={(e) => setCategoriesText(e.target.value)}
                  />
                </div>

                <div className="rounded-xl border border-[#E7EAF0] bg-[#FAFBFD] p-4 space-y-3">
                  <p className="text-xs font-bold text-[#172238]">Preferências de notificações</p>
                  <label className="flex items-center gap-2 text-xs text-[#334155]">
                    <input type="checkbox" checked={deadlineAlerts} onChange={(e) => setDeadlineAlerts(e.target.checked)} className="accent-[#172238]" />
                    Alertas de prazos próximos de publicação e produção
                  </label>
                  <div className="max-w-xs">
                    <Label htmlFor="set-hrs">Antecedência de alerta (horas)</Label>
                    <Input id="set-hrs" type="number" min={1} max={168} value={deadlineHours} onChange={(e) => setDeadlineHours(e.target.value)} />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#334155]">
                    <input type="checkbox" checked={demandReminders} onChange={(e) => setDemandReminders(e.target.checked)} className="accent-[#172238]" />
                    Lembretes de demandas urgentes em aberto
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#334155]">
                    <input type="checkbox" checked={paymentAlerts} onChange={(e) => setPaymentAlerts(e.target.checked)} className="accent-[#172238]" />
                    Alertas de pagamentos pendentes ou atrasados
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#334155]">
                    <input type="checkbox" checked={weeklyDigest} onChange={(e) => setWeeklyDigest(e.target.checked)} className="accent-[#172238]" />
                    Resumo semanal de progresso
                  </label>
                </div>

                <div className="rounded-xl border border-[#DDD6FE] bg-[#FAF8FF] p-4 space-y-3">
                  <p className="text-xs font-bold text-[#172238]">Preferências de IA e retenção (LGPD)</p>
                  <label className="flex items-start gap-2 text-xs text-[#334155]">
                    <input type="checkbox" checked={aiConsent} onChange={(e) => setAiConsent(e.target.checked)} className="mt-0.5 accent-[#172238]" />
                    <span>
                      Autorizo o uso contextualizado dos meus dados do workspace pela Assistente IA (revogável a qualquer momento).
                    </span>
                  </label>
                  <div className="max-w-xs">
                    <Label htmlFor="set-ret">Política de retenção de histórico (dias)</Label>
                    <Input id="set-ret" type="number" min={30} max={3650} value={retentionDays} onChange={(e) => setRetentionDays(e.target.value)} />
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-end">
              <Button type="submit" loading={savingSettings}>
                Salvar configurações
              </Button>
            </div>
          </form>
        </Card>
      )}

      {tab === "redes" && (
        <div className="grid gap-5 lg:grid-cols-2 max-w-4xl">
          <Card className="p-5">
            <h2 className="text-base font-bold text-[#172238]">Adicionar rede social</h2>
            <p className="mt-1 text-xs text-[#5C667A]">
              Registre apenas seu @ e link público. <strong>Nunca pedimos nem armazenamos senhas de redes sociais.</strong>
            </p>
            <form onSubmit={addSocialAccount} className="mt-4 space-y-3">
              <div>
                <Label htmlFor="soc-plat">Plataforma</Label>
                <Select id="soc-plat" value={sPlatform} onChange={(e) => setSPlatform(e.target.value)}>
                  {PLATFORMS.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="soc-handle">@ / Identificador</Label>
                <Input id="soc-handle" required value={sHandle} onChange={(e) => setSHandle(e.target.value)} placeholder="@seu.perfil" />
              </div>
              <div>
                <Label htmlFor="soc-url">URL pública (opcional)</Label>
                <Input id="soc-url" value={sUrl} onChange={(e) => setSUrl(e.target.value)} placeholder="https://instagram.com/seu.perfil" />
              </div>
              <div>
                <Label htmlFor="soc-fol">Seguidores aproximados</Label>
                <Input id="soc-fol" type="number" min={0} value={sFollowers} onChange={(e) => setSFollowers(e.target.value)} />
              </div>
              <Button type="submit">
                <Plus className="h-4 w-4" />
                Registrar perfil
              </Button>
            </form>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-bold text-[#172238]">Redes registradas</h2>
            {socialAccounts.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#6B768B]">
                Nenhuma rede cadastrada ainda.
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {socialAccounts.map((s) => (
                  <li key={s.id} className="flex items-center justify-between rounded-xl border border-[#EDF0F4] p-3">
                    <div>
                      <Badge tone="lavender">{getPlatformLabel(s.platform)}</Badge>
                      <p className="mt-1 text-sm font-semibold text-[#172238]">{s.handle}</p>
                      <p className="text-xs text-[#6B768B]">
                        {Number(s.followers_count || 0).toLocaleString("pt-BR")} seguidores • Conexão manual
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeSocialAccount(s.id)}
                      className="rounded-lg p-1.5 text-[#6B768B] hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === "arquivos" && (
        <div className="max-w-3xl">
          <FileAttachments entityType="general" />
        </div>
      )}

      {tab === "seguranca" && (
        <div className="space-y-5 max-w-3xl">
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              <h2 className="text-base font-bold text-[#172238]">
                Direitos LGPD — Portabilidade e Exclusão
              </h2>
            </div>
            <p className="text-xs text-[#5C667A] leading-relaxed">
              Seus dados são protegidos por Row Level Security (RLS) no PostgreSQL e pertencem exclusivamente a você.
            </p>
            <div className="flex flex-wrap gap-3">
              <a href="/api/settings/export">
                <Button variant="secondary" type="button">
                  <Download className="h-4 w-4" />
                  Exportar todos os meus dados (JSON)
                </Button>
              </a>
              <Button
                variant="danger"
                type="button"
                onClick={() => setDeleteModalOpen(true)}
              >
                <Trash2 className="h-4 w-4" />
                Excluir minha conta e dados
              </Button>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-base font-bold text-[#172238]">
              Registro recente de auditoria e segurança
            </h2>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-[#6B768B]">Nenhum evento registrado ainda.</p>
            ) : (
              <ul className="divide-y divide-[#EDF0F4] text-xs">
                {auditLogs.slice(0, 15).map((log) => (
                  <li key={String(log.id)} className="flex items-center justify-between py-2">
                    <span className="font-mono font-medium text-[#172238]">
                      {String(log.action)}
                    </span>
                    <span className="text-[#6B768B]">
                      {String(log.entity_type)} • {formatDateBR(String(log.created_at))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {/* Modal Exclusão de Conta */}
      <Modal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Excluir conta permanentemente"
        subtitle="Esta ação é irreversível e apagará todos os seus conteúdos, parcerias, arquivos e histórico."
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Recomendamos exportar seus dados em JSON antes de prosseguir. Digite{" "}
              <strong>EXCLUIR MINHA CONTA</strong> abaixo para confirmar.
            </p>
          </div>
          <Input
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            placeholder="EXCLUIR MINHA CONTA"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              loading={deletingAccount}
              disabled={deleteConfirm !== "EXCLUIR MINHA CONTA"}
              onClick={handleDeleteAccount}
            >
              Confirmar exclusão definitiva
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
