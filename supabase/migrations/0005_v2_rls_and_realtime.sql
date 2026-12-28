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
