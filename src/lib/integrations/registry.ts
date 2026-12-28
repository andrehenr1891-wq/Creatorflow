/**
 * Arquitetura de Adaptadores para Integrações Oficiais (Seção 16).
 * Nunca simula acesso a APIs externas não autorizadas ou sem credenciais reais.
 */

export interface IntegrationAdapterStatus {
  id: string;
  name: string;
  category: "redes_sociais" | "produtividade" | "infraestrutura" | "ia" | "pagamentos";
  configured: boolean;
  mode: "ativo" | "pronto_aguardando_credenciais" | "requer_aprovacao_oauth";
  requiredEnvVars: string[];
  notes: string;
}

export function getIntegrationRegistry(): IntegrationAdapterStatus[] {
  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const hasOpenAi = Boolean(process.env.OPENAI_API_KEY);
  const hasResend = Boolean(process.env.RESEND_API_KEY);
  const hasBilling = Boolean(
    process.env.BILLING_PROVIDER_SECRET_KEY && process.env.BILLING_WEBHOOK_SECRET
  );

  return [
    {
      id: "supabase_storage_realtime",
      name: "Supabase (PostgreSQL + Auth + Storage + Realtime)",
      category: "infraestrutura",
      configured: hasSupabase,
      mode: hasSupabase ? "ativo" : "pronto_aguardando_credenciais",
      requiredEnvVars: [
        "NEXT_PUBLIC_SUPABASE_URL",
        "NEXT_PUBLIC_SUPABASE_ANON_KEY",
        "SUPABASE_SERVICE_ROLE_KEY",
      ],
      notes: hasSupabase
        ? "Conectado em produção com RLS e Realtime."
        : "Operando em modo PostgreSQL 16 local com RLS real até configuração das chaves Supabase.",
    },
    {
      id: "openai_llm",
      name: "Provedor de IA (OpenAI / Compatível)",
      category: "ia",
      configured: hasOpenAi,
      mode: hasOpenAi ? "ativo" : "pronto_aguardando_credenciais",
      requiredEnvVars: ["OPENAI_API_KEY", "OPENAI_MODEL"],
      notes: hasOpenAi
        ? "Geração via LLM externo ativa com limites por plano."
        : "Operando em Modo Contextual Local com dados reais do workspace (zero envio externo).",
    },
    {
      id: "resend_email",
      name: "E-mail Transacional (Resend)",
      category: "produtividade",
      configured: hasResend,
      mode: hasResend ? "ativo" : "pronto_aguardando_credenciais",
      requiredEnvVars: ["RESEND_API_KEY", "EMAIL_FROM"],
      notes: hasResend
        ? "Envio automático de notificações de aprovação/rejeição ativo."
        : "Notificações internas ativas; adicione RESEND_API_KEY para disparos por e-mail.",
    },
    {
      id: "billing_provider",
      name: "Pagamentos & Assinaturas (Webhook HMAC Idempotente)",
      category: "pagamentos",
      configured: hasBilling,
      mode: hasBilling ? "ativo" : "pronto_aguardando_credenciais",
      requiredEnvVars: ["BILLING_PROVIDER_SECRET_KEY", "BILLING_WEBHOOK_SECRET"],
      notes:
        "Não processa pagamentos de conteúdo adulto sem aprovação expressa do provedor. Plano Founders é 100% gratuito sem cobrança automática.",
    },
    {
      id: "instagram_meta",
      name: "Instagram / Facebook (Meta Graph API)",
      category: "redes_sociais",
      configured: false,
      mode: "requer_aprovacao_oauth",
      requiredEnvVars: ["META_APP_ID", "META_APP_SECRET"],
      notes: "Requer aprovação de aplicativo comercial na Meta. Registro manual ativo.",
    },
    {
      id: "youtube_google",
      name: "YouTube Data API / Google Calendar / Drive",
      category: "redes_sociais",
      configured: false,
      mode: "requer_aprovacao_oauth",
      requiredEnvVars: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
      notes: "Adaptador preparado para OAuth 2.0 oficial após verificação do app Google.",
    },
    {
      id: "tiktok_api",
      name: "TikTok Display / Content API",
      category: "redes_sociais",
      configured: false,
      mode: "requer_aprovacao_oauth",
      requiredEnvVars: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"],
      notes: "Requer revisão de aplicativo TikTok Developers. Sem armazenamento de senhas.",
    },
  ];
}
