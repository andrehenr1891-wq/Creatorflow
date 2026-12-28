// Detecção segura de modo de execução: Supabase (produção) ou PostgreSQL (Neon/Local)

export function getSupabaseUrl(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
}

export function getSupabaseAnonKey(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
  );
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseAnonKey());
}

export function getDatabaseUrl(): string {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL;

  if (url) return url;

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Banco de dados não configurado em produção. Conecte o Supabase (NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY) ou configure DATABASE_URL/POSTGRES_URL na Vercel."
    );
  }

  return "postgresql://creatorflow_app:creatorflow_dev_pass@127.0.0.1:5432/creatorflow";
}

export function getAdminDatabaseUrl(): string {
  const url =
    process.env.DATABASE_ADMIN_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL;

  if (url) return url;

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Banco de dados não configurado em produção. Conecte o Supabase ou configure POSTGRES_URL na Vercel."
    );
  }

  return "postgresql://creatorflow_admin:creatorflow_admin_pass@127.0.0.1:5432/creatorflow";
}

export function isLocalDatabaseUrl(url: string): boolean {
  return url.includes("127.0.0.1") || url.includes("localhost");
}

export function getSessionSecret(): string {
  const secret = process.env.AUTH_SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SESSION_SECRET deve estar configurada em produção.");
  }
  return "creatorflow-dev-fallback-secret-do-not-use-in-prod-32c";
}
