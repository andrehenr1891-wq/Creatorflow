import { dbInsert, dbSelect, dbSelectOne, dbUpdate } from "@/lib/db/adapter";
import { recordAuditLog } from "@/lib/audit";
import { jsonError, jsonOk, requireApprovedApiAuth } from "@/lib/http";

export async function GET() {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const profile = await dbSelectOne<{
    adult_age_affirmed: boolean;
    private_business_authorized: boolean;
    acceptable_use_accepted_at: string | null;
  }>(ctx.userId, "profiles", { id: ctx.userId });

  const reports = await dbSelect(ctx.userId, "abuse_incident_reports", {
    eq: { reporter_user_id: ctx.userId },
    orderBy: { column: "created_at", ascending: false },
  });

  if (!profile?.adult_age_affirmed || !profile?.private_business_authorized) {
    return jsonOk({
      authorized: false,
      adultAgeAffirmed: Boolean(profile?.adult_age_affirmed),
      acceptableUseAcceptedAt: profile?.acceptable_use_accepted_at ?? null,
      abuseReports: reports,
    });
  }

  // Registra histórico de acesso ao ambiente segregado
  await dbInsert(ctx.userId, "private_business_access_logs", {
    workspace_id: ctx.workspaceId,
    user_id: ctx.userId,
    action: "private_business.viewed",
    resource: "private_business_dashboard",
  });

  const [pbProfile, packages, availability, accessLogs] = await Promise.all([
    dbSelectOne(ctx.userId, "private_business_profiles", {
      workspace_id: ctx.workspaceId,
    }),
    dbSelect(ctx.userId, "private_business_packages", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "created_at", ascending: false },
    }),
    dbSelect(ctx.userId, "private_business_availability", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "available_date", ascending: true },
    }),
    dbSelect(ctx.userId, "private_business_access_logs", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "created_at", ascending: false },
      limit: 20,
    }),
  ]);

  return jsonOk({
    authorized: true,
    adultAgeAffirmed: true,
    profile: pbProfile,
    packages,
    availability,
    accessLogs,
    abuseReports: reports,
  });
}

export async function POST(request: Request) {
  const { ctx, errorResponse } = await requireApprovedApiAuth();
  if (errorResponse) return errorResponse;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.action !== "string") {
    return jsonError("Ação inválida.", 400);
  }

  // Canal de denúncia de abusos e incidentes (sempre acessível para proteção)
  if (body.action === "report_abuse") {
    const desc = String(body.description || "").trim();
    if (desc.length < 10) {
      return jsonError("Descreva a ocorrência com ao menos 10 caracteres.", 400);
    }
    const category = String(body.category || "solicitacao_inadequada");
    const severity =
      category === "suspeita_menor" ? "critica" : String(body.severity || "alta");

    const report = await dbInsert<{ id: string }>(
      ctx.userId,
      "abuse_incident_reports",
      {
        workspace_id: ctx.workspaceId,
        reporter_user_id: ctx.userId,
        category,
        severity,
        description: desc,
        status: "aberto",
      }
    );

    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
      action: "safety.abuse_report_submitted",
      entityType: "abuse_incident_report",
      entityId: report.id,
      metadata: { category, severity },
    });

    return jsonOk(report, 201);
  }

  // Aferição de maioridade (18+) e aceite de Política de Uso Aceitável (minimização de dados)
  if (body.action === "affirm_age_and_request") {
    if (body.confirm_adult !== true || body.accept_acceptable_use !== true) {
      return jsonError(
        "É obrigatório declarar maioridade (18+) e aceitar a Política de Uso Aceitável.",
        400
      );
    }

    const nowIso = new Date().toISOString();
    await dbUpdate(
      ctx.userId,
      "profiles",
      { id: ctx.userId },
      {
        adult_age_affirmed: true,
        adult_age_affirmed_at: nowIso,
        acceptable_use_accepted_at: nowIso,
      }
    );

    await recordAuditLog({
      userId: ctx.userId,
      workspaceId: ctx.workspaceId,
      action: "private_business.eligibility_requested",
      entityType: "profile",
      entityId: ctx.userId,
    });

    return jsonOk({ requested: true });
  }

  // Todas as operações abaixo exigem conta 18+ autorizada (verificado no servidor + RLS)
  const profile = await dbSelectOne<{
    adult_age_affirmed: boolean;
    private_business_authorized: boolean;
  }>(ctx.userId, "profiles", { id: ctx.userId });

  if (!profile?.adult_age_affirmed || !profile?.private_business_authorized) {
    return jsonError(
      "Acesso restrito a contas adultas (18+) expressamente autorizadas pela administração.",
      403
    );
  }

  if (body.action === "update_boundaries") {
    const existing = await dbSelectOne<{ id: string }>(
      ctx.userId,
      "private_business_profiles",
      { workspace_id: ctx.workspaceId }
    );
    const patch = {
      professional_boundaries: String(body.professional_boundaries || "").trim(),
      service_limits: String(body.service_limits || "").trim(),
      working_hours_notes: String(body.working_hours_notes || "").trim(),
      privacy_shield_enabled: body.privacy_shield_enabled !== false,
    };

    const saved = existing
      ? await dbUpdate(
          ctx.userId,
          "private_business_profiles",
          { workspace_id: ctx.workspaceId },
          patch
        )
      : await dbInsert(ctx.userId, "private_business_profiles", {
          workspace_id: ctx.workspaceId,
          user_id: ctx.userId,
          ...patch,
        });

    await dbInsert(ctx.userId, "private_business_access_logs", {
      workspace_id: ctx.workspaceId,
      user_id: ctx.userId,
      action: "private_business.boundaries_updated",
      resource: "private_business_profiles",
    });

    return jsonOk(saved);
  }

  if (body.action === "create_package") {
    const title = String(body.title || "").trim();
    if (title.length < 2) return jsonError("Informe o nome do pacote comercial.", 400);

    const created = await dbInsert(ctx.userId, "private_business_packages", {
      workspace_id: ctx.workspaceId,
      created_by: ctx.userId,
      title,
      description: String(body.description || "").trim(),
      price_brl: Math.max(0, Number(body.price_brl) || 0),
      delivery_days: Math.max(0, Number(body.delivery_days) || 3),
      terms: String(body.terms || "").trim(),
      is_active: true,
    });
    return jsonOk(created, 201);
  }

  if (body.action === "create_availability") {
    const availableDate = String(body.available_date || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(availableDate)) {
      return jsonError("Informe uma data válida.", 400);
    }

    const created = await dbInsert(ctx.userId, "private_business_availability", {
      workspace_id: ctx.workspaceId,
      created_by: ctx.userId,
      available_date: availableDate,
      start_time: String(body.start_time || "10:00"),
      end_time: String(body.end_time || "18:00"),
      slot_type: String(body.slot_type || "gestao_producao"),
      status: String(body.status || "disponivel"),
      notes: String(body.notes || "").trim(),
    });
    return jsonOk(created, 201);
  }

  return jsonError("Ação não suportada.", 400);
}
