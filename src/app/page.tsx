import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  Clapperboard,
  Handshake,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { getAuthContext } from "@/lib/auth/session";

const PILLARS = [
  {
    icon: Lightbulb,
    title: "Ideias que viram produção",
    description:
      "Capture referências no celular e transforme em projetos prontos para roteiro e gravação com um clique.",
  },
  {
    icon: CalendarDays,
    title: "Calendário editorial real",
    description:
      "Visualize seu mês, semana ou dia com entregas multiplataforma e alertas antes dos prazos apertarem.",
  },
  {
    icon: Clapperboard,
    title: "Fluxo de produção em 9 etapas",
    description:
      "Do conceito ao publicado em Kanban ou lista, com roteiro, legenda, checklist e histórico completo.",
  },
  {
    icon: Handshake,
    title: "Demandas e CRM de parcerias",
    description:
      "Organize marcas, agências, propostas e entregáveis sem perder oportunidades nem automatizar respostas sem permissão.",
  },
  {
    icon: Wallet,
    title: "Financeiro leve e claro",
    description:
      "Acompanhe valores contratados, pagamentos pendentes, despesas de produção e projeção mensal.",
  },
  {
    icon: Sparkles,
    title: "IA que respeita sua voz",
    description:
      "Assistente contextualizada no seu perfil de comunicação — apoia organização e rascunhos sem tirar sua autonomia.",
  },
];

export default async function HomePage() {
  const ctx = await getAuthContext();
  if (ctx) {
    if (ctx.isSuperAdmin) redirect("/admin");
    if (!ctx.isApproved) redirect("/aguardando-aprovacao");
    redirect(ctx.profile.onboarding_completed ? "/dashboard" : "/onboarding");
  }

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#172238]">
      <header className="border-b border-[#E7EAF0] bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#172238] text-sm font-bold text-white">
              CF
            </div>
            <span className="text-lg font-bold tracking-tight text-[#172238]">
              CreatorFlow
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/precos"
              className="hidden sm:inline-flex rounded-xl px-3.5 py-2 text-sm font-medium text-[#4B5568] hover:bg-[#F4F5F7] hover:text-[#172238]"
            >
              Planos & Founders
            </Link>
            <Link
              href="/login"
              className="rounded-xl px-4 py-2 text-sm font-medium text-[#172238] hover:bg-[#F4F5F7]"
            >
              Entrar
            </Link>
            <Link
              href="/cadastro"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#172238] px-4 py-2 text-sm font-semibold text-white hover:bg-[#223254]"
            >
              Solicitar acesso
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pt-24">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6D4AFF]">
              Sistema Operacional para Criadores de Conteúdo
            </p>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-[#172238] sm:text-5xl leading-[1.12]">
              Organize toda a sua criação com calma, clareza e sem perder a sua essência.
            </h1>
            <p className="mt-5 max-w-2xl text-base text-[#4B5568] sm:text-lg leading-relaxed">
              O CreatorFlow reúne planejamento editorial, banco de ideias, produção,
              demandas, CRM de parcerias, financeiro e uma assistente de IA treinada no
              seu tom de voz — mantendo você 100% no comando.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/cadastro"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#172238] px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[#223254]"
              >
                Começar meu estúdio agora
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-xl border border-[#D8DEE9] bg-white px-6 py-3.5 text-sm font-semibold text-[#172238] hover:bg-[#F8F9FB]"
              >
                Já tenho conta
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-5 text-xs text-[#5C667A]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Privacidade e LGPD por padrão
              </span>
              <span>• Sem senhas de redes sociais</span>
              <span>• Nenhuma ação externa sem sua autorização</span>
            </div>
          </div>

          <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#E7EAF0] bg-white p-6 shadow-[0_1px_2px_rgba(23,34,56,0.03)]"
                >
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#172238]">
                    <Icon className="h-5 w-5 text-[#6D4AFF]" />
                  </div>
                  <h2 className="text-base font-bold text-[#172238]">{item.title}</h2>
                  <p className="mt-2 text-sm text-[#5C667A] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
