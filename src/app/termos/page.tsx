import Link from "next/link";

export default function TermosPage() {
  return (
    <div className="min-h-screen bg-[#F4F5F7] px-4 py-12 text-[#172238]">
      <div className="mx-auto max-w-3xl rounded-2xl border border-[#E7EAF0] bg-white p-6 sm:p-10 space-y-5">
        <div className="flex items-center justify-between">
          <Link href="/" className="text-sm font-bold text-[#172238]">
            ← Voltar ao CreatorFlow
          </Link>
          <span className="text-xs text-[#6B768B]">Versão 3.0 · Dez/2026</span>
        </div>

        <h1 className="text-2xl font-bold">Termos de Uso e Política de Uso Aceitável</h1>
        <p className="text-sm text-[#4B5568] leading-relaxed">
          O CreatorFlow é um sistema operacional de gestão profissional voltado a criadores
          de conteúdo independentes, equipes e agências. O uso da plataforma implica o aceite
          integral das diretrizes abaixo.
        </p>

        <section className="space-y-2 text-sm text-[#4B5568]">
          <h2 className="text-base font-bold text-[#172238]">1. Cadastro, Aprovação e Programa Founders</h2>
          <p>
            Novas solicitações de entrada passam por análise administrativa. Participantes
            aprovadas no plano <strong>CREATORFLOW FOUNDERS — GRATUITO</strong> não sofrem
            cobrança automática nem conversão compulsória para planos pagos sem autorização explícita.
          </p>
        </section>

        <section className="space-y-2 text-sm text-[#4B5568]">
          <h2 className="text-base font-bold text-[#172238]">2. Uso Aceitável e Módulo Private Business (18+)</h2>
          <p>
            O CreatorFlow é estritamente uma plataforma de gestão administrativa e comercial.
            É terminantemente proibida a hospedagem ou distribuição de material pornográfico ou
            sexualmente explícito, qualquer conteúdo envolvendo menores de 18 anos, conteúdo não
            consensual, coerção ou armazenamento desnecessário de materiais íntimos. Violações
            resultam em suspensão imediata e comunicação às autoridades competentes quando aplicável.
          </p>
        </section>

        <section className="space-y-2 text-sm text-[#4B5568]">
          <h2 className="text-base font-bold text-[#172238]">3. Autonomia e Inteligência Artificial</h2>
          <p>
            A Assistente IA opera apenas mediante consentimento explícito da titular, respeitando
            os limites do plano contratado, e jamais envia mensagens, publica conteúdos ou assume
            compromissos comerciais automaticamente.
          </p>
        </section>

        <div className="border-t border-[#EDF0F4] pt-4 text-xs text-[#6B768B]">
          Consulte também nossa{" "}
          <Link href="/privacidade" className="font-semibold text-[#172238] underline">
            Política de Privacidade (LGPD)
          </Link>
          . Aspectos jurídicos e regulatórios devem passar por validação jurídica formal antes do lançamento público amplo.
        </div>
      </div>
    </div>
  );
}
