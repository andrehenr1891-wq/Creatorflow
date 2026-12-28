-- ==============================================================================
-- Migration 0001: Estrutura Relacional Inicial do CreatorFlow
-- Contém todas as 25 tabelas previstas + pilot_feedback, constraints, índices
-- e triggers de manutenção automática.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Função genérica de atualização de updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. users (espelho público controlado do auth.users para integridade referencial)
CREATE TABLE IF NOT EXISTS public.users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

-- 2. profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  display_name text NOT NULL DEFAULT '',
  avatar_url text,
  bio text DEFAULT '',
  niche text DEFAULT '',
  timezone text NOT NULL DEFAULT 'America/Sao_Paulo',
  locale text NOT NULL DEFAULT 'pt-BR',
  onboarding_completed boolean NOT NULL DEFAULT false,
  ai_data_consent boolean NOT NULL DEFAULT false,
  ai_consent_at timestamptz,
  data_retention_days integer NOT NULL DEFAULT 365 CHECK (data_retention_days BETWEEN 30 AND 3650),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. workspaces
CREATE TABLE IF NOT EXISTS public.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) >= 1),
  slug text NOT NULL UNIQUE,
  type text NOT NULL DEFAULT 'solo' CHECK (type IN ('solo', 'team', 'agency')),
  owner_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. workspace_members
CREATE TABLE IF NOT EXISTS public.workspace_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin', 'editor', 'viewer')),
  invited_at timestamptz NOT NULL DEFAULT now(),
  joined_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, user_id)
);

-- 5. creator_preferences
CREATE TABLE IF NOT EXISTS public.creator_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  content_types text[] NOT NULL DEFAULT ARRAY[]::text[],
  platforms text[] NOT NULL DEFAULT ARRAY['instagram', 'tiktok']::text[],
  posting_frequency text NOT NULL DEFAULT '3_5_semana',
  weekly_content_target integer NOT NULL DEFAULT 4 CHECK (weekly_content_target BETWEEN 1 AND 70),
  idea_organization_method text DEFAULT '',
  production_workflow_style text DEFAULT '',
  demand_intake_channels text[] NOT NULL DEFAULT ARRAY[]::text[],
  partnership_management_style text DEFAULT '',
  main_operational_challenges text[] NOT NULL DEFAULT ARRAY[]::text[],
  professional_goals text[] NOT NULL DEFAULT ARRAY[]::text[],
  custom_categories text[] NOT NULL DEFAULT ARRAY['Educativo', 'Bastidores', 'Tendências', 'Publi', 'Opinião']::text[],
  workflow_stages jsonb NOT NULL DEFAULT '[
    {"key":"ideia","label":"Ideia","enabled":true},
    {"key":"planejamento","label":"Planejamento","enabled":true},
    {"key":"roteiro","label":"Roteiro","enabled":true},
    {"key":"preparacao","label":"Preparação","enabled":true},
    {"key":"gravacao","label":"Gravação","enabled":true},
    {"key":"edicao","label":"Edição","enabled":true},
    {"key":"revisao","label":"Revisão","enabled":true},
    {"key":"aprovado","label":"Aprovado","enabled":true},
    {"key":"publicado","label":"Publicado","enabled":true}
  ]'::jsonb,
  notification_settings jsonb NOT NULL DEFAULT '{
    "deadline_alerts": true,
    "deadline_hours_before": 24,
    "demand_reminders": true,
    "payment_alerts": true,
    "weekly_digest": true
  }'::jsonb,
  baseline_metrics jsonb NOT NULL DEFAULT '{
    "hours_organizing_per_week": null,
    "forgotten_tasks_per_week": null,
    "weekly_published_before": null,
    "stress_level_before": null
  }'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. communication_profiles
CREATE TABLE IF NOT EXISTS public.communication_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tone_of_voice text NOT NULL DEFAULT 'Autêntico, acolhedor e direto',
  writing_style text NOT NULL DEFAULT 'Frases claras, ritmo leve e linguagem natural',
  habitual_expressions text[] NOT NULL DEFAULT ARRAY[]::text[],
  communication_preferences text DEFAULT '',
  preferred_words text[] NOT NULL DEFAULT ARRAY[]::text[],
  avoided_words text[] NOT NULL DEFAULT ARRAY[]::text[],
  audience_relationship_style text DEFAULT 'Próximo e conversacional, como uma conversa real',
  approved_examples jsonb NOT NULL DEFAULT '[]'::jsonb,
  ai_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 7. social_accounts (NUNCA armazena senhas nem credenciais externas)
CREATE TABLE IF NOT EXISTS public.social_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('instagram', 'tiktok', 'youtube', 'shorts', 'linkedin', 'pinterest', 'threads', 'x', 'blog', 'newsletter', 'outro')),
  handle text NOT NULL,
  display_name text DEFAULT '',
  profile_url text DEFAULT '',
  followers_count integer NOT NULL DEFAULT 0 CHECK (followers_count >= 0),
  connection_status text NOT NULL DEFAULT 'manual' CHECK (connection_status IN ('manual', 'pending_oauth', 'connected')),
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 8. ideas
CREATE TABLE IF NOT EXISTS public.ideas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) >= 1),
  description text DEFAULT '',
  category text DEFAULT 'Geral',
  platform text NOT NULL DEFAULT 'instagram',
  format text DEFAULT 'Reels / Vídeo Curto',
  tags text[] NOT NULL DEFAULT ARRAY[]::text[],
  references_links jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'captured' CHECK (status IN ('captured', 'exploring', 'ready', 'converted', 'archived')),
  converted_content_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 9. content_items
CREATE TABLE IF NOT EXISTS public.content_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  assigned_to uuid REFERENCES public.users(id) ON DELETE SET NULL,
  idea_id uuid REFERENCES public.ideas(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) >= 1),
  description text DEFAULT '',
  objective text DEFAULT '',
  primary_platform text NOT NULL DEFAULT 'instagram',
  format text DEFAULT 'Reels / Vídeo Curto',
  script text DEFAULT '',
  caption text DEFAULT '',
  hashtags text[] NOT NULL DEFAULT ARRAY[]::text[],
  references_links jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'ideia' CHECK (status IN (
    'ideia', 'planejamento', 'roteiro', 'preparacao',
    'gravacao', 'edicao', 'revisao', 'aprovado', 'publicado'
  )),
  priority text NOT NULL DEFAULT 'media' CHECK (priority IN ('baixa', 'media', 'alta', 'urgente')),
  due_date date,
  scheduled_at timestamptz,
  published_at timestamptz,
  history jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- FK de volta em ideas.converted_content_id
ALTER TABLE public.ideas
  DROP CONSTRAINT IF EXISTS ideas_converted_content_id_fkey;
ALTER TABLE public.ideas
  ADD CONSTRAINT ideas_converted_content_id_fkey
  FOREIGN KEY (converted_content_id) REFERENCES public.content_items(id) ON DELETE SET NULL;

-- 10. content_platforms (multiplataforma por conteúdo)
CREATE TABLE IF NOT EXISTS public.content_platforms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  content_item_id uuid NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  platform text NOT NULL,
  format text DEFAULT '',
  custom_caption text DEFAULT '',
  scheduled_at timestamptz,
  status text NOT NULL DEFAULT 'planejado' CHECK (status IN ('planejado', 'pronto', 'publicado')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (content_item_id, platform)
);

-- 11. production_tasks
CREATE TABLE IF NOT EXISTS public.production_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  content_item_id uuid REFERENCES public.content_items(id) ON DELETE CASCADE,
  assigned_to uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) >= 1),
  description text DEFAULT '',
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'em_andamento', 'concluida', 'cancelada')),
  priority text NOT NULL DEFAULT 'media' CHECK (priority IN ('baixa', 'media', 'alta', 'urgente')),
  due_date date,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 12. editorial_calendar
CREATE TABLE IF NOT EXISTS public.editorial_calendar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  content_item_id uuid REFERENCES public.content_items(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) >= 1),
  platform text NOT NULL DEFAULT 'instagram',
  platforms text[] NOT NULL DEFAULT ARRAY['instagram']::text[],
  scheduled_date date NOT NULL,
  scheduled_time text DEFAULT '18:00',
  status text NOT NULL DEFAULT 'planejado' CHECK (status IN ('ideia', 'planejado', 'em_producao', 'pronto', 'publicado', 'adiado')),
  notes text DEFAULT '',
  reminder_sent boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 13. brands
CREATE TABLE IF NOT EXISTS public.brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) >= 1),
  segment text DEFAULT '',
  website text DEFAULT '',
  instagram_handle text DEFAULT '',
  notes text DEFAULT '',
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 14. contacts
CREATE TABLE IF NOT EXISTS public.contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid REFERENCES public.brands(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (char_length(trim(name)) >= 1),
  email text DEFAULT '',
  phone text DEFAULT '',
  role text DEFAULT '',
  organization_type text NOT NULL DEFAULT 'marca' CHECK (organization_type IN ('marca', 'agencia', 'assessoria', 'produtora', 'outro')),
  organization_name text DEFAULT '',
  notes text DEFAULT '',
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 15. demands
CREATE TABLE IF NOT EXISTS public.demands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES public.contacts(id) ON DELETE SET NULL,
  contact_name text NOT NULL CHECK (char_length(trim(contact_name)) >= 1),
  contact_email text DEFAULT '',
  title text NOT NULL CHECK (char_length(trim(title)) >= 1),
  description text DEFAULT '',
  category text NOT NULL DEFAULT 'solicitacao_comercial' CHECK (category IN (
    'solicitacao_comercial', 'parceria', 'publicidade', 'evento',
    'producao_conteudo', 'orcamento', 'compromisso', 'outra'
  )),
  custom_category text DEFAULT '',
  priority text NOT NULL DEFAULT 'media' CHECK (priority IN ('baixa', 'media', 'alta', 'urgente')),
  received_at date NOT NULL DEFAULT CURRENT_DATE,
  due_date date,
  status text NOT NULL DEFAULT 'recebida' CHECK (status IN (
    'recebida', 'em_analise', 'aguardando_resposta', 'em_andamento',
    'concluida', 'recusada', 'arquivada'
  )),
  notes text DEFAULT '',
  history jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 16. partnerships
CREATE TABLE IF NOT EXISTS public.partnerships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid REFERENCES public.brands(id) ON DELETE SET NULL,
  contact_id uuid REFERENCES public.contacts(id) ON DELETE SET NULL,
  demand_id uuid REFERENCES public.demands(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) >= 1),
  stage text NOT NULL DEFAULT 'lead' CHECK (stage IN (
    'lead', 'proposta_recebida', 'proposta_enviada', 'negociacao',
    'fechada', 'em_execucao', 'concluida', 'perdida'
  )),
  agreed_value numeric(12, 2) NOT NULL DEFAULT 0 CHECK (agreed_value >= 0),
  currency text NOT NULL DEFAULT 'BRL',
  start_date date,
  end_date date,
  contract_notes text DEFAULT '',
  notes text DEFAULT '',
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 17. proposals
CREATE TABLE IF NOT EXISTS public.proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  partnership_id uuid NOT NULL REFERENCES public.partnerships(id) ON DELETE CASCADE,
  direction text NOT NULL DEFAULT 'recebida' CHECK (direction IN ('recebida', 'enviada')),
  title text NOT NULL CHECK (char_length(trim(title)) >= 1),
  scope text DEFAULT '',
  amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'BRL',
  status text NOT NULL DEFAULT 'em_negociacao' CHECK (status IN ('rascunho', 'enviada', 'recebida', 'em_negociacao', 'aprovada', 'recusada')),
  valid_until date,
  notes text DEFAULT '',
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 18. deliverables
CREATE TABLE IF NOT EXISTS public.deliverables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  partnership_id uuid NOT NULL REFERENCES public.partnerships(id) ON DELETE CASCADE,
  content_item_id uuid REFERENCES public.content_items(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) >= 1),
  platform text NOT NULL DEFAULT 'instagram',
  format text DEFAULT 'Reels / Vídeo Curto',
  due_date date,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'em_producao', 'enviado', 'aprovado', 'publicado')),
  proof_url text DEFAULT '',
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 19. published_content
CREATE TABLE IF NOT EXISTS public.published_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  content_item_id uuid REFERENCES public.content_items(id) ON DELETE SET NULL,
  partnership_id uuid REFERENCES public.partnerships(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) >= 1),
  platform text NOT NULL DEFAULT 'instagram',
  published_url text DEFAULT '',
  published_at timestamptz NOT NULL DEFAULT now(),
  caption text DEFAULT '',
  hashtags text[] NOT NULL DEFAULT ARRAY[]::text[],
  campaign_name text DEFAULT '',
  notes text DEFAULT '',
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 20. content_metrics
CREATE TABLE IF NOT EXISTS public.content_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  published_content_id uuid NOT NULL REFERENCES public.published_content(id) ON DELETE CASCADE,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  views integer NOT NULL DEFAULT 0 CHECK (views >= 0),
  likes integer NOT NULL DEFAULT 0 CHECK (likes >= 0),
  comments integer NOT NULL DEFAULT 0 CHECK (comments >= 0),
  shares integer NOT NULL DEFAULT 0 CHECK (shares >= 0),
  saves integer NOT NULL DEFAULT 0 CHECK (saves >= 0),
  clicks integer NOT NULL DEFAULT 0 CHECK (clicks >= 0),
  reach integer NOT NULL DEFAULT 0 CHECK (reach >= 0),
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 21. financial_transactions
CREATE TABLE IF NOT EXISTS public.financial_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  partnership_id uuid REFERENCES public.partnerships(id) ON DELETE SET NULL,
  type text NOT NULL CHECK (type IN ('receita', 'despesa')),
  category text NOT NULL DEFAULT 'Parceria',
  description text NOT NULL CHECK (char_length(trim(description)) >= 1),
  amount numeric(12, 2) NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'BRL',
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('previsto', 'pendente', 'pago', 'recebido', 'atrasado', 'cancelado')),
  due_date date NOT NULL DEFAULT CURRENT_DATE,
  paid_at date,
  notes text DEFAULT '',
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 22. files
CREATE TABLE IF NOT EXISTS public.files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  entity_type text NOT NULL DEFAULT 'general' CHECK (entity_type IN ('idea', 'content_item', 'demand', 'partnership', 'proposal', 'general')),
  entity_id uuid,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes >= 0 AND size_bytes <= 52428800),
  storage_path text NOT NULL,
  public_url text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 23. notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'sistema' CHECK (type IN ('prazo', 'demanda', 'parceria', 'financeiro', 'ia', 'sistema')),
  title text NOT NULL,
  body text DEFAULT '',
  link text DEFAULT '/dashboard',
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 24. ai_interactions
CREATE TABLE IF NOT EXISTS public.ai_interactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  action_type text NOT NULL CHECK (action_type IN (
    'sugestao_ideias', 'organizacao_tarefas', 'planejamento_semanal',
    'geracao_roteiro', 'sugestao_legenda', 'revisao_texto',
    'organizacao_demandas', 'resposta_comercial', 'identificacao_atrasos',
    'reaproveitamento_conteudo'
  )),
  prompt_input text NOT NULL,
  context_summary text DEFAULT '',
  response_output text NOT NULL,
  represents_creator_voice boolean,
  feedback_note text DEFAULT '',
  corrected_output text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 25. audit_logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 26. pilot_feedback (Piloto com criadora real — Seção 12)
CREATE TABLE IF NOT EXISTS public.pilot_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN (
    'dificuldade', 'mais_usada', 'desnecessaria', 'sugestao',
    'problema', 'economia_tempo', 'comparativo_rotina'
  )),
  title text NOT NULL CHECK (char_length(trim(title)) >= 1),
  description text DEFAULT '',
  time_saved_minutes_week integer CHECK (time_saved_minutes_week IS NULL OR time_saved_minutes_week >= 0),
  rating integer CHECK (rating IS NULL OR (rating BETWEEN 1 AND 5)),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ==============================================================================
-- Índices de performance
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_workspace_members_user ON public.workspace_members(user_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_ws ON public.workspace_members(workspace_id);
CREATE INDEX IF NOT EXISTS idx_social_accounts_ws ON public.social_accounts(workspace_id);
CREATE INDEX IF NOT EXISTS idx_ideas_ws_status ON public.ideas(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_content_items_ws_status ON public.content_items(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_content_items_ws_due ON public.content_items(workspace_id, due_date);
CREATE INDEX IF NOT EXISTS idx_content_platforms_item ON public.content_platforms(content_item_id);
CREATE INDEX IF NOT EXISTS idx_production_tasks_ws_status ON public.production_tasks(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_production_tasks_ws_due ON public.production_tasks(workspace_id, due_date);
CREATE INDEX IF NOT EXISTS idx_editorial_calendar_ws_date ON public.editorial_calendar(workspace_id, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_demands_ws_status ON public.demands(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_demands_ws_due ON public.demands(workspace_id, due_date);
CREATE INDEX IF NOT EXISTS idx_brands_ws ON public.brands(workspace_id);
CREATE INDEX IF NOT EXISTS idx_contacts_ws ON public.contacts(workspace_id);
CREATE INDEX IF NOT EXISTS idx_partnerships_ws_stage ON public.partnerships(workspace_id, stage);
CREATE INDEX IF NOT EXISTS idx_proposals_partnership ON public.proposals(partnership_id);
CREATE INDEX IF NOT EXISTS idx_deliverables_partnership ON public.deliverables(partnership_id);
CREATE INDEX IF NOT EXISTS idx_published_content_ws_date ON public.published_content(workspace_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_metrics_pub ON public.content_metrics(published_content_id);
CREATE INDEX IF NOT EXISTS idx_financial_ws_due ON public.financial_transactions(workspace_id, due_date);
CREATE INDEX IF NOT EXISTS idx_financial_ws_status ON public.financial_transactions(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_files_ws_entity ON public.files(workspace_id, entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_interactions_ws ON public.ai_interactions(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_ws ON public.audit_logs(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pilot_feedback_ws ON public.pilot_feedback(workspace_id, created_at DESC);

-- ==============================================================================
-- Triggers de updated_at
-- ==============================================================================
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'users', 'profiles', 'workspaces', 'creator_preferences', 'communication_profiles',
    'social_accounts', 'ideas', 'content_items', 'production_tasks', 'editorial_calendar',
    'brands', 'contacts', 'demands', 'partnerships', 'proposals', 'deliverables',
    'published_content', 'financial_transactions'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I;', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      t, t
    );
  END LOOP;
END $$;

-- ==============================================================================
-- Provisionamento automático de conta e workspace solo no cadastro (auth.users)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
  v_ws_id uuid;
  v_slug text;
BEGIN
  v_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
    split_part(NEW.email, '@', 1)
  );
  v_slug := 'ws-' || replace(NEW.id::text, '-', '');

  INSERT INTO public.users (id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profiles (id, full_name, display_name)
  VALUES (NEW.id, v_name, split_part(v_name, ' ', 1))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.workspaces (name, slug, type, owner_id)
  VALUES ('Estúdio de ' || split_part(v_name, ' ', 1), v_slug, 'solo', NEW.id)
  RETURNING id INTO v_ws_id;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (v_ws_id, NEW.id, 'owner')
  ON CONFLICT (workspace_id, user_id) DO NOTHING;

  INSERT INTO public.creator_preferences (workspace_id, user_id)
  VALUES (v_ws_id, NEW.id)
  ON CONFLICT (workspace_id) DO NOTHING;

  INSERT INTO public.communication_profiles (workspace_id, user_id)
  VALUES (v_ws_id, NEW.id)
  ON CONFLICT (workspace_id) DO NOTHING;

  INSERT INTO public.notifications (workspace_id, user_id, type, title, body, link)
  VALUES (
    v_ws_id,
    NEW.id,
    'sistema',
    'Bem-vinda ao CreatorFlow!',
    'Complete seu onboarding para personalizar categorias, rotina e sugestões da assistente.',
    '/onboarding'
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
-- ==============================================================================
-- Migration 0002: Row Level Security (RLS) em todas as tabelas do CreatorFlow
-- Garante isolamento absoluto entre workspaces e usuários autorizados.
-- ==============================================================================

-- Funções auxiliares de autorização (SECURITY DEFINER para evitar recursão em RLS)
CREATE OR REPLACE FUNCTION public.is_workspace_member(target_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = target_workspace_id
      AND wm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.has_workspace_role(target_workspace_id uuid, allowed_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = target_workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role = ANY(allowed_roles)
  );
$$;

GRANT USAGE ON SCHEMA public TO authenticated, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_workspace_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_workspace_role(uuid, text[]) TO authenticated;

-- Habilitar RLS e FORÇAR RLS em todas as 26 tabelas
DO $$
DECLARE
  t text;
  all_tables text[] := ARRAY[
    'users', 'profiles', 'workspaces', 'workspace_members',
    'creator_preferences', 'communication_profiles', 'social_accounts',
    'ideas', 'content_items', 'content_platforms', 'production_tasks',
    'editorial_calendar', 'brands', 'contacts', 'demands',
    'partnerships', 'proposals', 'deliverables', 'published_content',
    'content_metrics', 'financial_transactions', 'files',
    'notifications', 'ai_interactions', 'audit_logs', 'pilot_feedback'
  ];
BEGIN
  FOREACH t IN ARRAY all_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', t);
  END LOOP;
END $$;

-- 1. users: usuário vê e atualiza apenas o próprio registro
DROP POLICY IF EXISTS users_self_select ON public.users;
CREATE POLICY users_self_select ON public.users
  FOR SELECT TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS users_self_update ON public.users;
CREATE POLICY users_self_update ON public.users
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- 2. profiles: usuário vê e edita o próprio perfil (e membros do mesmo workspace podem ler nome/avatar)
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.workspace_members m1
      JOIN public.workspace_members m2 ON m1.workspace_id = m2.workspace_id
      WHERE m1.user_id = auth.uid() AND m2.user_id = profiles.id
    )
  );

DROP POLICY IF EXISTS profiles_self_update ON public.profiles;
CREATE POLICY profiles_self_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- 3. workspaces
DROP POLICY IF EXISTS workspaces_member_select ON public.workspaces;
CREATE POLICY workspaces_member_select ON public.workspaces
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(id));

DROP POLICY IF EXISTS workspaces_owner_insert ON public.workspaces;
CREATE POLICY workspaces_owner_insert ON public.workspaces
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS workspaces_admin_update ON public.workspaces;
CREATE POLICY workspaces_admin_update ON public.workspaces
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_workspace_role(id, ARRAY['owner', 'admin']));

DROP POLICY IF EXISTS workspaces_owner_delete ON public.workspaces;
CREATE POLICY workspaces_owner_delete ON public.workspaces
  FOR DELETE TO authenticated
  USING (owner_id = auth.uid());

-- 4. workspace_members
DROP POLICY IF EXISTS workspace_members_select ON public.workspace_members;
CREATE POLICY workspace_members_select ON public.workspace_members
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS workspace_members_admin_insert ON public.workspace_members;
CREATE POLICY workspace_members_admin_insert ON public.workspace_members
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    OR (user_id = auth.uid() AND EXISTS (
      SELECT 1 FROM public.workspaces w WHERE w.id = workspace_id AND w.owner_id = auth.uid()
    ))
  );

DROP POLICY IF EXISTS workspace_members_admin_update ON public.workspace_members;
CREATE POLICY workspace_members_admin_update ON public.workspace_members
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']));

DROP POLICY IF EXISTS workspace_members_admin_delete ON public.workspace_members;
CREATE POLICY workspace_members_admin_delete ON public.workspace_members
  FOR DELETE TO authenticated
  USING (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    OR user_id = auth.uid()
  );

-- 5..26 Tabelas escopadas por workspace_id (leitura para membros, escrita para owner/admin/editor)
DO $$
DECLARE
  t text;
  ws_tables text[] := ARRAY[
    'creator_preferences', 'communication_profiles', 'social_accounts',
    'ideas', 'content_items', 'content_platforms', 'production_tasks',
    'editorial_calendar', 'brands', 'contacts', 'demands',
    'partnerships', 'proposals', 'deliverables', 'published_content',
    'content_metrics', 'financial_transactions', 'files',
    'ai_interactions', 'pilot_feedback'
  ];
BEGIN
  FOREACH t IN ARRAY ws_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_select ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_select ON public.%I FOR SELECT TO authenticated USING (public.is_workspace_member(workspace_id));',
      t, t
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_insert ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_insert ON public.%I FOR INSERT TO authenticated WITH CHECK (public.has_workspace_role(workspace_id, ARRAY[''owner'', ''admin'', ''editor'']));',
      t, t
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_update ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_update ON public.%I FOR UPDATE TO authenticated USING (public.has_workspace_role(workspace_id, ARRAY[''owner'', ''admin'', ''editor''])) WITH CHECK (public.has_workspace_role(workspace_id, ARRAY[''owner'', ''admin'', ''editor'']));',
      t, t
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_delete ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_delete ON public.%I FOR DELETE TO authenticated USING (public.has_workspace_role(workspace_id, ARRAY[''owner'', ''admin'', ''editor'']));',
      t, t
    );
  END LOOP;
END $$;

-- notifications: visível e editável apenas pelo destinatário no workspace
DROP POLICY IF EXISTS notifications_select ON public.notifications;
CREATE POLICY notifications_select ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS notifications_insert ON public.notifications;
CREATE POLICY notifications_insert ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS notifications_update ON public.notifications;
CREATE POLICY notifications_update ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND public.is_workspace_member(workspace_id))
  WITH CHECK (user_id = auth.uid() AND public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS notifications_delete ON public.notifications;
CREATE POLICY notifications_delete ON public.notifications
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() AND public.is_workspace_member(workspace_id));

-- audit_logs: append-only (leitura para membros do workspace ou próprio usuário; inserção autenticada; sem update/delete)
DROP POLICY IF EXISTS audit_logs_select ON public.audit_logs;
CREATE POLICY audit_logs_select ON public.audit_logs
  FOR SELECT TO authenticated
  USING (
    (workspace_id IS NOT NULL AND public.is_workspace_member(workspace_id))
    OR user_id = auth.uid()
  );

DROP POLICY IF EXISTS audit_logs_insert ON public.audit_logs;
CREATE POLICY audit_logs_insert ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND (workspace_id IS NULL OR public.is_workspace_member(workspace_id))
  );
-- ==============================================================================
-- Migration 0003: Supabase Storage Bucket & Policies (Produção Supabase)
-- ==============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'storage' AND table_name = 'buckets') THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'creatorflow-files',
      'creatorflow-files',
      false,
      52428800,
      ARRAY[
        'image/jpeg', 'image/png', 'image/webp', 'image/gif',
        'application/pdf', 'text/plain', 'text/markdown',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'video/mp4', 'video/quicktime', 'audio/mpeg', 'audio/mp4'
      ]
    )
    ON CONFLICT (id) DO NOTHING;

    BEGIN
      DROP POLICY IF EXISTS "creatorflow_storage_select" ON storage.objects;
      CREATE POLICY "creatorflow_storage_select" ON storage.objects
        FOR SELECT TO authenticated
        USING (
          bucket_id = 'creatorflow-files'
          AND public.is_workspace_member((storage.foldername(name))[1]::uuid)
        );

      DROP POLICY IF EXISTS "creatorflow_storage_insert" ON storage.objects;
      CREATE POLICY "creatorflow_storage_insert" ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id = 'creatorflow-files'
          AND public.has_workspace_role((storage.foldername(name))[1]::uuid, ARRAY['owner', 'admin', 'editor'])
        );

      DROP POLICY IF EXISTS "creatorflow_storage_delete" ON storage.objects;
      CREATE POLICY "creatorflow_storage_delete" ON storage.objects
        FOR DELETE TO authenticated
        USING (
          bucket_id = 'creatorflow-files'
          AND public.has_workspace_role((storage.foldername(name))[1]::uuid, ARRAY['owner', 'admin', 'editor'])
        );
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'Políticas de storage.objects ignoradas por permissão do role atual.';
    END;
  END IF;
END $$;
-- ==============================================================================
-- Migration 0004: CreatorFlow 2.0 — Governança SaaS, Aprovação de Criadoras,
-- Planos/Parceria Gratuita, Chat Privado em Tempo Real e Central de Feedback
-- ==============================================================================

-- 1. roles (papéis globais do sistema)
CREATE TABLE IF NOT EXISTS public.roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE CHECK (key IN ('super_admin', 'creator', 'team_member')),
  name text NOT NULL,
  description text DEFAULT '',
  permissions jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.roles (key, name, description, permissions) VALUES
  ('super_admin', 'Super Admin', 'Administração global da plataforma CreatorFlow', '["admin:*","approvals:*","plans:*","chat:admin","feedback:admin","analytics:read","settings:global"]'::jsonb),
  ('creator', 'Criadora', 'Titular do estúdio operacional de conteúdo', '["workspace:*","chat:own","feedback:own","ai:use"]'::jsonb),
  ('team_member', 'Membro de Equipe', 'Colaborador convidado por uma criadora', '["workspace:collaborate"]'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 2. Evolução de profiles para papel global e status de aprovação
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS system_role text NOT NULL DEFAULT 'creator'
    CHECK (system_role IN ('super_admin', 'creator', 'team_member')),
  ADD COLUMN IF NOT EXISTS account_status text NOT NULL DEFAULT 'pending'
    CHECK (account_status IN ('pending', 'under_review', 'awaiting_info', 'approved', 'rejected', 'suspended')),
  ADD COLUMN IF NOT EXISTS professional_name text DEFAULT '',
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES public.users(id) ON DELETE SET NULL;

-- Evolução de communication_profiles: assuntos que prefere evitar (Seção 10)
ALTER TABLE public.communication_profiles
  ADD COLUMN IF NOT EXISTS avoided_topics text[] NOT NULL DEFAULT ARRAY[]::text[];

-- 3. creator_applications (fluxo obrigatório de solicitação e aprovação)
CREATE TABLE IF NOT EXISTS public.creator_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  professional_name text DEFAULT '',
  email text NOT NULL,
  content_types text[] NOT NULL DEFAULT ARRAY[]::text[],
  platforms text[] NOT NULL DEFAULT ARRAY[]::text[],
  profile_links jsonb NOT NULL DEFAULT '[]'::jsonb,
  followers_estimate text DEFAULT '',
  main_challenges text DEFAULT '',
  platform_goals text DEFAULT '',
  terms_accepted boolean NOT NULL DEFAULT true,
  terms_accepted_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente', 'em_analise', 'aguardando_informacoes', 'aprovado', 'rejeitado')),
  admin_notes text DEFAULT '',
  info_request_message text DEFAULT '',
  creator_additional_info text DEFAULT '',
  rejection_reason text DEFAULT '',
  allow_resubmission boolean NOT NULL DEFAULT true,
  reviewed_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. plans (Plano Parceira Gratuito + futuros planos comerciais)
CREATE TABLE IF NOT EXISTS public.plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text DEFAULT '',
  price_brl numeric(10, 2) NOT NULL DEFAULT 0 CHECK (price_brl >= 0),
  billing_cycle text NOT NULL DEFAULT 'gratuito' CHECK (billing_cycle IN ('gratuito', 'mensal', 'anual')),
  is_partner_program boolean NOT NULL DEFAULT false,
  max_users integer NOT NULL DEFAULT 1 CHECK (max_users >= 1),
  storage_limit_mb integer NOT NULL DEFAULT 500 CHECK (storage_limit_mb >= 50),
  ai_monthly_limit integer NOT NULL DEFAULT 60 CHECK (ai_monthly_limit >= 0),
  enabled_modules text[] NOT NULL DEFAULT ARRAY[
    'dashboard','ideias','calendario','producao','demandas',
    'parcerias','publicacoes','financeiro','assistente','chat','feedback','piloto'
  ]::text[],
  partnership_duration_days integer,
  status text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'inativo', 'em_breve')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.plans (
  code, name, description, price_brl, billing_cycle, is_partner_program,
  max_users, storage_limit_mb, ai_monthly_limit, partnership_duration_days, status
) VALUES
  (
    'partner_free',
    'CREATORFLOW PARCEIRA — GRATUITO',
    'Programa gratuito de criadoras parceiras da fase inicial, com acesso aos módulos operacionais, chat direto com a administração e programa de feedback.',
    0,
    'gratuito',
    true,
    1,
    1024,
    80,
    180,
    'ativo'
  ),
  (
    'free',
    'Free',
    'Plano inicial gratuito com recursos essenciais de organização editorial.',
    0,
    'gratuito',
    false,
    1,
    250,
    20,
    NULL,
    'em_breve'
  ),
  (
    'creator',
    'Creator',
    'Para criadoras independentes com operação semanal completa, CRM e financeiro.',
    79,
    'mensal',
    false,
    1,
    2048,
    150,
    NULL,
    'em_breve'
  ),
  (
    'creator_pro',
    'Creator Pro',
    'Para criadoras em expansão com até 3 colaboradores, maior limite de IA e armazenamento.',
    149,
    'mensal',
    false,
    3,
    10240,
    400,
    NULL,
    'em_breve'
  ),
  (
    'agency',
    'Agency',
    'Para assessorias e agências gerenciando múltiplas criadoras e equipes.',
    399,
    'mensal',
    false,
    15,
    51200,
    1500,
    NULL,
    'em_breve'
  )
ON CONFLICT (code) DO NOTHING;

-- 5. subscriptions (vínculo de plano por workspace — sem cobrança automática para parceiras)
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.plans(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'ativa' CHECK (status IN ('ativa', 'pausada', 'encerrada', 'expirada')),
  auto_billing_enabled boolean NOT NULL DEFAULT false,
  started_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  assigned_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. conversations (1 conversa privada por criadora com a administração)
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_user_id uuid NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta', 'aguardando_resposta', 'resolvida')),
  last_message_at timestamptz NOT NULL DEFAULT now(),
  last_message_preview text DEFAULT '',
  unread_by_creator integer NOT NULL DEFAULT 0 CHECK (unread_by_creator >= 0),
  unread_by_admin integer NOT NULL DEFAULT 0 CHECK (unread_by_admin >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 7. conversation_participants
CREATE TABLE IF NOT EXISTS public.conversation_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('creator', 'super_admin')),
  last_read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (conversation_id, user_id)
);

-- 8. messages
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  recipient_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  sender_role text NOT NULL CHECK (sender_role IN ('creator', 'super_admin')),
  body text NOT NULL CHECK (char_length(trim(body)) >= 1),
  category text NOT NULL DEFAULT 'mensagem'
    CHECK (category IN ('mensagem', 'feedback', 'sugestao', 'problema')),
  delivery_status text NOT NULL DEFAULT 'enviada'
    CHECK (delivery_status IN ('enviada', 'entregue', 'lida')),
  delivered_at timestamptz DEFAULT now(),
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 9. message_attachments
CREATE TABLE IF NOT EXISTS public.message_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  file_id uuid REFERENCES public.files(id) ON DELETE SET NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes >= 0 AND size_bytes <= 52428800),
  storage_path text NOT NULL,
  uploaded_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 10. feedback (Central de Feedback integrada ao relacionamento)
CREATE TABLE IF NOT EXISTS public.feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) >= 2),
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'sugestao'
    CHECK (category IN (
      'sugestao', 'problema_tecnico', 'dificuldade_uso',
      'solicitacao_funcionalidade', 'experiencia_positiva', 'outra'
    )),
  suggested_priority text NOT NULL DEFAULT 'media'
    CHECK (suggested_priority IN ('baixa', 'media', 'alta', 'urgente')),
  status text NOT NULL DEFAULT 'recebido'
    CHECK (status IN ('recebido', 'em_analise', 'em_desenvolvimento', 'implementado', 'nao_planejado')),
  admin_response text DEFAULT '',
  responded_at timestamptz,
  responded_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  internal_task_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 11. feedback_updates (histórico cronológico de atualizações de cada feedback)
CREATE TABLE IF NOT EXISTS public.feedback_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feedback_id uuid NOT NULL REFERENCES public.feedback(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  author_role text NOT NULL CHECK (author_role IN ('creator', 'super_admin')),
  previous_status text DEFAULT '',
  new_status text DEFAULT '',
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 12. admin_dev_tasks (tarefas internas criadas a partir de feedbacks das criadoras)
CREATE TABLE IF NOT EXISTS public.admin_dev_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feedback_id uuid REFERENCES public.feedback(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) >= 2),
  description text DEFAULT '',
  priority text NOT NULL DEFAULT 'media' CHECK (priority IN ('baixa', 'media', 'alta', 'urgente')),
  status text NOT NULL DEFAULT 'backlog' CHECK (status IN ('backlog', 'em_andamento', 'concluida')),
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.feedback
  DROP CONSTRAINT IF EXISTS feedback_internal_task_id_fkey;
ALTER TABLE public.feedback
  ADD CONSTRAINT feedback_internal_task_id_fkey
  FOREIGN KEY (internal_task_id) REFERENCES public.admin_dev_tasks(id) ON DELETE SET NULL;

-- 13. platform_settings (configurações globais administradas pelo Super Admin)
CREATE TABLE IF NOT EXISTS public.platform_settings (
  id text PRIMARY KEY DEFAULT 'global' CHECK (id = 'global'),
  registration_open boolean NOT NULL DEFAULT true,
  require_manual_approval boolean NOT NULL DEFAULT true,
  default_partner_plan_code text NOT NULL DEFAULT 'partner_free',
  default_ai_monthly_limit integer NOT NULL DEFAULT 80 CHECK (default_ai_monthly_limit >= 0),
  welcome_chat_message text NOT NULL DEFAULT 'Olá! Seja muito bem-vinda ao programa CREATORFLOW PARCEIRA. Este é o seu canal direto com a administração — pode mandar dúvidas, ideias ou qualquer dificuldade por aqui!',
  support_email text DEFAULT 'contato@creatorflow.app',
  updated_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.platform_settings (id) VALUES ('global') ON CONFLICT (id) DO NOTHING;

-- Atualizar check de entity_type em files para suportar anexos de chat e feedback
ALTER TABLE public.files DROP CONSTRAINT IF EXISTS files_entity_type_check;
ALTER TABLE public.files
  ADD CONSTRAINT files_entity_type_check
  CHECK (entity_type IN ('idea', 'content_item', 'demand', 'partnership', 'proposal', 'chat', 'feedback', 'general'));

-- Atualizar check de type em notifications para suportar alertas de aprovação e chat
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('prazo', 'demanda', 'parceria', 'financeiro', 'ia', 'sistema', 'aprovacao', 'chat', 'feedback'));

-- ==============================================================================
-- Índices 2.0
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_profiles_role_status ON public.profiles(system_role, account_status);
CREATE INDEX IF NOT EXISTS idx_creator_applications_status ON public.creator_applications(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON public.subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_plan ON public.subscriptions(plan_id);
CREATE INDEX IF NOT EXISTS idx_conversations_last_msg ON public.conversations(last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_status ON public.conversations(status);
CREATE INDEX IF NOT EXISTS idx_messages_conv_created ON public.messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_message_attachments_msg ON public.message_attachments(message_id);
CREATE INDEX IF NOT EXISTS idx_feedback_ws_status ON public.feedback(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_feedback_status_created ON public.feedback(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_updates_fb ON public.feedback_updates(feedback_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_admin_dev_tasks_status ON public.admin_dev_tasks(status, created_at DESC);

-- Triggers updated_at
DO $$
DECLARE
  t text;
  v2_tables text[] := ARRAY[
    'creator_applications', 'plans', 'subscriptions',
    'conversations', 'feedback', 'admin_dev_tasks', 'platform_settings'
  ];
BEGIN
  FOREACH t IN ARRAY v2_tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I;', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      t, t
    );
  END LOOP;
END $$;

-- Atualizar handle_new_auth_user para respeitar system_role e account_status no cadastro
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
  v_prof_name text;
  v_role text;
  v_status text;
  v_ws_id uuid;
  v_slug text;
BEGIN
  v_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
    split_part(NEW.email, '@', 1)
  );
  v_prof_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'professional_name'), ''),
    v_name
  );
  v_role := CASE
    WHEN NEW.raw_user_meta_data->>'system_role' = 'super_admin' THEN 'super_admin'
    WHEN NEW.raw_user_meta_data->>'system_role' = 'team_member' THEN 'team_member'
    ELSE 'creator'
  END;
  v_status := CASE
    WHEN v_role = 'super_admin' THEN 'approved'
    WHEN NEW.raw_user_meta_data->>'auto_approve' = 'true' THEN 'approved'
    ELSE 'pending'
  END;

  v_slug := 'ws-' || replace(NEW.id::text, '-', '');

  INSERT INTO public.users (id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profiles (
    id, full_name, display_name, professional_name,
    system_role, account_status, approved_at
  )
  VALUES (
    NEW.id,
    v_name,
    split_part(v_name, ' ', 1),
    v_prof_name,
    v_role,
    v_status,
    CASE WHEN v_status = 'approved' THEN now() ELSE NULL END
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.workspaces (name, slug, type, owner_id)
  VALUES ('Estúdio de ' || split_part(v_prof_name, ' ', 1), v_slug, 'solo', NEW.id)
  RETURNING id INTO v_ws_id;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (v_ws_id, NEW.id, 'owner')
  ON CONFLICT (workspace_id, user_id) DO NOTHING;

  INSERT INTO public.creator_preferences (workspace_id, user_id)
  VALUES (v_ws_id, NEW.id)
  ON CONFLICT (workspace_id) DO NOTHING;

  INSERT INTO public.communication_profiles (workspace_id, user_id)
  VALUES (v_ws_id, NEW.id)
  ON CONFLICT (workspace_id) DO NOTHING;

  RETURN NEW;
END;
$$;
-- ==============================================================================
-- Migration 0005: RLS Rigorosa e Supabase Realtime para CreatorFlow 2.0
-- Garante:
-- 1) Somente Super Admin acessa central administrativa, aprovações e planos.
-- 2) Uma criadora NUNCA acessa conversa, mensagens, anexos ou feedbacks de outra.
-- 3) Apenas criadoras APROVADAS podem utilizar o chat privado.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.system_role = 'super_admin'
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_creator()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.account_status = 'approved'
      AND p.is_active = true
  );
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_approved_creator() TO authenticated;

-- Habilitar e FORÇAR RLS em todas as novas tabelas
DO $$
DECLARE
  t text;
  v2_rls_tables text[] := ARRAY[
    'roles', 'creator_applications', 'plans', 'subscriptions',
    'conversations', 'conversation_participants', 'messages',
    'message_attachments', 'feedback', 'feedback_updates',
    'admin_dev_tasks', 'platform_settings'
  ];
BEGIN
  FOREACH t IN ARRAY v2_rls_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', t);
  END LOOP;
END $$;

-- Atualizar política de profiles e users para permitir leitura administrativa controlada pelo Super Admin
DROP POLICY IF EXISTS users_self_select ON public.users;
CREATE POLICY users_self_select ON public.users
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.is_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.workspace_members m1
      JOIN public.workspace_members m2 ON m1.workspace_id = m2.workspace_id
      WHERE m1.user_id = auth.uid() AND m2.user_id = profiles.id
    )
  );

DROP POLICY IF EXISTS profiles_admin_update ON public.profiles;
CREATE POLICY profiles_admin_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_super_admin())
  WITH CHECK (id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS workspaces_member_select ON public.workspaces;
CREATE POLICY workspaces_member_select ON public.workspaces
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(id) OR public.is_super_admin());

DROP POLICY IF EXISTS workspace_members_select ON public.workspace_members;
CREATE POLICY workspace_members_select ON public.workspace_members
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id) OR public.is_super_admin());

DROP POLICY IF EXISTS notifications_insert ON public.notifications;
CREATE POLICY notifications_insert ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id) OR public.is_super_admin());

DROP POLICY IF EXISTS audit_logs_select ON public.audit_logs;
CREATE POLICY audit_logs_select ON public.audit_logs
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR (workspace_id IS NOT NULL AND public.is_workspace_member(workspace_id))
    OR user_id = auth.uid()
  );

DROP POLICY IF EXISTS audit_logs_insert ON public.audit_logs;
CREATE POLICY audit_logs_insert ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND (
      workspace_id IS NULL
      OR public.is_workspace_member(workspace_id)
      OR public.is_super_admin()
    )
  );

-- 1. roles (somente leitura para autenticados)
DROP POLICY IF EXISTS roles_read ON public.roles;
CREATE POLICY roles_read ON public.roles
  FOR SELECT TO authenticated
  USING (true);

-- 2. creator_applications
DROP POLICY IF EXISTS creator_applications_select ON public.creator_applications;
CREATE POLICY creator_applications_select ON public.creator_applications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS creator_applications_insert ON public.creator_applications;
CREATE POLICY creator_applications_insert ON public.creator_applications
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS creator_applications_update ON public.creator_applications;
CREATE POLICY creator_applications_update ON public.creator_applications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_super_admin());

-- 3. plans (leitura autenticada; escrita exclusiva do Super Admin)
DROP POLICY IF EXISTS plans_select ON public.plans;
CREATE POLICY plans_select ON public.plans
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS plans_admin_write ON public.plans;
CREATE POLICY plans_admin_write ON public.plans
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- 4. subscriptions (criadora lê a própria; Super Admin gerencia todas)
DROP POLICY IF EXISTS subscriptions_select ON public.subscriptions;
CREATE POLICY subscriptions_select ON public.subscriptions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_workspace_member(workspace_id) OR public.is_super_admin());

DROP POLICY IF EXISTS subscriptions_admin_write ON public.subscriptions;
CREATE POLICY subscriptions_admin_write ON public.subscriptions
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- 5. conversations (isolamento rigoroso + aprovação obrigatória para criadoras)
DROP POLICY IF EXISTS conversations_select ON public.conversations;
CREATE POLICY conversations_select ON public.conversations
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR (creator_user_id = auth.uid() AND public.is_approved_creator())
  );

DROP POLICY IF EXISTS conversations_insert ON public.conversations;
CREATE POLICY conversations_insert ON public.conversations
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (creator_user_id = auth.uid() AND public.is_approved_creator())
  );

DROP POLICY IF EXISTS conversations_update ON public.conversations;
CREATE POLICY conversations_update ON public.conversations
  FOR UPDATE TO authenticated
  USING (
    public.is_super_admin()
    OR (creator_user_id = auth.uid() AND public.is_approved_creator())
  )
  WITH CHECK (
    public.is_super_admin()
    OR (creator_user_id = auth.uid() AND public.is_approved_creator())
  );

-- 6. conversation_participants
DROP POLICY IF EXISTS conv_participants_select ON public.conversation_participants;
CREATE POLICY conv_participants_select ON public.conversation_participants
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_participants.conversation_id
        AND c.creator_user_id = auth.uid()
        AND public.is_approved_creator()
    )
  );

DROP POLICY IF EXISTS conv_participants_write ON public.conversation_participants;
CREATE POLICY conv_participants_write ON public.conversation_participants
  FOR ALL TO authenticated
  USING (public.is_super_admin() OR user_id = auth.uid())
  WITH CHECK (public.is_super_admin() OR (user_id = auth.uid() AND public.is_approved_creator()));

-- 7. messages (uma criadora NUNCA lê nem envia na conversa de outra; requer conta aprovada)
DROP POLICY IF EXISTS messages_select ON public.messages;
CREATE POLICY messages_select ON public.messages
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND c.creator_user_id = auth.uid()
        AND public.is_approved_creator()
    )
  );

DROP POLICY IF EXISTS messages_insert ON public.messages;
CREATE POLICY messages_insert ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND (
      (public.is_super_admin() AND sender_role = 'super_admin')
      OR (
        sender_role = 'creator'
        AND public.is_approved_creator()
        AND EXISTS (
          SELECT 1 FROM public.conversations c
          WHERE c.id = messages.conversation_id
            AND c.creator_user_id = auth.uid()
        )
      )
    )
  );

DROP POLICY IF EXISTS messages_update ON public.messages;
CREATE POLICY messages_update ON public.messages
  FOR UPDATE TO authenticated
  USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND c.creator_user_id = auth.uid()
        AND public.is_approved_creator()
    )
  )
  WITH CHECK (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND c.creator_user_id = auth.uid()
        AND public.is_approved_creator()
    )
  );

-- 8. message_attachments
DROP POLICY IF EXISTS message_attachments_select ON public.message_attachments;
CREATE POLICY message_attachments_select ON public.message_attachments
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = message_attachments.conversation_id
        AND c.creator_user_id = auth.uid()
        AND public.is_approved_creator()
    )
  );

DROP POLICY IF EXISTS message_attachments_insert ON public.message_attachments;
CREATE POLICY message_attachments_insert ON public.message_attachments
  FOR INSERT TO authenticated
  WITH CHECK (
    uploaded_by = auth.uid()
    AND (
      public.is_super_admin()
      OR EXISTS (
        SELECT 1 FROM public.conversations c
        WHERE c.id = message_attachments.conversation_id
          AND c.creator_user_id = auth.uid()
          AND public.is_approved_creator()
      )
    )
  );

-- Permitir Super Admin ler anexos vinculados a conversas do chat na tabela files
DROP POLICY IF EXISTS files_select ON public.files;
CREATE POLICY files_select ON public.files
  FOR SELECT TO authenticated
  USING (
    public.is_workspace_member(workspace_id)
    OR (public.is_super_admin() AND entity_type IN ('chat', 'feedback'))
  );

-- 9. feedback
DROP POLICY IF EXISTS feedback_select ON public.feedback;
CREATE POLICY feedback_select ON public.feedback
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR (public.is_workspace_member(workspace_id) AND public.is_approved_creator())
  );

DROP POLICY IF EXISTS feedback_insert ON public.feedback;
CREATE POLICY feedback_insert ON public.feedback
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_workspace_member(workspace_id)
    AND public.is_approved_creator()
  );

DROP POLICY IF EXISTS feedback_update ON public.feedback;
CREATE POLICY feedback_update ON public.feedback
  FOR UPDATE TO authenticated
  USING (public.is_super_admin() OR user_id = auth.uid())
  WITH CHECK (public.is_super_admin() OR user_id = auth.uid());

-- 10. feedback_updates
DROP POLICY IF EXISTS feedback_updates_select ON public.feedback_updates;
CREATE POLICY feedback_updates_select ON public.feedback_updates
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.feedback f
      WHERE f.id = feedback_updates.feedback_id
        AND public.is_workspace_member(f.workspace_id)
    )
  );

DROP POLICY IF EXISTS feedback_updates_insert ON public.feedback_updates;
CREATE POLICY feedback_updates_insert ON public.feedback_updates
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND (
      public.is_super_admin()
      OR EXISTS (
        SELECT 1 FROM public.feedback f
        WHERE f.id = feedback_updates.feedback_id
          AND f.user_id = auth.uid()
      )
    )
  );

-- 11. admin_dev_tasks (exclusivo do Super Admin)
DROP POLICY IF EXISTS admin_dev_tasks_admin_only ON public.admin_dev_tasks;
CREATE POLICY admin_dev_tasks_admin_only ON public.admin_dev_tasks
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- 12. platform_settings (leitura autenticada; alteração exclusiva do Super Admin)
DROP POLICY IF EXISTS platform_settings_select ON public.platform_settings;
CREATE POLICY platform_settings_select ON public.platform_settings
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS platform_settings_admin_write ON public.platform_settings;
CREATE POLICY platform_settings_admin_write ON public.platform_settings
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- Habilitar Supabase Realtime para chat e notificações quando em ambiente Supabase
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
    EXCEPTION WHEN duplicate_object OR insufficient_privilege THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
    EXCEPTION WHEN duplicate_object OR insufficient_privilege THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    EXCEPTION WHEN duplicate_object OR insufficient_privilege THEN NULL;
    END;
  END IF;
END $$;
-- ==============================================================================
-- Migration 0006: CreatorFlow 3.0 — Multicategoria (11 categorias),
-- Programa Founders, Módulo Private Business (18+ segregado), Separação Financeira,
-- Cupons e Idempotência de Webhooks de Pagamento
-- ==============================================================================

-- 1. Evolução de profiles e creator_applications para multicategoria e elegibilidade 18+
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS creator_categories text[] NOT NULL DEFAULT ARRAY['influenciador']::text[],
  ADD COLUMN IF NOT EXISTS adult_age_affirmed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS adult_age_affirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS private_business_authorized boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS private_business_authorized_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS private_business_authorized_at timestamptz,
  ADD COLUMN IF NOT EXISTS acceptable_use_accepted_at timestamptz;

ALTER TABLE public.creator_applications
  ADD COLUMN IF NOT EXISTS creator_categories text[] NOT NULL DEFAULT ARRAY['influenciador']::text[],
  ADD COLUMN IF NOT EXISTS requests_private_business boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS adult_age_affirmed boolean NOT NULL DEFAULT false;

-- 2. Evolução de subscriptions para Programa CREATORFLOW FOUNDERS — GRATUITO
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS founder_recognition_opt_in boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS partnership_terms text DEFAULT 'Acesso gratuito do Programa Founders sem cobrança automática.';

-- Atualizar nome oficial do plano partner_free para CREATORFLOW FOUNDERS — GRATUITO
UPDATE public.plans
SET
  name = 'CREATORFLOW FOUNDERS — GRATUITO',
  description = 'Programa gratuito de criadoras parceiras fundadoras, com acesso aos módulos operacionais, chat direto com a administração, cocriação e condições especiais futuras.'
WHERE code = 'partner_free';

-- 3. Separação entre finanças da operação criadora e finanças pessoais (Seção 15)
ALTER TABLE public.financial_transactions
  ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'operacao'
    CHECK (scope IN ('operacao', 'pessoal'));

-- 4. Módulo Private Business (18+): gestão estritamente profissional, segregada por RLS
-- NÃO armazena material pornográfico ou explícito; somente gestão de limites, pacotes, agenda e ocorrências.
CREATE TABLE IF NOT EXISTS public.private_business_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  professional_boundaries text DEFAULT '',
  service_limits text DEFAULT '',
  working_hours_notes text DEFAULT '',
  privacy_shield_enabled boolean NOT NULL DEFAULT true,
  accepted_policy_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.private_business_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) >= 2),
  description text DEFAULT '',
  price_brl numeric(12, 2) NOT NULL DEFAULT 0 CHECK (price_brl >= 0),
  delivery_days integer NOT NULL DEFAULT 3 CHECK (delivery_days BETWEEN 0 AND 365),
  terms text DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.private_business_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  available_date date NOT NULL,
  start_time text NOT NULL DEFAULT '10:00',
  end_time text NOT NULL DEFAULT '18:00',
  slot_type text NOT NULL DEFAULT 'producao_privada',
  status text NOT NULL DEFAULT 'disponivel' CHECK (status IN ('disponivel', 'reservado', 'bloqueado')),
  notes text DEFAULT '',
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.private_business_access_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  action text NOT NULL,
  resource text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.abuse_incident_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  reporter_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  category text NOT NULL DEFAULT 'solicitacao_inadequada'
    CHECK (category IN ('solicitacao_inadequada', 'assedio', 'exposicao_indevida', 'violacao_limites', 'suspeita_menor', 'outro')),
  severity text NOT NULL DEFAULT 'alta' CHECK (severity IN ('media', 'alta', 'critica')),
  description text NOT NULL CHECK (char_length(trim(description)) >= 10),
  status text NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto', 'em_investigacao', 'resolvido', 'encerrado')),
  admin_resolution_notes text DEFAULT '',
  resolved_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Cupons e Idempotência de Webhooks Comerciais (Seção 18)
CREATE TABLE IF NOT EXISTS public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  description text DEFAULT '',
  discount_percent integer CHECK (discount_percent IS NULL OR (discount_percent BETWEEN 1 AND 100)),
  discount_amount_brl numeric(10, 2) CHECK (discount_amount_brl IS NULL OR discount_amount_brl >= 0),
  max_redemptions integer,
  redemptions_count integer NOT NULL DEFAULT 0 CHECK (redemptions_count >= 0),
  valid_until timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.billing_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  event_id text NOT NULL UNIQUE,
  event_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'processed' CHECK (status IN ('processed', 'ignored', 'failed')),
  processed_at timestamptz NOT NULL DEFAULT now()
);

-- Índices v3
CREATE INDEX IF NOT EXISTS idx_pb_packages_ws ON public.private_business_packages(workspace_id);
CREATE INDEX IF NOT EXISTS idx_pb_avail_ws_date ON public.private_business_availability(workspace_id, available_date);
CREATE INDEX IF NOT EXISTS idx_pb_access_ws ON public.private_business_access_logs(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_abuse_reports_status ON public.abuse_incident_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_financial_ws_scope ON public.financial_transactions(workspace_id, scope);

-- Triggers updated_at
DO $$
DECLARE
  t text;
  v3_tables text[] := ARRAY[
    'private_business_profiles', 'private_business_packages',
    'private_business_availability', 'abuse_incident_reports'
  ];
BEGIN
  FOREACH t IN ARRAY v3_tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I;', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      t, t
    );
  END LOOP;
END $$;

-- ==============================================================================
-- RLS v3 — Segregação rigorosa para Private Business (18+) e Billing
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.is_private_business_authorized()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.account_status = 'approved'
      AND p.is_active = true
      AND p.adult_age_affirmed = true
      AND p.private_business_authorized = true
  );
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_private_business_authorized() TO authenticated;

DO $$
DECLARE
  t text;
  v3_rls text[] := ARRAY[
    'private_business_profiles', 'private_business_packages',
    'private_business_availability', 'private_business_access_logs',
    'abuse_incident_reports', 'coupons', 'billing_webhook_events'
  ];
BEGIN
  FOREACH t IN ARRAY v3_rls LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', t);
  END LOOP;
END $$;

-- Tabelas Private Business: acesso EXCLUSIVO à titular autorizada (18+ aprovada).
-- Nem mesmo Super Admin tem acesso irrestrito aos dados comerciais privados sem finalidade.
DO $$
DECLARE
  t text;
  pb_tables text[] := ARRAY[
    'private_business_profiles', 'private_business_packages',
    'private_business_availability', 'private_business_access_logs'
  ];
BEGIN
  FOREACH t IN ARRAY pb_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_owner_only ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_owner_only ON public.%I FOR ALL TO authenticated USING (public.is_workspace_member(workspace_id) AND public.is_private_business_authorized()) WITH CHECK (public.is_workspace_member(workspace_id) AND public.is_private_business_authorized());',
      t, t
    );
  END LOOP;
END $$;

-- Denúncias de abuso e incidentes: criadora cria e vê as próprias; Super Admin investiga e resolve
DROP POLICY IF EXISTS abuse_reports_select ON public.abuse_incident_reports;
CREATE POLICY abuse_reports_select ON public.abuse_incident_reports
  FOR SELECT TO authenticated
  USING (reporter_user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS abuse_reports_insert ON public.abuse_incident_reports;
CREATE POLICY abuse_reports_insert ON public.abuse_incident_reports
  FOR INSERT TO authenticated
  WITH CHECK (reporter_user_id = auth.uid() AND public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS abuse_reports_admin_update ON public.abuse_incident_reports;
CREATE POLICY abuse_reports_admin_update ON public.abuse_incident_reports
  FOR UPDATE TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- Cupons: leitura autenticada para validação de checkout; gestão exclusiva do Super Admin
DROP POLICY IF EXISTS coupons_read ON public.coupons;
CREATE POLICY coupons_read ON public.coupons
  FOR SELECT TO authenticated
  USING (is_active = true OR public.is_super_admin());

DROP POLICY IF EXISTS coupons_admin_write ON public.coupons;
CREATE POLICY coupons_admin_write ON public.coupons
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- billing_webhook_events: exclusivo do Super Admin (webhooks usam escrita privilegiada/service_role)
DROP POLICY IF EXISTS billing_webhook_admin_select ON public.billing_webhook_events;
CREATE POLICY billing_webhook_admin_select ON public.billing_webhook_events
  FOR SELECT TO authenticated
  USING (public.is_super_admin());
-- ==============================================================================
-- Migration 0007: Backfill idempotente de contas pré-existentes em auth.users
-- Garante que contas criadas no Supabase Auth antes da execução das migrations
-- recebam public.users, public.profiles, workspace solo, preferências e perfil
-- de comunicação, e solicita reload imediato do schema cache do PostgREST.
-- ==============================================================================

DO $$
DECLARE
  u record;
  v_name text;
  v_prof_name text;
  v_role text;
  v_status text;
  v_ws_id uuid;
  v_slug text;
BEGIN
  FOR u IN
    SELECT id, email, raw_user_meta_data
    FROM auth.users
    WHERE email IS NOT NULL
  LOOP
    v_name := COALESCE(
      NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''),
      split_part(u.email, '@', 1)
    );
    v_prof_name := COALESCE(
      NULLIF(trim(u.raw_user_meta_data->>'professional_name'), ''),
      v_name
    );
    v_role := CASE
      WHEN u.raw_user_meta_data->>'system_role' = 'super_admin' THEN 'super_admin'
      WHEN u.raw_user_meta_data->>'system_role' = 'team_member' THEN 'team_member'
      ELSE 'creator'
    END;
    v_status := CASE
      WHEN v_role = 'super_admin' THEN 'approved'
      WHEN u.raw_user_meta_data->>'auto_approve' = 'true' THEN 'approved'
      ELSE 'pending'
    END;
    v_slug := 'ws-' || replace(u.id::text, '-', '');

    INSERT INTO public.users (id, email)
    VALUES (u.id, u.email)
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.profiles (
      id, full_name, display_name, professional_name,
      system_role, account_status, approved_at
    )
    VALUES (
      u.id,
      v_name,
      split_part(v_name, ' ', 1),
      v_prof_name,
      v_role,
      v_status,
      CASE WHEN v_status = 'approved' THEN now() ELSE NULL END
    )
    ON CONFLICT (id) DO NOTHING;

    SELECT id INTO v_ws_id
    FROM public.workspaces
    WHERE owner_id = u.id
    ORDER BY created_at ASC
    LIMIT 1;

    IF v_ws_id IS NULL THEN
      INSERT INTO public.workspaces (name, slug, type, owner_id)
      VALUES ('Estúdio de ' || split_part(v_prof_name, ' ', 1), v_slug, 'solo', u.id)
      ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
      RETURNING id INTO v_ws_id;
    END IF;

    INSERT INTO public.workspace_members (workspace_id, user_id, role)
    VALUES (v_ws_id, u.id, 'owner')
    ON CONFLICT (workspace_id, user_id) DO NOTHING;

    INSERT INTO public.creator_preferences (workspace_id, user_id)
    VALUES (v_ws_id, u.id)
    ON CONFLICT (workspace_id) DO NOTHING;

    INSERT INTO public.communication_profiles (workspace_id, user_id)
    VALUES (v_ws_id, u.id)
    ON CONFLICT (workspace_id) DO NOTHING;
  END LOOP;
END $$;

GRANT USAGE ON SCHEMA public TO authenticated, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Força o PostgREST do Supabase a recarregar imediatamente o cache de tabelas
NOTIFY pgrst, 'reload schema';
