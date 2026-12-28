"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  LogOut,
  MessageSquareMore,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  APPLICATION_STATUSES,
  formatDateBR,
  getPlatformLabel,
} from "@/lib/domain/constants";
import {
  Badge,
  Button,
  Card,
  Label,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

export function PendingApprovalClient({
  fullName,
  email,
  accountStatus,
  application: initialApplication,
}: {
  fullName: string;
  email: string;
  accountStatus: string;
  application: Record<string, unknown> | null;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [application, setApplication] = useState(initialApplication);
  const [additionalInfo, setAdditionalInfo] = useState("");
  const [sending, setSending] = useState(false);

  const appStatus = String(application?.status || "pendente");
  const statusMeta =
    APPLICATION_STATUSES.find((s) => s.key === appStatus) || APPLICATION_STATUSES[0];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function handleSendFollowUp(e: React.FormEvent, resubmit = false) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/application", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ additionalInfo, resubmit }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Não foi possível enviar." });
        return;
      }
      setApplication(json.data);
      setAdditionalInfo("");
      notify({
        type: "success",
        title: resubmit
          ? "Nova solicitação enviada para reanálise!"
          : "Informações adicionais enviadas à administração!",
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F5F7] px-4 py-12">
      <div className="mx-auto max-w-xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#172238] text-xs font-bold text-white">
              CF
            </div>
            <div>
              <p className="text-sm font-bold text-[#172238]">CreatorFlow</p>
              <p className="text-xs text-[#6B768B]">Análise de Cadastro</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={handleLogout}>
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </Button>
        </div>

        <Card className="p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                  appStatus === "rejeitado"
                    ? "bg-rose-50 text-rose-600"
                    : appStatus === "aguardando_informacoes"
                    ? "bg-amber-50 text-amber-600"
                    : "bg-[#EDE9FE] text-[#6D4AFF]"
                }`}
              >
                {appStatus === "rejeitado" ? (
                  <XCircle className="h-6 w-6" />
                ) : appStatus === "aguardando_informacoes" ? (
                  <MessageSquareMore className="h-6 w-6" />
                ) : (
                  <Clock className="h-6 w-6" />
                )}
              </div>
              <div>
                <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                <h1 className="mt-1 text-xl font-bold text-[#172238]">
                  {appStatus === "rejeitado"
                    ? "Atualização sobre sua solicitação"
                    : appStatus === "aguardando_informacoes"
                    ? "Precisamos de mais alguns detalhes"
                    : "Sua solicitação está sendo analisada"}
                </h1>
              </div>
            </div>
          </div>

          {appStatus === "rejeitado" ? (
            <div className="space-y-4">
              <p className="text-sm text-[#4B5568] leading-relaxed">
                Olá, <strong>{fullName}</strong>. Agradecemos muito o seu interesse em participar
                do CreatorFlow. Neste momento, sua solicitação não pôde ser aprovada para esta turma do programa.
              </p>
              {Boolean(application?.rejection_reason) && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-xs text-rose-900">
                  <p className="font-semibold">Mensagem da administração:</p>
                  <p className="mt-1 leading-relaxed">
                    {String(application?.rejection_reason)}
                  </p>
                </div>
              )}
              {application?.allow_resubmission !== false ? (
                <form
                  onSubmit={(e) => handleSendFollowUp(e, true)}
                  className="space-y-3 rounded-xl border border-[#E7EAF0] bg-[#FAFBFD] p-4"
                >
                  <Label htmlFor="resub-info">
                    Deseja enviar uma nova solicitação com informações atualizadas?
                  </Label>
                  <Textarea
                    id="resub-info"
                    rows={3}
                    required
                    value={additionalInfo}
                    onChange={(e) => setAdditionalInfo(e.target.value)}
                    placeholder="Compartilhe seus links públicos atualizados ou mais detalhes sobre seu trabalho..."
                  />
                  <Button type="submit" loading={sending} size="sm">
                    Enviar nova solicitação
                  </Button>
                </form>
              ) : (
                <p className="text-xs text-[#6B768B]">
                  O envio de nova solicitação está temporariamente desabilitado pela administração.
                </p>
              )}
            </div>
          ) : appStatus === "aguardando_informacoes" ? (
            <div className="space-y-4">
              <p className="text-sm text-[#4B5568] leading-relaxed">
                Olá, <strong>{fullName}</strong>! Nossa equipe começou a analisar seu cadastro e pediu um complemento antes de liberar seu acesso:
              </p>
              {Boolean(application?.info_request_message) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                  <p className="font-semibold">Solicitação da equipe CreatorFlow:</p>
                  <p className="mt-1 leading-relaxed">
                    {String(application?.info_request_message)}
                  </p>
                </div>
              )}
              <form
                onSubmit={(e) => handleSendFollowUp(e, false)}
                className="space-y-3"
              >
                <Label htmlFor="add-info">Sua resposta para a administração</Label>
                <Textarea
                  id="add-info"
                  rows={4}
                  required
                  value={additionalInfo}
                  onChange={(e) => setAdditionalInfo(e.target.value)}
                  placeholder="Informe os dados solicitados pela equipe..."
                />
                <Button type="submit" loading={sending}>
                  Enviar informações e retomar análise
                </Button>
              </form>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-[#4B5568] leading-relaxed">
                Olá, <strong>{fullName}</strong>! Recebemos sua solicitação de entrada no programa{" "}
                <strong className="text-[#172238]">CREATORFLOW PARCEIRA — GRATUITO</strong>.
                Para manter um acompanhamento próximo com cada criadora, validamos cada cadastro manualmente.
              </p>
              <div className="rounded-xl border border-[#DDD6FE] bg-[#FAF8FF] p-4 text-xs text-[#3B2E6B] space-y-1.5">
                <p className="font-semibold text-[#172238]">O que acontece assim que você for aprovada:</p>
                <p>• Sua conta é vinculada gratuitamente ao plano Parceira (sem cobrança automática).</p>
                <p>• Todos os módulos operacionais (Dashboard, Ideias, Calendário, Produção, CRM, Financeiro e IA) são liberados.</p>
                <p>• O chat privado direto com a administração é ativado automaticamente.</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => router.refresh()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Verificar status agora
              </Button>
            </div>
          )}

          {/* Resumo da solicitação */}
          <div className="border-t border-[#EDF0F4] pt-4 text-xs text-[#6B768B] space-y-1">
            <p>
              <strong className="text-[#172238]">Conta:</strong> {email} (status:{" "}
              {accountStatus})
            </p>
            {Boolean(application?.created_at) && (
              <p>
                <strong className="text-[#172238]">Enviada em:</strong>{" "}
                {formatDateBR(String(application?.created_at))}
              </p>
            )}
            {Array.isArray(application?.platforms) &&
              (application.platforms as string[]).length > 0 && (
                <p>
                  <strong className="text-[#172238]">Redes informadas:</strong>{" "}
                  {(application.platforms as string[])
                    .map(getPlatformLabel)
                    .join(", ")}
                </p>
              )}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-[#6B768B]">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>
              Enquanto sua solicitação estiver em análise, os módulos operacionais permanecem bloqueados por segurança.
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
}
