import crypto from "node:crypto";
import { withAdminDb } from "@/lib/db/postgres";
import { isSupabaseConfigured } from "@/lib/db/env";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { jsonError, jsonOk } from "@/lib/http";

export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");
  const cleanSig = signatureHeader.replace(/^sha256=/i, "").trim();
  const a = Buffer.from(cleanSig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Webhook de Pagamentos e Assinaturas (Seção 18):
 * - Exige assinatura HMAC-SHA256 válida (BILLING_WEBHOOK_SECRET)
 * - Garante idempotência via `billing_webhook_events.event_id` UNIQUE
 * - NUNCA converte nem cobra automaticamente participantes do plano Founders Gratuito
 */
export async function POST(request: Request) {
  const rl = checkRateLimit({
    key: `webhook:${getClientIp(request)}`,
    limit: 60,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return jsonError("Rate limit excedido.", 429);
  }

  const secret = process.env.BILLING_WEBHOOK_SECRET;
  if (!secret) {
    return jsonError(
      "BILLING_WEBHOOK_SECRET não configurada. Provedor de pagamentos ainda não habilitado.",
      503
    );
  }

  const rawBody = await request.text();
  const sig =
    request.headers.get("x-creatorflow-signature") ||
    request.headers.get("x-webhook-signature");

  if (!verifyWebhookSignature(rawBody, sig, secret)) {
    return jsonError("Assinatura de webhook inválida.", 401);
  }

  let payload: {
    event_id?: string;
    event_type?: string;
    provider?: string;
    workspace_id?: string;
    plan_code?: string;
  };

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonError("JSON de webhook inválido.", 400);
  }

  if (!payload.event_id || !payload.event_type) {
    return jsonError("Campos event_id e event_type são obrigatórios.", 400);
  }

  if (isSupabaseConfigured()) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) {
      return jsonError("Credenciais de serviço Supabase ausentes.", 503);
    }
    const admin = createSupabaseAdminClient(url, serviceKey);
    const { data: existing } = await admin
      .from("billing_webhook_events")
      .select("id")
      .eq("event_id", payload.event_id)
      .maybeSingle();

    if (existing) {
      return jsonOk({ idempotent: true, alreadyProcessed: true });
    }

    await admin.from("billing_webhook_events").insert({
      provider: payload.provider || "generic",
      event_id: payload.event_id,
      event_type: payload.event_type,
      payload,
      status: "processed",
    });

    return jsonOk({ idempotent: true, processed: true });
  }

  // Modo PostgreSQL local
  const result = await withAdminDb(async (client) => {
    const exists = await client.query(
      "SELECT id FROM public.billing_webhook_events WHERE event_id = $1",
      [payload.event_id]
    );
    if (exists.rows.length > 0) {
      return { alreadyProcessed: true };
    }

    await client.query(
      `INSERT INTO public.billing_webhook_events (provider, event_id, event_type, payload, status)
       VALUES ($1, $2, $3, $4::jsonb, 'processed')`,
      [
        payload.provider || "generic",
        payload.event_id,
        payload.event_type,
        JSON.stringify(payload),
      ]
    );
    return { alreadyProcessed: false };
  });

  return jsonOk({ idempotent: true, ...result });
}
