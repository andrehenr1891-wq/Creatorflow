// ==============================================================================
// CreatorFlow — Constantes de Domínio, Rótulos pt-BR e Tipos Estritos
// ==============================================================================

export const PLATFORMS = [
  { id: "instagram", label: "Instagram", short: "IG", color: "#E1306C" },
  { id: "tiktok", label: "TikTok", short: "TT", color: "#172238" },
  { id: "youtube", label: "YouTube", short: "YT", color: "#DC2626" },
  { id: "shorts", label: "YouTube Shorts", short: "SH", color: "#EA580C" },
  { id: "linkedin", label: "LinkedIn", short: "IN", color: "#0A66C2" },
  { id: "pinterest", label: "Pinterest", short: "PI", color: "#BE123C" },
  { id: "threads", label: "Threads", short: "TH", color: "#334155" },
  { id: "x", label: "X / Twitter", short: "X", color: "#0F172A" },
  { id: "blog", label: "Blog / Site", short: "BG", color: "#0D9488" },
  { id: "newsletter", label: "Newsletter", short: "NL", color: "#7C3AED" },
  { id: "outro", label: "Outro", short: "OT", color: "#64748B" },
] as const;

export type PlatformId = (typeof PLATFORMS)[number]["id"];

export const CONTENT_FORMATS = [
  "Reels / Vídeo Curto",
  "Carrossel",
  "Stories",
  "Vídeo Longo (YouTube)",
  "Shorts / TikTok",
  "UGC para Marca",
  "Post Estático",
  "Live / Transmissão",
  "Newsletter / Artigo",
  "Podcast / Áudio",
] as const;

export const PRODUCTION_STAGES = [
  { key: "ideia", label: "Ideia", description: "Conceito inicial e ângulo criativo" },
  { key: "planejamento", label: "Planejamento", description: "Objetivo, plataforma e prazo" },
  { key: "roteiro", label: "Roteiro", description: "Estrutura, gancho e falas" },
  { key: "preparacao", label: "Preparação", description: "Cenário, figurino e materiais" },
  { key: "gravacao", label: "Gravação", description: "Captação de vídeo ou fotos" },
  { key: "edicao", label: "Edição", description: "Corte, áudio, legenda e capa" },
  { key: "revisao", label: "Revisão", description: "Checagem final ou aprovação de marca" },
  { key: "aprovado", label: "Aprovado", description: "Pronto para agendar e divulgar" },
  { key: "publicado", label: "Publicado", description: "No ar e pronto para acompanhar métricas" },
] as const;

export type ProductionStatus = (typeof PRODUCTION_STAGES)[number]["key"];

export const IDEA_STATUSES = [
  { key: "captured", label: "Capturada" },
  { key: "exploring", label: "Explorando" },
  { key: "ready", label: "Pronta para produzir" },
  { key: "converted", label: "Convertida em projeto" },
  { key: "archived", label: "Arquivada" },
] as const;

export type IdeaStatus = (typeof IDEA_STATUSES)[number]["key"];

export const PRIORITY_OPTIONS = [
  { key: "baixa", label: "Baixa", tone: "neutral" },
  { key: "media", label: "Média", tone: "info" },
  { key: "alta", label: "Alta", tone: "warning" },
  { key: "urgente", label: "Urgente", tone: "danger" },
] as const;

export type PriorityLevel = (typeof PRIORITY_OPTIONS)[number]["key"];

export const TASK_STATUSES = [
  { key: "pendente", label: "Pendente" },
  { key: "em_andamento", label: "Em andamento" },
  { key: "concluida", label: "Concluída" },
  { key: "cancelada", label: "Cancelada" },
] as const;

export const CALENDAR_STATUSES = [
  { key: "ideia", label: "Ideia" },
  { key: "planejado", label: "Planejado" },
  { key: "em_producao", label: "Em produção" },
  { key: "pronto", label: "Pronto" },
  { key: "publicado", label: "Publicado" },
  { key: "adiado", label: "Adiado" },
] as const;

export const DEMAND_CATEGORIES = [
  { key: "solicitacao_comercial", label: "Solicitação comercial" },
  { key: "parceria", label: "Parceria" },
  { key: "publicidade", label: "Publicidade" },
  { key: "evento", label: "Participação em eventos" },
  { key: "producao_conteudo", label: "Produção de conteúdo" },
  { key: "orcamento", label: "Solicitação de orçamento" },
  { key: "compromisso", label: "Compromissos" },
  { key: "outra", label: "Outra demanda personalizada" },
] as const;

export const DEMAND_STATUSES = [
  { key: "recebida", label: "Recebida" },
  { key: "em_analise", label: "Em análise" },
  { key: "aguardando_resposta", label: "Aguardando resposta" },
  { key: "em_andamento", label: "Em andamento" },
  { key: "concluida", label: "Concluída" },
  { key: "recusada", label: "Recusada" },
  { key: "arquivada", label: "Arquivada" },
] as const;

export const PARTNERSHIP_STAGES = [
  { key: "lead", label: "Lead" },
  { key: "proposta_recebida", label: "Proposta recebida" },
  { key: "proposta_enviada", label: "Proposta enviada" },
  { key: "negociacao", label: "Em negociação" },
  { key: "fechada", label: "Fechada" },
  { key: "em_execucao", label: "Em execução" },
  { key: "concluida", label: "Concluída" },
  { key: "perdida", label: "Perdida" },
] as const;

export const DELIVERABLE_STATUSES = [
  { key: "pendente", label: "Pendente" },
  { key: "em_producao", label: "Em produção" },
  { key: "enviado", label: "Enviado p/ aprovação" },
  { key: "aprovado", label: "Aprovado" },
  { key: "publicado", label: "Publicado" },
] as const;

export const FINANCIAL_STATUSES = [
  { key: "previsto", label: "Previsto" },
  { key: "pendente", label: "Pendente" },
  { key: "recebido", label: "Recebido" },
  { key: "pago", label: "Pago" },
  { key: "atrasado", label: "Atrasado" },
  { key: "cancelado", label: "Cancelado" },
] as const;

export const FINANCIAL_CATEGORIES = {
  receita: [
    "Publicidade / Publi",
    "Pacote de Parceria",
    "Produção de UGC",
    "Presença em Evento",
    "Afiliados / Comissões",
    "Infoproduto / Mentoria",
    "AdSense / Monetização",
    "Outra receita",
  ],
  despesa: [
    "Equipamentos e Iluminação",
    "Edição / Freelancer",
    "Softwares e Assinaturas",
    "Cenário e Figurino",
    "Transporte / Evento",
    "Tráfego / Impulsionamento",
    "Assessoria / Jurídico",
    "Outra despesa",
  ],
} as const;

export const AI_ACTIONS = [
  {
    key: "sugestao_ideias",
    label: "Sugestão de ideias",
    description: "Gera ideias alinhadas ao seu nicho, plataformas e categorias reais.",
    placeholder: "Ex.: Quero 5 ideias de Reels sobre bastidores de rotina criativa para esta semana...",
  },
  {
    key: "planejamento_semanal",
    label: "Planejamento semanal",
    description: "Organiza sua semana considerando meta de postagens, calendário e pendências.",
    placeholder: "Ex.: Monte meu plano para os próximos 7 dias priorizando gravações na terça e quinta...",
  },
  {
    key: "organizacao_tarefas",
    label: "Organização de tarefas",
    description: "Prioriza suas tarefas de produção em ordem prática de impacto e prazo.",
    placeholder: "Ex.: Organize minhas tarefas pendentes para hoje sem me sobrecarregar...",
  },
  {
    key: "geracao_roteiro",
    label: "Geração de roteiro",
    description: "Cria roteiro com gancho, desenvolvimento e CTA respeitando seu tom de voz.",
    placeholder: "Ex.: Roteiro de 45s para Instagram Reels sobre como organizo minhas parcerias...",
  },
  {
    key: "sugestao_legenda",
    label: "Sugestão de legenda",
    description: "Redige opções de legenda e hashtags no seu estilo de escrita.",
    placeholder: "Ex.: Legenda acolhedora para carrossel sobre bastidores de gravação...",
  },
  {
    key: "revisao_texto",
    label: "Revisão de texto",
    description: "Revisa clareza, ritmo e aderência ao seu perfil de comunicação sem descaracterizar sua voz.",
    placeholder: "Cole aqui o roteiro, legenda ou e-mail que deseja revisar...",
  },
  {
    key: "organizacao_demandas",
    label: "Organização de demandas",
    description: "Triagem das demandas em aberto por urgência, prazo e próximo passo.",
    placeholder: "Ex.: Analise minhas demandas abertas e sugira a ordem de resposta...",
  },
  {
    key: "resposta_comercial",
    label: "Preparação de resposta comercial",
    description: "Prepara um rascunho profissional para você revisar e enviar manualmente (nunca envia sozinho).",
    placeholder: "Ex.: Rascunho de resposta para marca pedindo mídia kit e orçamento de 1 Reels + 3 Stories...",
  },
  {
    key: "identificacao_atrasos",
    label: "Identificação de atrasos",
    description: "Detecta conteúdos, tarefas, demandas e pagamentos atrasados ou em risco.",
    placeholder: "Ex.: Faça um diagnóstico rápido de gargalos e prazos em risco nesta semana...",
  },
  {
    key: "reaproveitamento_conteudo",
    label: "Reaproveitamento de conteúdo",
    description: "Sugere desdobramentos dos seus conteúdos já criados ou publicados para outras plataformas.",
    placeholder: "Ex.: Como transformar meu último vídeo longo em cortes, carrossel e newsletter?",
  },
] as const;

export type AiActionKey = (typeof AI_ACTIONS)[number]["key"];

export const PILOT_FEEDBACK_CATEGORIES = [
  { key: "dificuldade", label: "Dificuldade encontrada" },
  { key: "mais_usada", label: "Funcionalidade mais usada" },
  { key: "desnecessaria", label: "Funcionalidade desnecessária" },
  { key: "sugestao", label: "Sugestão de melhoria" },
  { key: "problema", label: "Problema / Bug" },
  { key: "economia_tempo", label: "Percepção de economia de tempo" },
  { key: "comparativo_rotina", label: "Comparativo antes x depois" },
] as const;

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/markdown",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "video/mp4",
  "video/quicktime",
  "audio/mpeg",
  "audio/mp4",
]);

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export function getPlatformLabel(id: string): string {
  return PLATFORMS.find((p) => p.id === id)?.label ?? id;
}

export function getProductionStageLabel(key: string): string {
  return PRODUCTION_STAGES.find((s) => s.key === key)?.label ?? key;
}

export function formatCurrencyBRL(value: number | string | null | undefined): string {
  const num = typeof value === "string" ? parseFloat(value) : value ?? 0;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatDateBR(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const normalized = dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

// ==============================================================================
// CreatorFlow 2.0 — Constantes de Governança, Aprovação, Planos, Chat e Feedback
// ==============================================================================

export const APPLICATION_STATUSES = [
  { key: "pendente", label: "Pendente", tone: "amber" },
  { key: "em_analise", label: "Em análise", tone: "lavender" },
  { key: "aguardando_informacoes", label: "Aguardando informações", tone: "amber" },
  { key: "aprovado", label: "Aprovado", tone: "green" },
  { key: "rejeitado", label: "Rejeitado", tone: "rose" },
] as const;

export const FEEDBACK_CATEGORIES = [
  { key: "sugestao", label: "Sugestão" },
  { key: "problema_tecnico", label: "Problema técnico" },
  { key: "dificuldade_uso", label: "Dificuldade de utilização" },
  { key: "solicitacao_funcionalidade", label: "Solicitação de funcionalidade" },
  { key: "experiencia_positiva", label: "Experiência positiva" },
  { key: "outra", label: "Outra categoria" },
] as const;

export const FEEDBACK_STATUSES = [
  { key: "recebido", label: "Recebido", tone: "neutral" },
  { key: "em_analise", label: "Em análise", tone: "lavender" },
  { key: "em_desenvolvimento", label: "Em desenvolvimento", tone: "amber" },
  { key: "implementado", label: "Implementado", tone: "green" },
  { key: "nao_planejado", label: "Não planejado", tone: "rose" },
] as const;

export const CONVERSATION_STATUSES = [
  { key: "aberta", label: "Aberta", tone: "lavender" },
  { key: "aguardando_resposta", label: "Aguardando resposta", tone: "amber" },
  { key: "resolvida", label: "Resolvida", tone: "green" },
] as const;

export const MESSAGE_CATEGORIES = [
  { key: "mensagem", label: "Mensagem" },
  { key: "feedback", label: "Feedback" },
  { key: "sugestao", label: "Sugestão" },
  { key: "problema", label: "Problema" },
] as const;

export const PLAN_STATUSES = [
  { key: "ativo", label: "Ativo" },
  { key: "em_breve", label: "Em breve" },
  { key: "inativo", label: "Inativo" },
] as const;

export const DEV_TASK_STATUSES = [
  { key: "backlog", label: "Backlog" },
  { key: "em_andamento", label: "Em desenvolvimento" },
  { key: "concluida", label: "Concluída" },
] as const;

export const ALL_PLATFORM_MODULES = [
  { key: "dashboard", label: "Dashboard" },
  { key: "ideias", label: "Banco de Ideias" },
  { key: "calendario", label: "Calendário Editorial" },
  { key: "producao", label: "Produção" },
  { key: "demandas", label: "Central de Demandas" },
  { key: "parcerias", label: "CRM de Parcerias" },
  { key: "publicacoes", label: "Publicações" },
  { key: "financeiro", label: "Financeiro" },
  { key: "assistente", label: "Assistente IA" },
  { key: "chat", label: "Chat com Admin" },
  { key: "feedback", label: "Central de Feedback" },
  { key: "piloto", label: "Área do Piloto" },
] as const;

// ==============================================================================
// CreatorFlow 3.0 — Sistema Multicategoria (11 Categorias) e Private Business
// ==============================================================================

export const CREATOR_CATEGORIES = [
  {
    key: "influenciador",
    label: "Influenciador Digital",
    description: "Calendário editorial, campanhas, marcas, publicações e métricas.",
    focusModules: ["calendario", "parcerias", "publicacoes"],
  },
  {
    key: "criador_adulto",
    label: "Criador Adulto (18+)",
    description:
      "Gestão profissional de negócios privados, limites, agenda, pacotes e proteção contra abusos (sem hospedagem explícita).",
    focusModules: ["private-business", "demandas", "financeiro"],
  },
  {
    key: "ugc",
    label: "Criador UGC",
    description: "Briefings, entregáveis, aprovações, revisões, contratos e cobranças.",
    focusModules: ["producao", "parcerias", "financeiro"],
  },
  {
    key: "youtube",
    label: "YouTube",
    description: "Roteiros longos, produção em etapas, cronograma e reaproveitamento em cortes.",
    focusModules: ["ideias", "producao", "calendario"],
  },
  {
    key: "streaming",
    label: "Streaming / Lives",
    description: "Agenda de transmissões, pautas, patrocinadores e cortes.",
    focusModules: ["calendario", "demandas", "parcerias"],
  },
  {
    key: "podcast",
    label: "Podcast",
    description: "Pautas de episódios, agenda de convidados, edição e distribuição.",
    focusModules: ["ideias", "producao", "calendario"],
  },
  {
    key: "educacao",
    label: "Criador Educacional",
    description: "Aulas, materiais, lançamentos, turmas e produtos digitais.",
    focusModules: ["ideias", "producao", "financeiro"],
  },
  {
    key: "arte_design",
    label: "Arte e Design",
    description: "Comissões, entregas criativas, prazos e portfólio comercial.",
    focusModules: ["demandas", "producao", "financeiro"],
  },
  {
    key: "fotografia",
    label: "Fotografia",
    description: "Ensaios, entregas de clientes, agenda e gestão financeira.",
    focusModules: ["calendario", "demandas", "financeiro"],
  },
  {
    key: "audiovisual",
    label: "Produção Audiovisual",
    description: "Captação, pós-produção, revisões com clientes e entregáveis.",
    focusModules: ["producao", "parcerias", "financeiro"],
  },
  {
    key: "outros",
    label: "Outros",
    description: "Fluxo flexível adaptado à sua própria operação criativa.",
    focusModules: ["dashboard", "ideias", "producao"],
  },
] as const;

export const ABUSE_REPORT_CATEGORIES = [
  { key: "solicitacao_inadequada", label: "Solicitação inadequada / abusiva" },
  { key: "assedio", label: "Assédio ou ameaça" },
  { key: "exposicao_indevida", label: "Tentativa de exposição indevida" },
  { key: "violacao_limites", label: "Desrespeito a limites profissionais" },
  { key: "suspeita_menor", label: "Suspeita envolvendo menor (Prioridade Crítica)" },
  { key: "outro", label: "Outra ocorrência de segurança" },
] as const;
