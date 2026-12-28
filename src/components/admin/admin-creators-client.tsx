"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { MessageCircle, ShieldCheck, Users } from "lucide-react";
import { CREATOR_CATEGORIES, formatDateBR } from "@/lib/domain/constants";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Select,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface CreatorRow {
  user_id: string;
  email: string;
  full_name: string;
  professional_name: string;
  niche: string;
  account_status: string;
  is_active: boolean;
  approved_at: string | null;
  creator_categories: string[];
  adult_age_affirmed: boolean;
  private_business_authorized: boolean;
  plan_id: string;
  plan_name: string;
  created_at: string;
}

export function AdminCreatorsClient({
  initialCreators,
  plans,
}: {
  initialCreators: CreatorRow[];
  plans: Array<{ id: string; name: string }>;
}) {
  const { notify } = useToast();
  const [creators, setCreators] = useState(initialCreators);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const filtered = useMemo(() => {
    return creators.filter((c) => {
      if (statusFilter !== "all" && c.account_status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${c.full_name} ${c.professional_name} ${c.email} ${c.niche}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [creators, search, statusFilter]);

  async function updateCreator(
    userId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    const res = await fetch("/api/admin/creators", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: userId, ...payload }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify({ type: "error", title: json.error || "Erro ao atualizar criadora." });
      return;
    }
    setCreators((prev) =>
      prev.map((c) => {
        if (c.user_id !== userId) return c;
        const planMatch = payload.plan_id
          ? plans.find((p) => p.id === payload.plan_id)
          : null;
        return {
          ...c,
          ...(payload.is_active !== undefined
            ? { is_active: Boolean(payload.is_active) }
            : {}),
          ...(payload.account_status
            ? { account_status: String(payload.account_status) }
            : {}),
          ...(payload.private_business_authorized !== undefined
            ? {
                private_business_authorized: Boolean(
                  payload.private_business_authorized
                ),
              }
            : {}),
          ...(planMatch ? { plan_id: planMatch.id, plan_name: planMatch.name } : {}),
        };
      })
    );
    notify({ type: "success", title: successMsg });
  }

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Gestão de Criadoras"
        subtitle="Pesquise perfis, altere planos manualmente (sem cobrança automática em contas Founders), gerencie status e acesso Private Business 18+."
      />

      <div className="flex flex-wrap gap-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Pesquisar por nome, @, nicho ou e-mail..."
          className="max-w-sm"
        />
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-44"
        >
          <option value="all">Todos os status</option>
          <option value="approved">Aprovadas</option>
          <option value="pending">Pendentes</option>
          <option value="rejected">Rejeitadas</option>
          <option value="suspended">Suspensas</option>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6 text-[#6D4AFF]" />}
          title="Nenhuma criadora encontrada"
          description="Ajuste os filtros ou aguarde novas solicitações de cadastro."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EDF0F4] bg-[#F8F9FB] text-xs font-semibold text-[#5C667A]">
                <tr>
                  <th className="px-4 py-3">Criadora</th>
                  <th className="px-4 py-3">Categorias</th>
                  <th className="px-4 py-3">Plano</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Private 18+</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F4]">
                {filtered.map((c) => (
                  <tr key={c.user_id} className="hover:bg-[#FAFBFD]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#172238]">
                        {c.professional_name || c.full_name}
                      </p>
                      <p className="text-xs text-[#6B768B]">{c.email}</p>
                      <p className="text-[11px] text-[#8B95A8]">
                        Cadastro: {formatDateBR(c.created_at)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1 max-w-[180px]">
                        {(c.creator_categories || []).map((cat) => (
                          <Badge key={cat} tone="neutral" className="text-[10px]">
                            {CREATOR_CATEGORIES.find((x) => x.key === cat)?.label || cat}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Select
                        value={c.plan_id}
                        onChange={(e) =>
                          updateCreator(
                            c.user_id,
                            { plan_id: e.target.value },
                            "Plano da criadora atualizado!"
                          )
                        }
                        className="h-8 w-52 py-1 text-xs"
                      >
                        <option value="">Sem plano</option>
                        {plans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          c.account_status === "approved" && c.is_active
                            ? "green"
                            : c.account_status === "rejected" || !c.is_active
                            ? "rose"
                            : "amber"
                        }
                      >
                        {!c.is_active ? "Inativa" : c.account_status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {c.adult_age_affirmed ? (
                        <Button
                          variant={c.private_business_authorized ? "lavender" : "secondary"}
                          size="sm"
                          onClick={() =>
                            updateCreator(
                              c.user_id,
                              {
                                private_business_authorized:
                                  !c.private_business_authorized,
                              },
                              c.private_business_authorized
                                ? "Acesso Private Business revogado."
                                : "Acesso Private Business 18+ autorizado!"
                            )
                          }
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {c.private_business_authorized ? "Autorizado" : "Autorizar 18+"}
                        </Button>
                      ) : (
                        <span className="text-xs text-[#9CA6B8]">Não aplicável</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            updateCreator(
                              c.user_id,
                              {
                                is_active: !c.is_active,
                                account_status: !c.is_active ? "approved" : "suspended",
                              },
                              c.is_active ? "Conta suspensa." : "Conta reativada!"
                            )
                          }
                        >
                          {c.is_active ? "Suspender" : "Reativar"}
                        </Button>
                        <Link href="/admin/chat">
                          <Button variant="ghost" size="sm" title="Abrir chat">
                            <MessageCircle className="h-4 w-4" />
                          </Button>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
