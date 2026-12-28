import { withAdminDb } from "../src/lib/db/postgres";
import { hashPassword } from "../src/lib/auth/session";

async function seedSuperAdmin() {
  const email = (
    process.env.SUPER_ADMIN_EMAIL || "admin@creatorflow.app"
  ).trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD || "AdminCreatorFlow!2026";
  const fullName = process.env.SUPER_ADMIN_NAME || "Administração CreatorFlow";

  await withAdminDb(async (client) => {
    const existing = await client.query<{ id: string }>(
      "SELECT id FROM auth.users WHERE email = $1",
      [email]
    );

    if (existing.rows.length > 0) {
      const userId = existing.rows[0].id;
      await client.query(
        `UPDATE public.profiles
         SET system_role = 'super_admin', account_status = 'approved', is_active = true, approved_at = COALESCE(approved_at, now())
         WHERE id = $1`,
        [userId]
      );
      console.log(`✔ Conta existente promovida a Super Admin: ${email}`);
      return;
    }

    const hash = hashPassword(password);
    await client.query(
      `INSERT INTO auth.users (email, encrypted_password, raw_user_meta_data)
       VALUES ($1, $2, $3::jsonb)`,
      [
        email,
        hash,
        JSON.stringify({
          full_name: fullName,
          professional_name: fullName,
          system_role: "super_admin",
          auto_approve: "true",
        }),
      ]
    );
    console.log(`✔ Super Admin criado: ${email}`);
  });
}

seedSuperAdmin()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Erro ao provisionar Super Admin:", err);
    process.exit(1);
  });
