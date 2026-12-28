// Detecção segura de modo de execução: Supabase (produção) ou PostgreSQL local (dev/testes)

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function getDatabaseUrl(): string {
  return (
    process.env.DATABASE_URL ||
    "postgresql://creatorflow_app:creatorflow_dev_pass@127.0.0.1:5432/creatorflow"
  );
}

export function getAdminDatabaseUrl(): string {
  return (
    process.env.DATABASE_ADMIN_URL ||
    "postgresql://creatorflow_admin:creatorflow_admin_pass@127.0.0.1:5432/creatorflow"
  );
}

export function getSessionSecret(): string {
  const secret = process.env.AUTH_SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SESSION_SECRET deve estar configurada em produção.");
  }
  return "creatorflow-dev-fallback-secret-do-not-use-in-prod-32c";
}
