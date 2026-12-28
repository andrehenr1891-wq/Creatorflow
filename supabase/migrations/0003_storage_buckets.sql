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
