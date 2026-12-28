"use client";

import React, { useState } from "react";
import { Check, Layers, Pencil, Plus, Tag } from "lucide-react";
import {
  ALL_PLATFORM_MODULES,
  PLAN_STATUSES,
  formatCurrencyBRL,
} from "@/lib/domain/constants";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  Textarea,
  cn,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface PlanRow {
  [key: string]: unknown;
  id: string;
  code: string;
  name: string;
  description: string;
  price_brl: number | string;
  billing_cycle: string;
  is_partner_program: boolean;
  max_users: number;
  storage_limit_mb: number;
  ai_monthly_limit: number;
  enabled_modules: string[];
  partnership_duration_days: number | null;
  status: string;
  subscribers_count: number;
}

interface CouponRow {
  [key: string]: unknown;
  id: string;
  code: string;
  description: string;
  discount_percent: number | null;
  max_redemptions: number | null;
  redemptions_count: number;
  is_active: boolean;
}

export function AdminPlansClient({
  initialPlans,
  initialCoupons,
}: {
  initialPlans: Array<Record<string, unknown>>;
  initialCoupons: Array<Record<string, unknown>>;
}) {
  const { notify } = useToast();
  const [plans, setPlans] = useState<PlanRow[]>(initialPlans as PlanRow[]);
  const [coupons, setCoupons] = useState<CouponRow[]>(initialCoupons as CouponRow[]);
  const [editing, setEditing] = useState<PlanRow | null>(null);

  // Plan edit state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("0");
  const [maxUsers, setMaxUsers] = useState("1");
  const [storageMb, setStorageMb] = useState("1024");
  const [aiLimit, setAiLimit] = useState("80");
  const [durationDays, setDurationDays] = useState("");
  const [status, setStatus] = useState("ativo");
  const [enabledModules, setEnabledModules] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Coupon state
  const [cCode, setCCode] = useState("");
  const [cPercent, setCPercent] = useState("20");
  const [cDesc, setCDesc] = useState("");

  function openEdit(p: PlanRow) {
    setEditing(p);
    setName(p.name);
    setDescription(p.description || "");
    setPrice(String(p.price_brl || 0));
    setMaxUsers(String(p.max_users || 1));
    setStorageMb(String(p.storage_limit_mb || 500));
    setAiLimit(String(p.ai_monthly_limit || 80));
    setDurationDays(p.partnership_duration_days ? String(p.partnership_duration_days) : "");
    setStatus(p.status);
    setEnabledModules(Array.isArray(p.enabled_modules) ? p.enabled_modules : []);
  }

  function toggleModule(mod: string) {
    setEnabledModules((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  }

  async function savePlan(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/plans", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          name,
          description,
          price_brl: editing.is_partner_program ? 0 : Number(price) || 0,
          max_users: Number(maxUsers) || 1,
          storage_limit_mb: Number(storageMb) || 500,
          ai_monthly_limit: Number(aiLimit) || 0,
          partnership_duration_days: durationDays ? Number(durationDays) : null,
          status,
          enabled_modules: enabledModules,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao atualizar plano." });
        return;
      }
      setPlans((prev) =>
        prev.map((p) =>
          p.id === editing.id
            ? { ...json.data, subscribers_count: editing.subscribers_count }
            : p
        )
      );
      setEditing(null);
      notify({ type: "success", title: "Configuração do plano atualizada!" });
    } finally {
      setSaving(false);
    }
  }

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: cCode,
        discount_percent: Number(cPercent),
        description: cDesc,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify({ type: "error", title: json.error || "Erro ao criar cupom." });
      return;
    }
    setCoupons((prev) => [json.data, ...prev]);
    setCCode("");
    setCDesc("");
    notify({ type: "success", title: "Cupom promocional criado!" });
  }

  async function toggleCoupon(c: CouponRow) {
    const res = await fetch("/api/admin/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, is_active: !c.is_active }),
    });
    if (res.ok) {
      setCoupons((prev) =>
        prev.map((item) =>
          item.id === c.id ? { ...item, is_active: !c.is_active } : item
        )
      );
    }
  }

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Planos, Programa Founders e Cupons"
        subtitle="Configure o programa CREATORFLOW FOUNDERS — GRATUITO e os planos comerciais (Free, Creator, Creator Pro, Agency). Contas Founders nunca sofrem cobrança automática."
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {plans.map((p) => (
          <Card
            key={p.id}
            className={cn(
              "p-5 flex flex-col justify-between",
              p.is_partner_program && "ring-2 ring-[#A78BFA] bg-[#FAF8FF]"
            )}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[#6D4AFF]" />
                  <span className="font-mono text-xs text-[#6B768B]">{p.code}</span>
                </div>
                <Badge
                  tone={
                    p.status === "ativo"
                      ? "green"
                      : p.status === "em_breve"
                      ? "lavender"
                      : "neutral"
                  }
                >
                  {PLAN_STATUSES.find((s) => s.key === p.status)?.label || p.status}
                </Badge>
              </div>

              <h2 className="mt-2.5 text-base font-bold text-[#172238]">{p.name}</h2>
              <p className="mt-1 font-mono text-xl font-bold text-[#172238]">
                {Number(p.price_brl) === 0
                  ? "Gratuito"
                  : `${formatCurrencyBRL(p.price_brl)}/mês`}
              </p>
              <p className="mt-2 text-xs text-[#5C667A] leading-relaxed">
                {p.description}
              </p>

              <ul className="mt-4 space-y-1 text-xs text-[#334155]">
                <li>• Usuários por workspace: <strong>{p.max_users}</strong></li>
                <li>• Armazenamento: <strong>{p.storage_limit_mb} MB</strong></li>
                <li>• Limite mensal de IA: <strong>{p.ai_monthly_limit} interações</strong></li>
                {p.partnership_duration_days && (
                  <li>• Duração da parceria: <strong>{p.partnership_duration_days} dias</strong></li>
                )}
                <li>• Participantes ativos: <strong>{p.subscribers_count}</strong></li>
              </ul>
            </div>

            <div className="mt-5 border-t border-[#EDF0F4] pt-3">
              <Button variant="secondary" size="sm" className="w-full" onClick={() => openEdit(p)}>
                <Pencil className="h-3.5 w-3.5" />
                Configurar limites e recursos
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {/* Gestão de Cupons Comerciais */}
      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Tag className="h-4 w-4 text-[#6D4AFF]" />
          <h2 className="text-base font-bold text-[#172238]">
            Cupons para Planos Comerciais
          </h2>
        </div>
        <form onSubmit={createCoupon} className="mt-4 grid gap-3 sm:grid-cols-4">
          <Input
            required
            value={cCode}
            onChange={(e) => setCCode(e.target.value)}
            placeholder="Código (ex.: FOUNDER50)"
          />
          <Input
            type="number"
            min={1}
            max={100}
            required
            value={cPercent}
            onChange={(e) => setCPercent(e.target.value)}
            placeholder="% Desconto"
          />
          <Input
            value={cDesc}
            onChange={(e) => setCDesc(e.target.value)}
            placeholder="Condição / observação"
          />
          <Button type="submit">
            <Plus className="h-4 w-4" />
            Criar cupom
          </Button>
        </form>

        {coupons.length > 0 && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {coupons.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl border border-[#EDF0F4] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-mono font-bold text-[#172238]">
                    {c.code} · {c.discount_percent}% OFF
                  </p>
                  <p className="text-[#6B768B]">{c.description || "Sem descrição"}</p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => toggleCoupon(c)}>
                  {c.is_active ? "Ativo" : "Inativo"}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Modal Editar Plano */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Editar plano — ${editing?.code || ""}`}
        maxWidth="max-w-2xl"
      >
        {editing && (
          <form onSubmit={savePlan} className="space-y-4">
            <div>
              <Label htmlFor="pl-name">Nome do plano</Label>
              <Input id="pl-name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="pl-desc">Descrição</Label>
              <Textarea id="pl-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="pl-price">Valor (R$)</Label>
                <Input
                  id="pl-price"
                  type="number"
                  min={0}
                  step="0.01"
                  disabled={editing.is_partner_program}
                  value={editing.is_partner_program ? "0" : price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="pl-users">Máx. usuários</Label>
                <Input id="pl-users" type="number" min={1} value={maxUsers} onChange={(e) => setMaxUsers(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="pl-storage">Armazenamento (MB)</Label>
                <Input id="pl-storage" type="number" min={50} value={storageMb} onChange={(e) => setStorageMb(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="pl-ai">Limite mensal de IA</Label>
                <Input id="pl-ai" type="number" min={0} value={aiLimit} onChange={(e) => setAiLimit(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="pl-dur">Duração parceria (dias)</Label>
                <Input id="pl-dur" type="number" min={1} value={durationDays} onChange={(e) => setDurationDays(e.target.value)} placeholder="Opcional" />
              </div>
              <div>
                <Label htmlFor="pl-status">Status</Label>
                <Select id="pl-status" value={status} onChange={(e) => setStatus(e.target.value)}>
                  {PLAN_STATUSES.map((s) => (
                    <option key={s.key} value={s.key}>{s.label}</option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <Label>Módulos liberados neste plano</Label>
              <div className="flex flex-wrap gap-2">
                {ALL_PLATFORM_MODULES.map((m) => {
                  const active = enabledModules.includes(m.key);
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => toggleModule(m.key)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium cursor-pointer",
                        active
                          ? "border-[#A78BFA] bg-[#EDE9FE] text-[#172238]"
                          : "border-[#DCE1EA] bg-white text-[#5C667A]"
                      )}
                    >
                      {active && <Check className="h-3 w-3 text-[#6D4AFF]" />}
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancelar</Button>
              <Button type="submit" loading={saving}>Salvar plano</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
