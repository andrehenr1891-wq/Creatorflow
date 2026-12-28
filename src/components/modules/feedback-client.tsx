"use client";

import React, { useState } from "react";
import { History, MessageSquareHeart, Plus } from "lucide-react";
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  PRIORITY_OPTIONS,
  formatDateBR,
} from "@/lib/domain/constants";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface FeedbackRow {
  [key: string]: unknown;
  id: string;
  title: string;
  description: string;
  category: string;
  suggested_priority: string;
  status: string;
  admin_response: string;
  created_at: string;
  updates: Array<{
    id: string;
    author_role: string;
    new_status: string;
    note: string;
    created_at: string;
  }>;
}

export function FeedbackClient({
  initialFeedback,
}: {
  initialFeedback: Array<Record<string, unknown>>;
}) {
  const { notify } = useToast();
  const [items, setItems] = useState<FeedbackRow[]>(
    initialFeedback as FeedbackRow[]
  );
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("sugestao");
  const [priority, setPriority] = useState("media");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          category,
          suggested_priority: priority,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao enviar feedback." });
        return;
      }
      setItems((prev) => [json.data, ...prev]);
      setTitle("");
      setDescription("");
      notify({
        type: "success",
        title: "Feedback enviado à equipe CreatorFlow!",
        description: "Você poderá acompanhar aqui cada atualização e resposta.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Central de Feedback e Cocriação"
        subtitle="Construa o CreatorFlow com a gente: envie sugestões, relate problemas, peça novos recursos e acompanhe o status de cada ideia."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-5 sm:p-6 lg:col-span-5 h-fit">
          <h2 className="text-base font-bold text-[#172238]">Enviar novo feedback</h2>
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <Label htmlFor="fb-title">Título</Label>
              <Input
                id="fb-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Atalho para duplicar roteiro entre Instagram e TikTok"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="fb-cat">Categoria</Label>
                <Select
                  id="fb-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {FEEDBACK_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="fb-pri">Prioridade sugerida</Label>
                <Select
                  id="fb-pri"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                >
                  {PRIORITY_OPTIONS.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="fb-desc">Descrição</Label>
              <Textarea
                id="fb-desc"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Conte em qual momento da sua rotina isso ajudaria ou qual dificuldade encontrou..."
              />
            </div>

            <Button type="submit" loading={saving} className="w-full">
              <Plus className="h-4 w-4" />
              Enviar para a administração
            </Button>
          </form>
        </Card>

        <div className="space-y-4 lg:col-span-7">
          {items.length === 0 ? (
            <EmptyState
              icon={<MessageSquareHeart className="h-6 w-6 text-[#6D4AFF]" />}
              title="Nenhum feedback enviado ainda"
              description="Suas ideias e relatos vão direto para o painel da administração e podem virar novas funcionalidades reais."
            />
          ) : (
            items.map((f) => {
              const statusMeta =
                FEEDBACK_STATUSES.find((s) => s.key === f.status) ||
                FEEDBACK_STATUSES[0];
              const catLabel =
                FEEDBACK_CATEGORIES.find((c) => c.key === f.category)?.label ||
                f.category;

              return (
                <Card key={f.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      <Badge tone="neutral">{catLabel}</Badge>
                      <Badge tone="lavender">Prioridade: {f.suggested_priority}</Badge>
                    </div>
                    <span className="font-mono text-xs text-[#6B768B]">
                      {formatDateBR(f.created_at)}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#172238]">{f.title}</h3>
                  <p className="text-xs text-[#4B5568] leading-relaxed">
                    {f.description}
                  </p>

                  {f.admin_response && (
                    <div className="rounded-xl border border-[#DDD6FE] bg-[#FAF8FF] p-3.5 text-xs">
                      <p className="font-semibold text-[#4C1D95]">
                        Resposta da Administração CreatorFlow:
                      </p>
                      <p className="mt-1 text-[#172238] leading-relaxed">
                        {f.admin_response}
                      </p>
                    </div>
                  )}

                  {f.updates?.length > 0 && (
                    <div className="border-t border-[#EDF0F4] pt-2.5 text-[11px] text-[#6B768B]">
                      <p className="mb-1 inline-flex items-center gap-1 font-semibold text-[#334155]">
                        <History className="h-3 w-3 text-[#6D4AFF]" />
                        Histórico de atualizações
                      </p>
                      <ul className="space-y-1">
                        {f.updates.map((u) => (
                          <li key={u.id}>
                            <span className="font-mono">{formatDateBR(u.created_at)}</span>{" "}
                            — {u.note}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
