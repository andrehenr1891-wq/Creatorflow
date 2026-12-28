import { afterAll, beforeAll, describe, expect, it } from "vitest";
import crypto from "node:crypto";
import { withAdminDb } from "@/lib/db/postgres";
import { dbInsert, dbSelect, dbSelectOne, dbUpdate } from "@/lib/db/adapter";
import { hashPassword } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { verifyWebhookSignature } from "@/app/api/webhooks/billing/route";

describe("CreatorFlow 3.0 — Governança, Aprovação, Chat Isolado, Feedback, Private Business (18+) e Segurança", () => {
  let adminId = "";
  let creatorAId = "";
  let creatorBId = "";
  let pendingCreatorId = "";
  let wsAId = "";
  let wsBId = "";
  let convAId = "";

  const ts = Date.now();

  beforeAll(async () => {
    const hash = hashPassword("CreatorFlow3!2026");

    await withAdminDb(async (client) => {
      const adm = await client.query<{ id: string }>(
        `INSERT INTO auth.users (email, encrypted_password, raw_user_meta_data)
         VALUES ($1, $2, '{"full_name":"Super Admin","system_role":"super_admin","auto_approve":"true"}'::jsonb) RETURNING id`,
        [`admin-v3-${ts}@creatorflow.test`, hash]
      );
      const cA = await client.query<{ id: string }>(
        `INSERT INTO auth.users (email, encrypted_password, raw_user_meta_data)
         VALUES ($1, $2, '{"full_name":"Criadora Aprovada A"}'::jsonb) RETURNING id`,
        [`creator-a-v3-${ts}@creatorflow.test`, hash]
      );
      const cB = await client.query<{ id: string }>(
        `INSERT INTO auth.users (email, encrypted_password, raw_user_meta_data)
         VALUES ($1, $2, '{"full_name":"Criadora Aprovada B"}'::jsonb) RETURNING id`,
        [`creator-b-v3-${ts}@creatorflow.test`, hash]
      );
      const cPend = await client.query<{ id: string }>(
        `INSERT INTO auth.users (email, encrypted_password, raw_user_meta_data)
         VALUES ($1, $2, '{"full_name":"Criadora Pendente"}'::jsonb) RETURNING id`,
        [`creator-pend-v3-${ts}@creatorflow.test`, hash]
      );

      adminId = adm.rows[0].id;
      creatorAId = cA.rows[0].id;
      creatorBId = cB.rows[0].id;
      pendingCreatorId = cPend.rows[0].id;
    });

    const mA = await dbSelectOne<{ workspace_id: string }>(creatorAId, "workspace_members", {
      user_id: creatorAId,
    });
    const mB = await dbSelectOne<{ workspace_id: string }>(creatorBId, "workspace_members", {
      user_id: creatorBId,
    });
    wsAId = mA?.workspace_id || "";
    wsBId = mB?.workspace_id || "";
  });

  afterAll(async () => {
    await withAdminDb(async (client) => {
      for (const uid of [adminId, creatorAId, creatorBId, pendingCreatorId]) {
        if (uid) await client.query("DELETE FROM auth.users WHERE id = $1", [uid]);
      }
    });
  });

  it("bloqueia criadora pendente no chat e feedback até aprovação pelo Super Admin", async () => {
    const profPend = await dbSelectOne<{ account_status: string }>(
      pendingCreatorId,
      "profiles",
      { id: pendingCreatorId }
    );
    expect(profPend?.account_status).toBe("pending");

    // Criadora pendente NÃO pode criar conversa de chat (RLS bloqueia!)
    const mPend = await dbSelectOne<{ workspace_id: string }>(
      pendingCreatorId,
      "workspace_members",
      { user_id: pendingCreatorId }
    );

    await expect(
      dbInsert(pendingCreatorId, "conversations", {
        creator_user_id: pendingCreatorId,
        workspace_id: mPend?.workspace_id,
      })
    ).rejects.toThrow();

    // Criadora pendente NÃO pode enviar feedback antes da aprovação
    await expect(
      dbInsert(pendingCreatorId, "feedback", {
        workspace_id: mPend?.workspace_id,
        user_id: pendingCreatorId,
        title: "Tentativa antes da aprovação",
        description: "Deve falhar pela política RLS.",
      })
    ).rejects.toThrow();
  });

  it("permite ao Super Admin aprovar Criadora A e B, vincular plano Founders gratuito e liberar chat isolado", async () => {
    const foundersPlan = await dbSelectOne<{ id: string; name: string; price_brl: string }>(
      adminId,
      "plans",
      { code: "partner_free" }
    );
    expect(foundersPlan?.name).toContain("FOUNDERS");
    expect(Number(foundersPlan?.price_brl)).toBe(0);

    // Super Admin aprova A e B e vincula ao plano Founders
    for (const [uid, wsid] of [
      [creatorAId, wsAId],
      [creatorBId, wsBId],
    ]) {
      await dbUpdate(adminId, "profiles", { id: uid }, {
        account_status: "approved",
        approved_at: new Date().toISOString(),
        approved_by: adminId,
      });
      await dbInsert(adminId, "subscriptions", {
        workspace_id: wsid,
        user_id: uid,
        plan_id: foundersPlan?.id,
        status: "ativa",
        auto_billing_enabled: false,
        assigned_by: adminId,
      });
    }

    // Cria conversa privada da Criadora A
    const convA = await dbInsert<{ id: string }>(adminId, "conversations", {
      creator_user_id: creatorAId,
      workspace_id: wsAId,
      status: "aberta",
    });
    convAId = convA.id;

    // Criadora A envia mensagem na própria conversa
    const msgA = await dbInsert<{ id: string }>(creatorAId, "messages", {
      conversation_id: convAId,
      sender_id: creatorAId,
      sender_role: "creator",
      body: "Mensagem privada exclusiva da Criadora A",
    });
    expect(msgA.id).toBeTruthy();

    // Super Admin lê e responde na conversa da Criadora A
    const adminMsgs = await dbSelect(adminId, "messages", {
      eq: { conversation_id: convAId },
    });
    expect(adminMsgs.length).toBeGreaterThanOrEqual(1);

    await dbInsert(adminId, "messages", {
      conversation_id: convAId,
      sender_id: adminId,
      recipient_id: creatorAId,
      sender_role: "super_admin",
      body: "Resposta oficial da administração para Criadora A",
    });

    // ISOLAMENTO ABSOLUTO: Criadora B tenta ler ou inserir na conversa da Criadora A -> BLOQUEADO por RLS!
    const bReadingConvA = await dbSelect(creatorBId, "conversations", {
      eq: { id: convAId },
    });
    const bReadingMsgsA = await dbSelect(creatorBId, "messages", {
      eq: { conversation_id: convAId },
    });
    expect(bReadingConvA).toHaveLength(0);
    expect(bReadingMsgsA).toHaveLength(0);

    await expect(
      dbInsert(creatorBId, "messages", {
        conversation_id: convAId,
        sender_id: creatorBId,
        sender_role: "creator",
        body: "Tentativa de invasão de conversa",
      })
    ).rejects.toThrow();
  });

  it("impede criadora comum de alterar planos ou acessar tarefas internas do Super Admin", async () => {
    // Criadora A tenta criar plano ou ler admin_dev_tasks
    await expect(
      dbInsert(creatorAId, "plans", {
        code: "hack_plan",
        name: "Plano indevido",
      })
    ).rejects.toThrow();

    // Criadora A envia feedback e Super Admin converte em tarefa interna
    const fb = await dbInsert<{ id: string }>(creatorAId, "feedback", {
      workspace_id: wsAId,
      user_id: creatorAId,
      title: "Adicionar filtro por campanha",
      description: "Ajudaria a visualizar resultados de cada marca rapidamente.",
      category: "solicitacao_funcionalidade",
    });

    const devTask = await dbInsert<{ id: string }>(adminId, "admin_dev_tasks", {
      feedback_id: fb.id,
      title: "[Feedback] Adicionar filtro por campanha",
      priority: "alta",
      created_by: adminId,
    });
    expect(devTask.id).toBeTruthy();

    // Criadora A NÃO vê admin_dev_tasks (exclusivo Super Admin)
    const creatorReadingTasks = await dbSelect(creatorAId, "admin_dev_tasks");
    expect(creatorReadingTasks).toHaveLength(0);
  });

  it("segrega estritamente o módulo Private Business (18+) por autorização + RLS", async () => {
    // Criadora A ainda NÃO foi autorizada para Private Business -> INSERT bloqueado por RLS!
    await expect(
      dbInsert(creatorAId, "private_business_packages", {
        workspace_id: wsAId,
        created_by: creatorAId,
        title: "Pacote antes da autorização 18+",
        price_brl: 500,
      })
    ).rejects.toThrow();

    // Após afirmação etária 18+ e autorização administrativa, somente a titular acessa
    await dbUpdate(adminId, "profiles", { id: creatorAId }, {
      adult_age_affirmed: true,
      private_business_authorized: true,
      private_business_authorized_by: adminId,
    });

    const pkg = await dbInsert<{ id: string }>(creatorAId, "private_business_packages", {
      workspace_id: wsAId,
      created_by: creatorAId,
      title: "Consultoria / Pacote Comercial Privado",
      price_brl: 1200,
    });
    expect(pkg.id).toBeTruthy();

    // Criadora B e até o Super Admin NÃO acessam pacotes privados da Criadora A sem autorização
    const bReadingPb = await dbSelect(creatorBId, "private_business_packages", {
      eq: { id: pkg.id },
    });
    const adminReadingPb = await dbSelect(adminId, "private_business_packages", {
      eq: { id: pkg.id },
    });
    expect(bReadingPb).toHaveLength(0);
    expect(adminReadingPb).toHaveLength(0);
  });

  it("valida rate limiting e assinatura HMAC de webhooks de pagamento", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit({ key, limit: 2, windowMs: 10_000 }).allowed).toBe(true);
    expect(checkRateLimit({ key, limit: 2, windowMs: 10_000 }).allowed).toBe(true);
    expect(checkRateLimit({ key, limit: 2, windowMs: 10_000 }).allowed).toBe(false);

    const secret = "webhook-secret-32-chars-minimum-ok";
    const body = JSON.stringify({ event_id: "evt_1", event_type: "invoice.paid" });
    const sig = crypto.createHmac("sha256", secret).update(body).digest("hex");

    expect(verifyWebhookSignature(body, `sha256=${sig}`, secret)).toBe(true);
    expect(verifyWebhookSignature(body, "sha256=invalid", secret)).toBe(false);
  });
});
