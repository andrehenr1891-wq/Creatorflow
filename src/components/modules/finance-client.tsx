"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Plus,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  FINANCIAL_CATEGORIES,
  FINANCIAL_STATUSES,
  formatCurrencyBRL,
  formatDateBR,
} from "@/lib/domain/constants";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  StatCard,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface TransactionRow {
  [key: string]: unknown;
  id: string;
  partnership_id: string | null;
  type: "receita" | "despesa";
  category: string;
  description: string;
  amount: number | string;
  status: string;
  due_date: string;
  paid_at: string | null;
  notes: string;
}

export function FinanceClient({
  initialTransactions,
  partnerships,
}: {
  initialTransactions: Array<Record<string, unknown>>;
  partnerships: Array<{
    id: string;
    title: string;
    agreed_value: number | string;
    stage: string;
  }>;
}) {
  const { notify } = useToast();
  const [transactions, setTransactions] = useState<TransactionRow[]>(
    initialTransactions as TransactionRow[]
  );
  const [typeFilter, setTypeFilter] = useState<"all" | "receita" | "despesa">("all");
  const [modalOpen, setModalOpen] = useState(false);

  // Form
  const [type, setType] = useState<"receita" | "despesa">("receita");
  const [category, setCategory] = useState<string>(FINANCIAL_CATEGORIES.receita[0]);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState("pendente");
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [partnershipId, setPartnershipId] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const summary = useMemo(() => {
    let received = 0;
    let pendingIncome = 0;
    let expenses = 0;
    let projectedIncome = 0;

    for (const tx of transactions) {
      if (tx.status === "cancelado") continue;
      const val = Number(tx.amount || 0);
      if (tx.type === "receita") {
        if (tx.status === "recebido" || tx.status === "pago") {
          received += val;
        } else {
          pendingIncome += val;
        }
        projectedIncome += val;
      } else {
        expenses += val;
      }
    }

    const contractedPartnerships = partnerships
      .filter((p) => ["fechada", "em_execucao", "concluida"].includes(p.stage))
      .reduce((acc, p) => acc + Number(p.agreed_value || 0), 0);

    return {
      received,
      pendingIncome,
      expenses,
      netBalance: received - expenses,
      projectedIncome: Math.max(projectedIncome, contractedPartnerships),
    };
  }, [transactions, partnerships]);

  const monthlyChart = useMemo(() => {
    const map = new Map<string, { mes: string; receitas: number; despesas: number }>();
    for (const tx of transactions) {
      if (tx.status === "cancelado") continue;
      const key = String(tx.due_date || "").slice(0, 7);
      if (!key) continue;
      const entry = map.get(key) || { mes: key, receitas: 0, despesas: 0 };
      if (tx.type === "receita") entry.receitas += Number(tx.amount || 0);
      else entry.despesas += Number(tx.amount || 0);
      map.set(key, entry);
    }
    return Array.from(map.values())
      .sort((a, b) => a.mes.localeCompare(b.mes))
      .slice(-6);
  }, [transactions]);

  const filtered = useMemo(() => {
    return transactions.filter((t) =>
      typeFilter === "all" ? true : t.type === typeFilter
    );
  }, [transactions, typeFilter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/financial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          category,
          description,
          amount: Number(amount),
          status,
          due_date: dueDate,
          partnership_id: partnershipId || null,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao registrar lançamento." });
        return;
      }
      setTransactions((prev) => [json.data, ...prev]);
      setModalOpen(false);
      setDescription("");
      setAmount("");
      setNotes("");
      notify({ type: "success", title: "Lançamento financeiro salvo!" });
    } finally {
      setSaving(false);
    }
  }

  async function markSettled(tx: TransactionRow) {
    const nextStatus = tx.type === "receita" ? "recebido" : "pago";
    const res = await fetch(`/api/financial/${tx.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const json = await res.json();
    if (res.ok) {
      setTransactions((prev) => prev.map((t) => (t.id === tx.id ? json.data : t)));
      notify({
        type: "success",
        title:
          tx.type === "receita"
            ? "Receita marcada como recebida!"
            : "Despesa marcada como paga!",
      });
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/financial/${id}`, { method: "DELETE" });
    if (res.ok) {
      setTransactions((prev) => prev.filter((t) => t.id !== id));
      notify({ type: "info", title: "Lançamento removido." });
    }
  }

  function statusTone(s: string): "green" | "amber" | "rose" | "neutral" {
    if (s === "recebido" || s === "pago") return "green";
    if (s === "atrasado") return "rose";
    if (s === "pendente" || s === "previsto") return "amber";
    return "neutral";
  }

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Gestão Financeira"
        subtitle="Controle simplificado de receitas de parcerias, pagamentos pendentes, despesas de produção e projeção."
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Novo lançamento
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label="Recebido"
          value={formatCurrencyBRL(summary.received)}
          icon={<ArrowDownLeft className="h-5 w-5" />}
          tone="green"
        />
        <StatCard
          label="A receber / Pendente"
          value={formatCurrencyBRL(summary.pendingIncome)}
          icon={<Wallet className="h-5 w-5" />}
          tone="lavender"
        />
        <StatCard
          label="Despesas de produção"
          value={formatCurrencyBRL(summary.expenses)}
          icon={<ArrowUpRight className="h-5 w-5" />}
        />
        <StatCard
          label="Projeção de receitas"
          value={formatCurrencyBRL(summary.projectedIncome)}
          hint={`Saldo realizado: ${formatCurrencyBRL(summary.netBalance)}`}
          icon={<TrendingUp className="h-5 w-5" />}
          tone="green"
        />
      </div>

      {/* Relatório Mensal Gráfico */}
      <Card className="p-5 sm:p-6">
        <h2 className="mb-1 text-base font-bold text-[#172238]">
          Relatório mensal (Receitas x Despesas)
        </h2>
        <p className="mb-4 text-xs text-[#5C667A]">
          Consolidado por mês de vencimento com base nos seus lançamentos reais.
        </p>
        {monthlyChart.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#6B768B]">
            Registre sua primeira receita ou despesa para visualizar o gráfico mensal.
          </p>
        ) : (
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChart}>
                <XAxis dataKey="mes" tick={{ fill: "#5C667A", fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#5C667A", fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => formatCurrencyBRL(Number(value))}
                  contentStyle={{ borderRadius: 12, border: "1px solid #E7EAF0", fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="receitas" name="Receitas" fill="#10B981" radius={[8, 8, 0, 0]} />
                <Bar dataKey="despesas" name="Despesas" fill="#172238" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* Filtro e Histórico Financeiro */}
      <div className="flex items-center gap-2">
        {(
          [
            { id: "all", label: "Todos" },
            { id: "receita", label: "Receitas" },
            { id: "despesa", label: "Despesas" },
          ] as const
        ).map((f) => (
          <Button
            key={f.id}
            variant={typeFilter === f.id ? "primary" : "secondary"}
            size="sm"
            onClick={() => setTypeFilter(f.id)}
          >
            {f.label}
          </Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-6 w-6 text-[#6D4AFF]" />}
          title="Nenhum lançamento financeiro registrado"
          description="Acompanhe seus pagamentos de parcerias, entregas de UGC e despesas de produção de forma simples."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Registrar primeiro lançamento
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EDF0F4] bg-[#F8F9FB] text-xs font-semibold text-[#5C667A]">
                <tr>
                  <th className="px-4 py-3">Descrição</th>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3">Vencimento</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Valor</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F4]">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#FAFBFD]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#172238]">{tx.description}</p>
                      {tx.notes && (
                        <p className="text-xs text-[#6B768B]">{tx.notes}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">{tx.category}</td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {formatDateBR(tx.due_date)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone(tx.status)}>
                        {FINANCIAL_STATUSES.find((s) => s.key === tx.status)?.label ||
                          tx.status}
                      </Badge>
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-bold ${
                        tx.type === "receita" ? "text-emerald-700" : "text-[#172238]"
                      }`}
                    >
                      {tx.type === "receita" ? "+ " : "- "}
                      {formatCurrencyBRL(tx.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {!["recebido", "pago", "cancelado"].includes(tx.status) && (
                          <Button
                            variant="lavender"
                            size="sm"
                            onClick={() => markSettled(tx)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {tx.type === "receita" ? "Recebido" : "Pago"}
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(tx.id)}
                          className="rounded-lg p-1.5 text-[#6B768B] hover:bg-rose-50 hover:text-rose-600"
                          title="Excluir"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Modal Novo Lançamento */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Novo lançamento financeiro"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="fin-type">Tipo</Label>
              <Select
                id="fin-type"
                value={type}
                onChange={(e) => {
                  const next = e.target.value as "receita" | "despesa";
                  setType(next);
                  setCategory(FINANCIAL_CATEGORIES[next][0]);
                }}
              >
                <option value="receita">Receita</option>
                <option value="despesa">Despesa de produção</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="fin-cat">Categoria</Label>
              <Select
                id="fin-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {FINANCIAL_CATEGORIES[type].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="fin-desc">Descrição</Label>
            <Input
              id="fin-desc"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex.: Publi Reels Marca X — Parcela 1/2"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="fin-amount">Valor (R$)</Label>
              <Input
                id="fin-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="fin-due">Data prevista</Label>
              <Input
                id="fin-due"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="fin-status">Status</Label>
              <Select
                id="fin-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {FINANCIAL_STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {partnerships.length > 0 && type === "receita" && (
            <div>
              <Label htmlFor="fin-part">Vincular a parceria (opcional)</Label>
              <Select
                id="fin-part"
                value={partnershipId}
                onChange={(e) => setPartnershipId(e.target.value)}
              >
                <option value="">— Nenhuma —</option>
                {partnerships.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div>
            <Label htmlFor="fin-notes">Observações</Label>
            <Textarea
              id="fin-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nota fiscal, prazo de 30 dias após publicação..."
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              Salvar lançamento
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
