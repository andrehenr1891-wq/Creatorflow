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
