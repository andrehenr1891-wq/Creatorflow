import Link from "next/link";
import { ArrowRight, Check, ShieldCheck, Sparkles } from "lucide-react";

const PLANS = [
  {
    code: "partner_free",
    name: "CREATORFLOW FOUNDERS",
    price: "Gratuito",
    period: "mediante aprovação",
    highlight: true,
    description:
      "Programa inicial exclusivo para criadoras parceiras fundadoras com acompanhamento direto da equipe.",
    features: [
      "Todos os módulos operacionais liberados",
      "Chat privado em tempo real com a administração",
      "Participação na Central de Feedback e cocriação",
      "Assistente IA contextualizada (limite configurável)",
      "Zero cobrança automática — nunca converte sem autorização",
    ],
    cta: "Solicitar vaga Founders",
    href: "/cadastro",
  },
  {
    code: "free",
    name: "Free",
    price: "R$ 0",
    period: "/mês (em breve)",
    highlight: false,
    description: "Para quem está começando a organizar ideias e calendário.",
    features: [
      "1 usuária por workspace",
      "Banco de ideias e calendário editorial",
      "250 MB de armazenamento",
      "20 interações mensais de IA",
    ],
    cta: "Entrar na lista",
    href: "/cadastro",
  },
  {
    code: "creator",
    name: "Creator",
    price: "R$ 79",
    period: "/mês (em breve)",
    highlight: false,
    description: "Para criadoras independentes com operação semanal ativa e parcerias.",
    features: [
      "Produção em 9 etapas + CRM de Parcerias",
      "Financeiro simplificado e projeções",
      "2 GB de armazenamento",
      "150 interações mensais de IA",
    ],
    cta: "Solicitar acesso",
    href: "/cadastro",
  },
  {
    code: "creator_pro",
    name: "Creator Pro",
    price: "R$ 149",
    period: "/mês (em breve)",
    highlight: false,
    description: "Para criadoras em escala com pequenos times e relatórios avançados.",
    features: [
      "Até 3 colaboradores no workspace",
      "10 GB de armazenamento",
      "400 interações mensais de IA",
      "Gestão comercial ampliada e Private Business (elegíveis 18+)",
    ],
    cta: "Solicitar acesso",
    href: "/cadastro",
  },
  {
    code: "agency",
    name: "Agency",
    price: "R$ 399",
    period: "/mês (em breve)",
    highlight: false,
    description: "Para assessorias e agências gerenciando múltiplos criadores.",
    features: [
      "Até 15 membros com papéis granulares",
      "50 GB de armazenamento",
      "1.500 interações mensais de IA",
      "Painel centralizado multi-criadores",
    ],
    cta: "Falar com a equipe",
    href: "/cadastro",
  },
];

export default function PrecosPage() {
  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#172238]">
      <header className="border-b border-[#E7EAF0] bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#172238] text-sm font-bold text-white">
              CF
            </div>
            <span className="text-lg font-bold tracking-tight">CreatorFlow</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm font-medium text-[#4B5568] hover:text-[#172238]">
              Entrar
            </Link>
            <Link
              href="/cadastro"
              className="rounded-xl bg-[#172238] px-4 py-2 text-sm font-semibold text-white hover:bg-[#223254]"
            >
              Solicitar entrada
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6D4AFF]">
            Planos & Programa Founders
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Comece gratuitamente no programa CREATORFLOW FOUNDERS
          </h1>
          <p className="mt-3 text-sm text-[#5C667A] leading-relaxed">
            Durante a fase de cocriação, criadoras aprovadas têm acesso gratuito sem cartão
            de crédito e sem conversão automática para planos pagos.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.code}
              className={`flex flex-col justify-between rounded-2xl border p-6 ${
                plan.highlight
                  ? "border-[#A78BFA] bg-white ring-2 ring-[#EDE9FE] shadow-md"
                  : "border-[#E7EAF0] bg-white"
              }`}
            >
              <div>
                {plan.highlight && (
                  <span className="mb-3 inline-flex items-center gap-1 rounded-full bg-[#EDE9FE] px-3 py-1 text-xs font-semibold text-[#4C1D95]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Aberto para aprovação
                  </span>
                )}
                <h2 className="text-lg font-bold text-[#172238]">{plan.name}</h2>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="font-mono text-2xl font-extrabold text-[#172238]">
                    {plan.price}
                  </span>
                  <span className="text-xs text-[#6B768B]">{plan.period}</span>
                </div>
                <p className="mt-2.5 text-xs text-[#5C667A] leading-relaxed">
                  {plan.description}
                </p>

                <ul className="mt-5 space-y-2 text-xs text-[#334155]">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={plan.href}
                className={`mt-6 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                  plan.highlight
                    ? "bg-[#172238] text-white hover:bg-[#223254]"
                    : "border border-[#DCE1EA] bg-[#FAFBFD] text-[#172238] hover:bg-[#EDE9FE]/50"
                }`}
              >
                {plan.cta}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E7EAF0] bg-white p-5 text-xs text-[#5C667A]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>
              Conformidade LGPD, exportação de dados a qualquer momento e política clara de privacidade.
            </span>
          </div>
          <div className="flex gap-4">
            <Link href="/termos" className="font-semibold text-[#172238] hover:underline">
              Termos de Uso
            </Link>
            <Link href="/privacidade" className="font-semibold text-[#172238] hover:underline">
              Política de Privacidade
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
