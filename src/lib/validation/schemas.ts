import { z } from "zod";

const optionalUrl = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || /^https?:\/\/.+/i.test(v),
    "Informe uma URL válida iniciando com http:// ou https://"
  )
  .optional()
  .default("");

const optionalDate = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data inválida (AAAA-MM-DD)")
  .optional()
  .nullable();

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Informe seu nome completo.").max(120),
  email: z.string().trim().email("Informe um e-mail válido.").max(180),
  password: z
    .string()
    .min(8, "A senha deve ter pelo menos 8 caracteres.")
    .max(128),
  acceptLgpd: z.boolean().refine((v) => v === true, {
    message: "É necessário concordar com os termos de privacidade e LGPD.",
  }),
});

export const signInSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
  password: z.string().min(1, "Informe sua senha."),
});

export const onboardingSchema = z.object({
  niche: z.string().trim().max(120).optional().default(""),
  content_types: z.array(z.string().trim().min(1)).default([]),
  platforms: z.array(z.string().trim().min(1)).min(1, "Selecione ao menos uma plataforma."),
  posting_frequency: z.string().trim().min(1).default("3_5_semana"),
  weekly_content_target: z.coerce.number().int().min(1).max(70).default(4),
  idea_organization_method: z.string().trim().max(300).optional().default(""),
  production_workflow_style: z.string().trim().max(300).optional().default(""),
  demand_intake_channels: z.array(z.string().trim().min(1)).default([]),
  partnership_management_style: z.string().trim().max(300).optional().default(""),
  main_operational_challenges: z.array(z.string().trim().min(1)).default([]),
  professional_goals: z.array(z.string().trim().min(1)).default([]),
  custom_categories: z.array(z.string().trim().min(1)).optional(),
  baseline_metrics: z
    .object({
      hours_organizing_per_week: z.coerce.number().min(0).max(100).nullable().optional(),
      forgotten_tasks_per_week: z.coerce.number().min(0).max(100).nullable().optional(),
      weekly_published_before: z.coerce.number().min(0).max(100).nullable().optional(),
      stress_level_before: z.coerce.number().int().min(1).max(5).nullable().optional(),
    })
    .optional(),
});

export const ideaSchema = z.object({
  title: z.string().trim().min(2, "Informe um título para a ideia.").max(180),
  description: z.string().trim().max(3000).optional().default(""),
  category: z.string().trim().max(80).optional().default("Geral"),
  platform: z.string().trim().min(1).max(40).default("instagram"),
  format: z.string().trim().max(80).optional().default("Reels / Vídeo Curto"),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional().default([]),
  references_links: z
    .array(
      z.object({
        label: z.string().trim().max(120).optional().default("Referência"),
        url: z.string().trim().url("Link de referência inválido."),
      })
    )
    .max(20)
    .optional()
    .default([]),
  status: z
    .enum(["captured", "exploring", "ready", "converted", "archived"])
    .optional()
    .default("captured"),
});

export const batchImportIdeasSchema = z.object({
  rawText: z.string().trim().min(2, "Cole ao menos uma ideia para importar.").max(20000),
  platform: z.string().trim().default("instagram"),
  category: z.string().trim().default("Geral"),
  format: z.string().trim().default("Reels / Vídeo Curto"),
});

export const contentItemSchema = z.object({
  title: z.string().trim().min(2, "Informe o título do conteúdo.").max(200),
  description: z.string().trim().max(4000).optional().default(""),
  objective: z.string().trim().max(500).optional().default(""),
  primary_platform: z.string().trim().min(1).max(40).default("instagram"),
  platforms: z.array(z.string().trim().min(1)).optional(),
  format: z.string().trim().max(80).optional().default("Reels / Vídeo Curto"),
  script: z.string().max(25000).optional().default(""),
  caption: z.string().max(10000).optional().default(""),
  hashtags: z.array(z.string().trim().min(1).max(60)).max(40).optional().default([]),
  references_links: z
    .array(
      z.object({
        label: z.string().trim().max(120).optional().default("Referência"),
        url: z.string().trim().url("URL inválida."),
      })
    )
    .optional()
    .default([]),
  status: z
    .enum([
      "ideia",
      "planejamento",
      "roteiro",
      "preparacao",
      "gravacao",
      "edicao",
      "revisao",
      "aprovado",
      "publicado",
    ])
    .optional()
    .default("ideia"),
  priority: z.enum(["baixa", "media", "alta", "urgente"]).optional().default("media"),
  due_date: optionalDate,
  idea_id: z.string().uuid().optional().nullable(),
});

export const productionTaskSchema = z.object({
  title: z.string().trim().min(2, "Informe o título da tarefa.").max(180),
  description: z.string().trim().max(2000).optional().default(""),
  content_item_id: z.string().uuid().optional().nullable(),
  status: z
    .enum(["pendente", "em_andamento", "concluida", "cancelada"])
    .optional()
    .default("pendente"),
  priority: z.enum(["baixa", "media", "alta", "urgente"]).optional().default("media"),
  due_date: optionalDate,
});

export const editorialCalendarSchema = z.object({
  title: z.string().trim().min(2, "Informe o título do agendamento.").max(180),
  content_item_id: z.string().uuid().optional().nullable(),
  platform: z.string().trim().min(1).default("instagram"),
  platforms: z.array(z.string().trim().min(1)).min(1).optional(),
  scheduled_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data válida (AAAA-MM-DD)."),
  scheduled_time: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Horário inválido (HH:MM).")
    .optional()
    .default("18:00"),
  status: z
    .enum(["ideia", "planejado", "em_producao", "pronto", "publicado", "adiado"])
    .optional()
    .default("planejado"),
  notes: z.string().trim().max(2000).optional().default(""),
});

export const demandSchema = z.object({
  title: z.string().trim().min(2, "Informe o assunto da demanda.").max(180),
  contact_name: z.string().trim().min(2, "Informe o nome do contato.").max(140),
  contact_email: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "E-mail inválido.")
    .optional()
    .default(""),
  description: z.string().trim().max(4000).optional().default(""),
  category: z
    .enum([
      "solicitacao_comercial",
      "parceria",
      "publicidade",
      "evento",
      "producao_conteudo",
      "orcamento",
      "compromisso",
      "outra",
    ])
    .default("solicitacao_comercial"),
  custom_category: z.string().trim().max(80).optional().default(""),
  priority: z.enum(["baixa", "media", "alta", "urgente"]).default("media"),
  received_at: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  due_date: optionalDate,
  status: z
    .enum([
      "recebida",
      "em_analise",
      "aguardando_resposta",
      "em_andamento",
      "concluida",
      "recusada",
      "arquivada",
    ])
    .optional()
    .default("recebida"),
  notes: z.string().trim().max(3000).optional().default(""),
});

export const brandSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da marca.").max(140),
  segment: z.string().trim().max(100).optional().default(""),
  website: optionalUrl,
  instagram_handle: z.string().trim().max(80).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do contato.").max(140),
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "E-mail inválido.")
    .optional()
    .default(""),
  phone: z.string().trim().max(40).optional().default(""),
  role: z.string().trim().max(80).optional().default(""),
  organization_type: z
    .enum(["marca", "agencia", "assessoria", "produtora", "outro"])
    .default("marca"),
  organization_name: z.string().trim().max(140).optional().default(""),
  brand_id: z.string().uuid().optional().nullable(),
  notes: z.string().trim().max(2000).optional().default(""),
});

export const partnershipSchema = z.object({
  title: z.string().trim().min(2, "Informe o título da parceria.").max(180),
  brand_id: z.string().uuid().optional().nullable(),
  contact_id: z.string().uuid().optional().nullable(),
  demand_id: z.string().uuid().optional().nullable(),
  stage: z
    .enum([
      "lead",
      "proposta_recebida",
      "proposta_enviada",
      "negociacao",
      "fechada",
      "em_execucao",
      "concluida",
      "perdida",
    ])
    .default("lead"),
  agreed_value: z.coerce.number().min(0, "O valor não pode ser negativo.").default(0),
  start_date: optionalDate,
  end_date: optionalDate,
  contract_notes: z.string().trim().max(4000).optional().default(""),
  notes: z.string().trim().max(3000).optional().default(""),
});

export const proposalSchema = z.object({
  partnership_id: z.string().uuid("Parceria inválida."),
  direction: z.enum(["recebida", "enviada"]).default("recebida"),
  title: z.string().trim().min(2, "Informe o título da proposta.").max(180),
  scope: z.string().trim().max(4000).optional().default(""),
  amount: z.coerce.number().min(0).default(0),
  status: z
    .enum(["rascunho", "enviada", "recebida", "em_negociacao", "aprovada", "recusada"])
    .default("em_negociacao"),
  valid_until: optionalDate,
  notes: z.string().trim().max(2000).optional().default(""),
});

export const deliverableSchema = z.object({
  partnership_id: z.string().uuid("Parceria inválida."),
  content_item_id: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(2, "Informe o entregável.").max(180),
  platform: z.string().trim().min(1).default("instagram"),
  format: z.string().trim().max(80).optional().default("Reels / Vídeo Curto"),
  due_date: optionalDate,
  status: z
    .enum(["pendente", "em_producao", "enviado", "aprovado", "publicado"])
    .default("pendente"),
  proof_url: optionalUrl,
  notes: z.string().trim().max(2000).optional().default(""),
});

export const publishedContentSchema = z.object({
  title: z.string().trim().min(2, "Informe o título da publicação.").max(180),
  content_item_id: z.string().uuid().optional().nullable(),
  partnership_id: z.string().uuid().optional().nullable(),
  platform: z.string().trim().min(1).default("instagram"),
  published_url: optionalUrl,
  published_at: z.string().optional(),
  caption: z.string().max(10000).optional().default(""),
  hashtags: z.array(z.string().trim().min(1).max(60)).max(50).optional().default([]),
  campaign_name: z.string().trim().max(140).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
});

export const contentMetricSchema = z.object({
  published_content_id: z.string().uuid("Publicação inválida."),
  views: z.coerce.number().int().min(0).default(0),
  likes: z.coerce.number().int().min(0).default(0),
  comments: z.coerce.number().int().min(0).default(0),
  shares: z.coerce.number().int().min(0).default(0),
  saves: z.coerce.number().int().min(0).default(0),
  clicks: z.coerce.number().int().min(0).default(0),
  reach: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(1000).optional().default(""),
});

export const financialTransactionSchema = z.object({
  partnership_id: z.string().uuid().optional().nullable(),
  type: z.enum(["receita", "despesa"]),
  category: z.string().trim().min(1, "Informe a categoria.").max(80),
  description: z.string().trim().min(2, "Informe a descrição.").max(200),
  amount: z.coerce.number().min(0.01, "Informe um valor maior que zero."),
  status: z
    .enum(["previsto", "pendente", "pago", "recebido", "atrasado", "cancelado"])
    .default("pendente"),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
  paid_at: optionalDate,
  notes: z.string().trim().max(2000).optional().default(""),
});

export const communicationProfileSchema = z.object({
  tone_of_voice: z.string().trim().min(2).max(200),
  writing_style: z.string().trim().min(2).max(300),
  habitual_expressions: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  communication_preferences: z.string().trim().max(2000).optional().default(""),
  preferred_words: z.array(z.string().trim().min(1).max(60)).max(40).default([]),
  avoided_words: z.array(z.string().trim().min(1).max(60)).max(40).default([]),
  audience_relationship_style: z.string().trim().max(300).optional().default(""),
  approved_examples: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        text: z.string().trim().min(5).max(3000),
        platform: z.string().trim().max(40).optional().default("instagram"),
      })
    )
    .max(20)
    .optional()
    .default([]),
  ai_enabled: z.boolean().optional().default(true),
});

export const aiGenerateSchema = z.object({
  action_type: z.enum([
    "sugestao_ideias",
    "organizacao_tarefas",
    "planejamento_semanal",
    "geracao_roteiro",
    "sugestao_legenda",
    "revisao_texto",
    "organizacao_demandas",
    "resposta_comercial",
    "identificacao_atrasos",
    "reaproveitamento_conteudo",
  ]),
  prompt_input: z.string().trim().min(3, "Escreva o que deseja solicitar à assistente.").max(6000),
});

export const aiFeedbackSchema = z.object({
  represents_creator_voice: z.boolean(),
  feedback_note: z.string().trim().max(1000).optional().default(""),
  corrected_output: z.string().trim().max(10000).optional().default(""),
  add_to_approved_examples: z.boolean().optional().default(false),
});

export const socialAccountSchema = z.object({
  platform: z.enum([
    "instagram",
    "tiktok",
    "youtube",
    "shorts",
    "linkedin",
    "pinterest",
    "threads",
    "x",
    "blog",
    "newsletter",
    "outro",
  ]),
  handle: z.string().trim().min(1, "Informe o @ ou identificador.").max(100),
  display_name: z.string().trim().max(120).optional().default(""),
  profile_url: optionalUrl,
  followers_count: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(500).optional().default(""),
});

export const pilotFeedbackSchema = z.object({
  category: z.enum([
    "dificuldade",
    "mais_usada",
    "desnecessaria",
    "sugestao",
    "problema",
    "economia_tempo",
    "comparativo_rotina",
  ]),
  title: z.string().trim().min(2, "Informe um resumo.").max(160),
  description: z.string().trim().max(3000).optional().default(""),
  time_saved_minutes_week: z.coerce.number().int().min(0).max(5000).nullable().optional(),
  rating: z.coerce.number().int().min(1).max(5).nullable().optional(),
});

export const settingsProfileSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  display_name: z.string().trim().min(1).max(80),
  bio: z.string().trim().max(500).optional().default(""),
  niche: z.string().trim().max(120).optional().default(""),
  timezone: z.string().trim().min(2).max(80).default("America/Sao_Paulo"),
  workspace_name: z.string().trim().min(2).max(120).optional(),
  ai_data_consent: z.boolean().optional(),
  data_retention_days: z.coerce.number().int().min(30).max(3650).optional(),
  custom_categories: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  notification_settings: z
    .object({
      deadline_alerts: z.boolean(),
      deadline_hours_before: z.coerce.number().int().min(1).max(168),
      demand_reminders: z.boolean(),
      payment_alerts: z.boolean(),
      weekly_digest: z.boolean(),
    })
    .optional(),
});
