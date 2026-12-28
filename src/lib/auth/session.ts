import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { getSessionSecret, isSupabaseConfigured } from "@/lib/db/env";
import { withAdminDb } from "@/lib/db/postgres";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { dbSelect, dbSelectOne } from "@/lib/db/adapter";

export const LOCAL_SESSION_COOKIE = "cf_session";

export type SystemRole = "super_admin" | "creator" | "team_member";
export type AccountStatus =
  | "pending"
  | "under_review"
  | "awaiting_info"
  | "approved"
  | "rejected"
  | "suspended";

export interface ActivePlanInfo {
  planId: string;
  code: string;
  name: string;
  priceBrl: number;
  isPartnerProgram: boolean;
  maxUsers: number;
  storageLimitMb: number;
  aiMonthlyLimit: number;
  enabledModules: string[];
  subscriptionStatus: string;
}

export interface AuthContext {
  userId: string;
  email: string;
  workspaceId: string;
  workspaceName: string;
  workspaceRole: "owner" | "admin" | "editor" | "viewer";
  systemRole: SystemRole;
  accountStatus: AccountStatus;
  isSuperAdmin: boolean;
  isApproved: boolean;
  isActive: boolean;
  plan: ActivePlanInfo | null;
  profile: {
    id: string;
    full_name: string;
    display_name: string;
    professional_name: string;
    avatar_url: string | null;
    bio: string;
    niche: string;
    timezone: string;
    onboarding_completed: boolean;
    ai_data_consent: boolean;
    ai_consent_at: string | null;
    data_retention_days: number;
    system_role: SystemRole;
    account_status: AccountStatus;
    is_active: boolean;
    approved_at: string | null;
  };
}

// ==============================================================================
// Criptografia de senhas (scrypt) e cookies assinados (HMAC-SHA256) para modo local
// ==============================================================================

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

interface SessionPayload {
  sub: string;
  email: string;
  exp: number;
}

export function signSessionToken(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.sub || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function setLocalSessionCookie(userId: string, email: string): Promise<void> {
  const cookieStore = await cookies();
  const token = signSessionToken({
    sub: userId,
    email,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
  });
  cookieStore.set(LOCAL_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

// ==============================================================================
// Operações de autenticação unificadas (Supabase Auth ou Postgres Local)
// ==============================================================================

export async function signUpAccount(input: {
  email: string;
  password: string;
  fullName: string;
  professionalName?: string;
}): Promise<{ userId: string; email: string; isSuperAdmin: boolean }> {
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  const professionalName = (input.professionalName || fullName).trim();

  const superAdminEmail = (process.env.SUPER_ADMIN_EMAIL || "")
    .trim()
    .toLowerCase();
  const isSuperAdmin = Boolean(superAdminEmail && email === superAdminEmail);

  const meta = {
    full_name: fullName,
    professional_name: professionalName,
    system_role: isSuperAdmin ? "super_admin" : "creator",
    auto_approve: isSuperAdmin ? "true" : "false",
  };

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (url && serviceKey) {
      const admin = createSupabaseAdminClient(url, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email,
        password: input.password,
        email_confirm: true,
        user_metadata: meta,
      });

      if (createErr || !created.user) {
        const msg = createErr?.message?.toLowerCase().includes("already")
          ? "Já existe uma conta cadastrada com este e-mail."
          : createErr?.message || "Não foi possível criar a conta.";
        throw new Error(msg);
      }

      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email,
        password: input.password,
      });
      if (signInErr) {
        throw new Error(signInErr.message);
      }

      return {
        userId: created.user.id,
        email: created.user.email ?? email,
        isSuperAdmin,
      };
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: { data: meta },
    });
    if (error || !data.user) {
      throw new Error(error?.message || "Não foi possível criar a conta.");
    }
    return { userId: data.user.id, email: data.user.email ?? email, isSuperAdmin };
  }

  const passwordHash = hashPassword(input.password);
  const created = await withAdminDb(async (client) => {
    const existing = await client.query("SELECT id FROM auth.users WHERE email = $1", [
      email,
    ]);
    if (existing.rows.length > 0) {
      throw new Error("Já existe uma conta cadastrada com este e-mail.");
    }
    const res = await client.query<{ id: string; email: string }>(
      `INSERT INTO auth.users (email, encrypted_password, raw_user_meta_data)
       VALUES ($1, $2, $3::jsonb)
       RETURNING id, email`,
      [email, passwordHash, JSON.stringify(meta)]
    );
    return res.rows[0];
  });

  await setLocalSessionCookie(created.id, created.email);
  return { userId: created.id, email: created.email, isSuperAdmin };
}

export async function signInAccount(input: {
  email: string;
  password: string;
}): Promise<{ userId: string; email: string }> {
  const email = input.email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: input.password,
    });
    if (error || !data.user) {
      throw new Error("E-mail ou senha inválidos.");
    }
    return { userId: data.user.id, email: data.user.email ?? email };
  }

  const found = await withAdminDb(async (client) => {
    const res = await client.query<{
      id: string;
      email: string;
      encrypted_password: string;
    }>("SELECT id, email, encrypted_password FROM auth.users WHERE email = $1", [
      email,
    ]);
    return res.rows[0] ?? null;
  });

  if (!found || !verifyPassword(input.password, found.encrypted_password)) {
    throw new Error("E-mail ou senha inválidos.");
  }

  await setLocalSessionCookie(found.id, found.email);
  return { userId: found.id, email: found.email };
}

export async function signOutAccount(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
    return;
  }
  const cookieStore = await cookies();
  cookieStore.delete(LOCAL_SESSION_COOKIE);
}

export async function getAuthContext(): Promise<AuthContext | null> {
  let userId: string | null = null;
  let email = "";

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    userId = user.id;
    email = user.email ?? "";
  } else {
    const cookieStore = await cookies();
    const token = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
    const payload = verifySessionToken(token);
    if (!payload) return null;
    userId = payload.sub;
    email = payload.email;
  }

  try {
    const profile = await dbSelectOne<AuthContext["profile"]>(userId, "profiles", {
      id: userId,
    });
    if (!profile) return null;

    const memberships = await dbSelect<{
      workspace_id: string;
      role: AuthContext["workspaceRole"];
    }>(userId, "workspace_members", {
      eq: { user_id: userId },
      orderBy: { column: "created_at", ascending: true },
      limit: 1,
    });

    const membership = memberships[0];
    if (!membership) return null;

    const workspace = await dbSelectOne<{ id: string; name: string }>(
      userId,
      "workspaces",
      { id: membership.workspace_id }
    );
    if (!workspace) return null;

    // Carregar plano vinculado (se existir)
    let plan: ActivePlanInfo | null = null;
    const sub = await dbSelectOne<{ plan_id: string; status: string }>(
      userId,
      "subscriptions",
      { workspace_id: workspace.id }
    );
    if (sub) {
      const planRow = await dbSelectOne<Record<string, unknown>>(userId, "plans", {
        id: sub.plan_id,
      });
      if (planRow) {
        plan = {
          planId: String(planRow.id),
          code: String(planRow.code),
          name: String(planRow.name),
          priceBrl: Number(planRow.price_brl || 0),
          isPartnerProgram: Boolean(planRow.is_partner_program),
          maxUsers: Number(planRow.max_users || 1),
          storageLimitMb: Number(planRow.storage_limit_mb || 500),
          aiMonthlyLimit: Number(planRow.ai_monthly_limit || 80),
          enabledModules: (planRow.enabled_modules as string[]) || [],
          subscriptionStatus: sub.status,
        };
      }
    }

    const systemRole = (profile.system_role || "creator") as SystemRole;
    const accountStatus = (profile.account_status || "pending") as AccountStatus;
    const isActive = profile.is_active !== false;
    const isSuperAdmin = systemRole === "super_admin" && isActive;
    const isApproved = isSuperAdmin || (accountStatus === "approved" && isActive);

    return {
      userId,
      email,
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      workspaceRole: membership.role,
      systemRole,
      accountStatus,
      isSuperAdmin,
      isApproved,
      isActive,
      plan,
      profile,
    };
  } catch (err) {
    console.error("[getAuthContext] Falha ao carregar perfil/workspace:", err);
    return null;
  }
}

export async function requireAuthContext(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect("/login");
  }
  return ctx;
}

/**
 * Exige que a usuária esteja autenticada E aprovada (ou Super Admin).
 * Criadoras pendentes, em análise, aguardando informações ou rejeitadas
 * são bloqueadas no servidor e redirecionadas para /aguardando-aprovacao.
 */
export async function requireApprovedCreator(): Promise<AuthContext> {
  const ctx = await requireAuthContext();
  if (!ctx.isApproved) {
    redirect("/aguardando-aprovacao");
  }
  return ctx;
}

/**
 * Exige permissão exclusiva de Super Admin.
 */
export async function requireSuperAdmin(): Promise<AuthContext> {
  const ctx = await requireAuthContext();
  if (!ctx.isSuperAdmin) {
    redirect(ctx.isApproved ? "/dashboard" : "/aguardando-aprovacao");
  }
  return ctx;
}

export async function deleteAccountPermanent(userId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) {
      throw new Error(
        "SUPABASE_SERVICE_ROLE_KEY necessária para exclusão definitiva de conta."
      );
    }
    const admin = createSupabaseAdminClient(url, serviceKey);
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) throw new Error(error.message);
    await signOutAccount();
    return;
  }

  await withAdminDb(async (client) => {
    await client.query("DELETE FROM auth.users WHERE id = $1", [userId]);
  });
  await signOutAccount();
}
