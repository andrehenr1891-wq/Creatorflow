import { Pool, type PoolClient } from "pg";
import {
  getAdminDatabaseUrl,
  getDatabaseUrl,
  isLocalDatabaseUrl,
} from "./env";

declare global {
  var __cfAppPool: Pool | undefined;
  var __cfAdminPool: Pool | undefined;
}

function buildPoolConfig(connectionString: string, max: number) {
  const local = isLocalDatabaseUrl(connectionString);
  return {
    connectionString,
    max,
    idleTimeoutMillis: 30_000,
    ...(local ? {} : { ssl: { rejectUnauthorized: false } }),
  };
}

function getAppPool(): Pool {
  if (!globalThis.__cfAppPool) {
    globalThis.__cfAppPool = new Pool(buildPoolConfig(getDatabaseUrl(), 10));
  }
  return globalThis.__cfAppPool;
}

function getAdminPool(): Pool {
  if (!globalThis.__cfAdminPool) {
    globalThis.__cfAdminPool = new Pool(
      buildPoolConfig(getAdminDatabaseUrl(), 5)
    );
  }
  return globalThis.__cfAdminPool;
}

/**
 * Executa operações no PostgreSQL aplicando Row Level Security (RLS)
 * com a role `authenticated` e `request.jwt.claim.sub = userId`.
 */
export async function withRlsUser<T>(
  userId: string,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getAppPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL ROLE authenticated");
    await client.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [
      userId,
    ]);
    await client.query(
      "SELECT set_config('request.jwt.claim.role', 'authenticated', true)"
    );
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Usado exclusivamente em fluxos privilegiados (cadastro em auth.users,
 * verificação de credenciais de login, webhooks idempotentes e exclusão LGPD).
 */
export async function withAdminDb<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getAdminPool().connect();
  try {
    return await fn(client);
  } finally {
    client.release();
  }
}
