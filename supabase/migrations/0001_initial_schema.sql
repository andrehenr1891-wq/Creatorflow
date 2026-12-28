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
