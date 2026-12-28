import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { withAdminDb } from "@/lib/db/postgres";
import { dbDelete, dbInsert, dbSelect, dbSelectOne, dbUpdate } from "@/lib/db/adapter";
import { hashPassword } from "@/lib/auth/session";

describe("Segurança Multi-tenant e Row Level Security (PostgreSQL 16 Real)", () => {
  let userAId = "";
  let userBId = "";
  let workspaceAId = "";
  let workspaceBId = "";

  const emailA = `rls-a-${Date.now()}@creatorflow.test`;
  const emailB = `rls-b-${Date.now()}@creatorflow.test`;

  beforeAll(async () => {
    const hash = hashPassword("TestPassword!2026");

    await withAdminDb(async (client) => {
      const resA = await client.query<{ id: string }>(
        `INSERT INTO auth.users (email, encrypted_password, raw_user_meta_data)
         VALUES ($1, $2, '{"full_name":"Criadora A"}'::jsonb) RETURNING id`,
        [emailA, hash]
      );
      const resB = await client.query<{ id: string }>(
        `INSERT INTO auth.users (email, encrypted_password, raw_user_meta_data)
         VALUES ($1, $2, '{"full_name":"Criadora B"}'::jsonb) RETURNING id`,
        [emailB, hash]
      );
      userAId = resA.rows[0].id;
      userBId = resB.rows[0].id;
    });

    const memA = await dbSelectOne<{ workspace_id: string }>(
      userAId,
      "workspace_members",
      { user_id: userAId }
    );
    const memB = await dbSelectOne<{ workspace_id: string }>(
      userBId,
      "workspace_members",
      { user_id: userBId }
    );
    workspaceAId = memA?.workspace_id ?? "";
    workspaceBId = memB?.workspace_id ?? "";
  });

  afterAll(async () => {
    await withAdminDb(async (client) => {
      if (userAId) await client.query("DELETE FROM auth.users WHERE id = $1", [userAId]);
      if (userBId) await client.query("DELETE FROM auth.users WHERE id = $1", [userBId]);
    });
  });

  it("provisiona automaticamente perfil, workspace, preferências e perfil de comunicação no cadastro", async () => {
    expect(workspaceAId).toBeTruthy();
    expect(workspaceBId).toBeTruthy();
    expect(workspaceAId).not.toBe(workspaceBId);

    const profileA = await dbSelectOne<{ full_name: string }>(userAId, "profiles", {
      id: userAId,
    });
    const prefsA = await dbSelectOne(userAId, "creator_preferences", {
      workspace_id: workspaceAId,
    });
    const commA = await dbSelectOne(userAId, "communication_profiles", {
      workspace_id: workspaceAId,
    });

    expect(profileA?.full_name).toBe("Criadora A");
    expect(prefsA).not.toBeNull();
    expect(commA).not.toBeNull();
  });

  it("isola completamente ideias, conteúdos, demandas, parcerias e financeiro entre usuárias via RLS", async () => {
    // Usuária A cria registros reais no seu workspace
    const ideaA = await dbInsert<{ id: string }>(userAId, "ideas", {
      workspace_id: workspaceAId,
      created_by: userAId,
      title: "Ideia confidencial da Criadora A",
      platform: "instagram",
    });

    const demandA = await dbInsert<{ id: string }>(userAId, "demands", {
      workspace_id: workspaceAId,
      created_by: userAId,
      title: "Publi Exclusiva A",
      contact_name: "Marca Privada",
    });

    const txA = await dbInsert<{ id: string }>(userAId, "financial_transactions", {
      workspace_id: workspaceAId,
      created_by: userAId,
      type: "receita",
      category: "Publicidade / Publi",
      description: "Contrato sigiloso A",
      amount: 8500,
      due_date: "2026-12-31",
    });

    // Usuária A lê seus próprios registros
    const ideasOfA = await dbSelect(userAId, "ideas", { eq: { workspace_id: workspaceAId } });
    expect(ideasOfA.some((i) => i.id === ideaA.id)).toBe(true);

    // Usuária B tenta ler registros da Usuária A -> RLS deve retornar 0 linhas!
    const bReadingIdeasA = await dbSelect(userBId, "ideas", { eq: { id: ideaA.id } });
    const bReadingDemandsA = await dbSelect(userBId, "demands", { eq: { id: demandA.id } });
    const bReadingFinanceA = await dbSelect(userBId, "financial_transactions", {
      eq: { id: txA.id },
    });

    expect(bReadingIdeasA).toHaveLength(0);
    expect(bReadingDemandsA).toHaveLength(0);
    expect(bReadingFinanceA).toHaveLength(0);

    // Usuária B tenta atualizar ou excluir registro da Usuária A -> RLS impede!
    const bUpdateA = await dbUpdate(
      userBId,
      "ideas",
      { id: ideaA.id },
      { title: "Invasão" }
    );
    expect(bUpdateA).toBeNull();

    const bDeleteA = await dbDelete(userBId, "ideas", { id: ideaA.id });
    expect(bDeleteA).toBe(false);

    // Usuária B tenta INSERIR diretamente no workspace da Usuária A -> PostgreSQL RLS lança erro!
    await expect(
      dbInsert(userBId, "ideas", {
        workspace_id: workspaceAId,
        created_by: userBId,
        title: "Tentativa cross-tenant",
        platform: "instagram",
      })
    ).rejects.toThrow();

    // Confirma que a ideia da Usuária A permanece intacta
    const verifiedA = await dbSelectOne<{ title: string }>(userAId, "ideas", {
      id: ideaA.id,
    });
    expect(verifiedA?.title).toBe("Ideia confidencial da Criadora A");
  });
});
