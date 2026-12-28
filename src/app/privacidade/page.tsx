import Link from "next/link";

export default function PrivacidadePage() {
  return (
    <div className="min-h-screen bg-[#F4F5F7] px-4 py-12 text-[#172238]">
      <div className="mx-auto max-w-3xl rounded-2xl border border-[#E7EAF0] bg-white p-6 sm:p-10 space-y-5">
        <div className="flex items-center justify-between">
          <Link href="/" className="text-sm font-bold text-[#172238]">
            ← Voltar ao CreatorFlow
          </Link>
          <span className="text-xs text-[#6B768B]">LGPD · Lei nº 13.709/2018</span>
        </div>

        <h1 className="text-2xl font-bold">Política de Privacidade e Proteção de Dados</h1>
        <p className="text-sm text-[#4B5568] leading-relaxed">
          O CreatorFlow trata dados pessoais sob os princípios de finalidade, adequação,
          necessidade, minimização e transparência previstos na LGPD e no Marco Civil da Internet.
        </p>

        <section className="space-y-2 text-sm text-[#4B5568]">
          <h2 className="text-base font-bold text-[#172238]">1. Isolamento e Segurança</h2>
          <p>
            Cada workspace é isolado no banco de dados por <strong>Row Level Security (RLS)</strong>.
            Uma criadora jamais acessa dados, arquivos, finanças ou conversas de outra. Não
            armazenamos senhas de redes sociais externas.
          </p>
        </section>

        <section className="space-y-2 text-sm text-[#4B5568]">
          <h2 className="text-base font-bold text-[#172238]">2. Consentimento para Inteligência Artificial</h2>
          <p>
            O uso de contexto operacional pela Assistente IA é desativado por padrão e só ocorre
            após consentimento explícito da titular, revogável a qualquer momento em Configurações.
          </p>
        </section>

        <section className="space-y-2 text-sm text-[#4B5568]">
          <h2 className="text-base font-bold text-[#172238]">3. Direitos da Titular</h2>
          <p>
            Você pode consultar, corrigir, <strong>exportar integralmente em JSON</strong> ou
            <strong> excluir permanentemente sua conta e todos os seus dados</strong> diretamente
            em <code>/configuracoes</code>.
          </p>
        </section>

        <div className="border-t border-[#EDF0F4] pt-4 text-xs text-[#6B768B]">
          Dúvidas de privacidade e solicitações ao Encarregado (DPO): contato@creatorflow.app
        </div>
      </div>
    </div>
  );
}
