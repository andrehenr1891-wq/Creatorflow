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
