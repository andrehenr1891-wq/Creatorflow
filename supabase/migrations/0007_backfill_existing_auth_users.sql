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
