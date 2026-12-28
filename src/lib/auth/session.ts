import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { getSessionSecret, isSupabaseConfigured } from "@/lib/db/env";
import { withAdminDb } from "@/lib/db/postgres";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { dbSelect, dbSelectOne } from "@/lib/db/adapter";

export const LOCAL_SESSION_COOKIE = "cf_session";

export interface AuthContext {
  userId: string;
  email: string;
  workspaceId: string;
  workspaceName: string;
  workspaceRole: "owner" | "admin" | "editor" | "viewer";
  profile: {
    id: string;
    full_name: string;
    display_name: string;
    avatar_url: string | null;
    bio: string;
    niche: string;
    timezone: string;
    onboarding_completed: boolean;
    ai_data_consent: boolean;
    ai_consent_at: string | null;
    data_retention_days: number;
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
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as SessionPayload;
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
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7, // 7 dias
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
}): Promise<{ userId: string; email: string }> {
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        data: { full_name: fullName },
      },
    });
    if (error || !data.user) {
      throw new Error(error?.message || "Não foi possível criar a conta.");
    }
    return { userId: data.user.id, email: data.user.email ?? email };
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
      [email, passwordHash, JSON.stringify({ full_name: fullName })]
    );
    return res.rows[0];
  });

  await setLocalSessionCookie(created.id, created.email);
  return { userId: created.id, email: created.email };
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

    return {
      userId,
      email,
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      workspaceRole: membership.role,
      profile,
    };
  } catch {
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
