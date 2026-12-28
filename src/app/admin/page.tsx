import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MessageCircle,
  MessageSquareHeart,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { requireSuperAdmin } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { APPLICATION_STATUSES, formatDateBR } from "@/lib/domain/constants";
import { Badge, Button, Card, PageHeader, StatCard } from "@/components/ui/primitives";

export default async function AdminOverviewPage() {
  const ctx = await requireSuperAdmin();

  const [
    profiles,
    applications,
    subscriptions,
    plans,
    conversations,
    feedbacks,
    abuseReports,
  ] = await Promise.all([
    dbSelect<Record<string, unknown>>(ctx.userId, "profiles"),
    dbSelect<Record<string, unknown>>(ctx.userId, "creator_applications", {
      orderBy: { column: "created_at", ascending: false },
    }),
    dbSelect<Record<string, unknown>>(ctx.userId, "subscriptions"),
    dbSelect<Record<string, unknown>>(ctx.userId, "plans"),
    dbSelect<Record<string, unknown>>(ctx.userId, "conversations"),
    dbSelect<Record<string, unknown>>(ctx.userId, "feedback"),
    dbSelect<Record<string, unknown>>(ctx.userId, "abuse_incident_reports"),
  ]);

  const creators = profiles.filter((p) => p.system_role !== "super_admin");
  const pendingApps = applications.filter((a) =>
    ["pendente", "em_analise", "aguardando_informacoes"].includes(String(a.status))
  );
  const approvedCreators = creators.filter((p) => p.account_status === "approved");
  const activeCreators = approvedCreators.filter((p) => p.is_active !== false);
  const inactiveCreators = approvedCreators.filter((p) => p.is_active === false);

  const foundersPlanIds = new Set(
    plans.filter((p) => Boolean(p.is_partner_program)).map((p) => String(p.id))
  );
  const foundersCount = subscriptions.filter((s) =>
    foundersPlanIds.has(String(s.plan_id))
  ).length;

  const unreadMessages = conversations.reduce(
    (acc, c) => acc + Number(c.unread_by_admin || 0),
    0
  );
  const pendingFeedbacks = feedbacks.filter((f) =>
    ["recebido", "em_analise"].includes(String(f.status))
  );
  const openAbuseReports = abuseReports.filter(
    (r) => r.status === "aberto" || r.status === "em_investigacao"
  );

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Visão Geral — Super Admin"
        subtitle="Acompanhamento completo de cadastros, programa Founders, conversas com criadoras, feedbacks e segurança."
        actions={
          <>
            <Link href="/admin/aprovacoes">
              <Button variant="secondary" size="sm">
                <UserCheck className="h-4 w-4" />
                Fila de aprovações ({pendingApps.length})
              </Button>
            </Link>
            <Link href="/admin/chat">
              <Button size="sm">
                <MessageCircle className="h-4 w-4 text-[#A78BFA]" />
                Central de Chat ({unreadMessages})
              </Button>
            </Link>
          </>
        }
      />

      {openAbuseReports.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {openAbuseReports.length} ocorrência(s) de segurança/abuso aguardando análise prioritária.
            </span>
          </div>
          <Link href="/admin/configuracoes">
            <Button variant="danger" size="sm">
              Analisar ocorrências
            </Button>
          </Link>
        </div>
      )}

      {/* KPIs Administrativos */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Total de cadastros"
          value={creators.length}
          hint={`${pendingApps.length} pendente(s) de análise`}
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="Criadoras aprovadas"
          value={approvedCreators.length}
          hint={`${activeCreators.length} ativa(s) · ${inactiveCreators.length} inativa(s)`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="green"
        />
        <StatCard
          label="Programa Founders (Grátis)"
          value={foundersCount}
          hint="Sem cobrança automática"
          icon={<Sparkles className="h-5 w-5" />}
          tone="lavender"
        />
        <StatCard
          label="Mensagens não lidas"
          value={unreadMessages}
          hint={`${conversations.length} conversa(s) ativa(s)`}
          icon={<MessageCircle className="h-5 w-5" />}
          tone="lavender"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard
          label="Cadastros pendentes"
          value={pendingApps.length}
          icon={<Clock className="h-5 w-5" />}
        />
        <StatCard
          label="Feedbacks recebidos"
          value={feedbacks.length}
          hint={`${pendingFeedbacks.length} pendente(s) de resposta`}
          icon={<MessageSquareHeart className="h-5 w-5" />}
        />
        <StatCard
          label="Ocorrências de segurança"
          value={openAbuseReports.length}
          hint="Fila de resposta a incidentes"
          icon={<AlertTriangle className="h-5 w-5" />}
        />
      </div>

      {/* Solicitações Recentes */}
      <Card className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#172238]">
              Solicitações recentes de entrada
            </h2>
            <p className="text-xs text-[#5C667A]">
              Novas criadoras aguardando aprovação para liberar dashboard, plano Founders e chat.
            </p>
          </div>
          <Link
            href="/admin/aprovacoes"
            className="text-xs font-semibold text-[#6D4AFF] hover:underline"
          >
            Gerenciar todas
          </Link>
        </div>

        {applications.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#6B768B]">
            Nenhuma solicitação de cadastro registrada ainda.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EDF0F4] bg-[#F8F9FB] text-xs font-semibold text-[#5C667A]">
                <tr>
                  <th className="px-4 py-2.5">Criadora</th>
                  <th className="px-4 py-2.5">Redes</th>
                  <th className="px-4 py-2.5">Data</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F4]">
                {applications.slice(0, 8).map((app) => {
                  const meta =
                    APPLICATION_STATUSES.find((s) => s.key === app.status) ||
                    APPLICATION_STATUSES[0];
                  return (
                    <tr key={String(app.id)}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#172238]">
                          {String(app.professional_name || app.full_name)}
                        </p>
                        <p className="text-xs text-[#6B768B]">{String(app.email)}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4B5568]">
                        {Array.isArray(app.platforms)
                          ? (app.platforms as string[]).join(", ")
                          : "—"}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#6B768B]">
                        {formatDateBR(String(app.created_at))}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link href="/admin/aprovacoes">
                          <Button variant="lavender" size="sm">
                            Revisar
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
