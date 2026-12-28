import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

async function runMigrations() {
  const adminUrl =
    process.env.DATABASE_ADMIN_URL ||
    "postgresql://creatorflow_admin:creatorflow_admin_pass@127.0.0.1:5432/creatorflow";

  const client = new Client({ connectionString: adminUrl });
  await client.connect();

  try {
    console.log("Conectado ao PostgreSQL local. Aplicando shim de auth e migrations...");

    const rootDir = process.cwd();
    const shimPath = path.join(rootDir, "supabase", "local_auth_shim.sql");
    if (fs.existsSync(shimPath)) {
      const shimSql = fs.readFileSync(shimPath, "utf8");
      await client.query(shimSql);
      console.log("✔ local_auth_shim.sql aplicado.");
    }

    await client.query(`
      CREATE TABLE IF NOT EXISTS public._migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    const migrationsDir = path.join(rootDir, "supabase", "migrations");
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    for (const file of files) {
      const { rows } = await client.query(
        "SELECT 1 FROM public._migrations WHERE name = $1",
        [file]
      );
      if (rows.length > 0) {
        console.log(`• ${file} já aplicada.`);
        continue;
      }

      const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO public._migrations (name) VALUES ($1)", [file]);
        await client.query("COMMIT");
        console.log(`✔ ${file} aplicada com sucesso.`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }

    console.log("Todas as migrations do CreatorFlow foram aplicadas.");
  } finally {
    await client.end();
  }
}

runMigrations().catch((err) => {
  console.error("Erro ao aplicar migrations:", err);
  process.exit(1);
});
