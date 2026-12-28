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
