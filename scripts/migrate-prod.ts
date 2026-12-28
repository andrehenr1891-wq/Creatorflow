import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

function sanitizeConnectionString(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.delete("sslmode");
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

async function runProdMigrations() {
  const rawUrl =
    process.env.POSTGRES_URL_NON_POOLING ||
    (process.env.VERCEL
      ? process.env.POSTGRES_URL || process.env.DATABASE_ADMIN_URL
      : "");

  if (!rawUrl) {
    console.log(
      "[migrate-prod] Sem POSTGRES_URL_NON_POOLING neste ambiente; pulando migrations automáticas."
    );
    return;
  }

  const isLocal =
    rawUrl.includes("127.0.0.1") || rawUrl.includes("localhost");

  const client = new Client({
    connectionString: sanitizeConnectionString(rawUrl),
    ssl: isLocal ? false : { rejectUnauthorized: false },
    connectionTimeoutMillis: 15_000,
  });

  await client.connect();
  console.log("[migrate-prod] Conectado ao PostgreSQL de produção.");

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public._migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    const migrationsDir = path.join(process.cwd(), "supabase", "migrations");
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    let appliedCount = 0;

    for (const file of files) {
      const { rows } = await client.query(
        "SELECT 1 FROM public._migrations WHERE name = $1",
        [file]
      );
      if (rows.length > 0) {
        console.log(`[migrate-prod] • ${file} já aplicada.`);
        continue;
      }

      const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO public._migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING",
          [file]
        );
        await client.query("COMMIT");
        appliedCount += 1;
        console.log(`[migrate-prod] ✔ ${file} aplicada com sucesso.`);
      } catch (err) {
        await client.query("ROLLBACK");
        console.error(`[migrate-prod] ✖ Erro em ${file}:`, err);
        throw err;
      }
    }

    // Garante que o SUPER_ADMIN_EMAIL configurado esteja promovido e aprovado
    const superAdminEmail = (process.env.SUPER_ADMIN_EMAIL || "")
      .trim()
      .toLowerCase();
    if (superAdminEmail) {
      const res = await client.query(
        `UPDATE public.profiles p
         SET system_role = 'super_admin',
             account_status = 'approved',
             is_active = true,
             approved_at = COALESCE(p.approved_at, now())
         FROM public.users u
         WHERE p.id = u.id
           AND lower(u.email) = $1
         RETURNING p.id`,
        [superAdminEmail]
      );
      if ((res.rowCount ?? 0) > 0) {
        console.log(
          `[migrate-prod] ✔ Super Admin confirmado (${res.rowCount} conta).`
        );
      }
    }

    await client.query("NOTIFY pgrst, 'reload schema';");
    console.log(
      `[migrate-prod] Concluído (${appliedCount} novas migrations aplicadas; schema PostgREST recarregado).`
    );
  } finally {
    await client.end();
  }
}

runProdMigrations().catch((err) => {
  console.error("[migrate-prod] Falha ao aplicar migrations de produção:", err);
  process.exit(1);
});
