"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart3,
  ExternalLink,
  Hash,
  Megaphone,
  Plus,
  PlugZap,
  Trash2,
} from "lucide-react";
import {
  PLATFORMS,
  formatDateBR,
  getPlatformLabel,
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

interface MetricRow {
  id: string;
  recorded_at: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  clicks: number;
  reach: number;
}

interface PublishedRow {
  [key: string]: unknown;
  id: string;
  title: string;
  platform: string;
  published_url: string;
  published_at: string;
  caption: string;
  hashtags: string[];
  campaign_name: string;
  notes: string;
  metrics: MetricRow[];
}

export function PublicationsClient({
  initialPublished,
  partnerships,
}: {
  initialPublished: Array<Record<string, unknown>>;
  partnerships: Array<{ id: string; title: string }>;
}) {
  const { notify } = useToast();
  const [items, setItems] = useState<PublishedRow[]>(
    initialPublished as PublishedRow[]
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [metricModalFor, setMetricModalFor] = useState<PublishedRow | null>(null);

  // Publish form
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState("instagram");
  const [publishedUrl, setPublishedUrl] = useState("");
  const [publishedAt, setPublishedAt] = useState(() =>
    new Date().toISOString().slice(0, 16)
  );
  const [caption, setCaption] = useState("");
  const [hashtagsText, setHashtagsText] = useState("");
  const [campaignName, setCampaignName] = useState("");
  const [partnershipId, setPartnershipId] = useState("");
  const [saving, setSaving] = useState(false);

  // Manual metrics form
  const [views, setViews] = useState("0");
  const [likes, setLikes] = useState("0");
  const [comments, setComments] = useState("0");
  const [shares, setShares] = useState("0");
  const [saves, setSaves] = useState("0");
  const [reach, setReach] = useState("0");
  const [savingMetrics, setSavingMetrics] = useState(false);

  const totals = useMemo(() => {
    let totalViews = 0;
    let totalLikes = 0;
    let totalSaves = 0;
    const allTags = new Map<string, number>();

    for (const pub of items) {
      const latest = pub.metrics?.[0];
      if (latest) {
        totalViews += Number(latest.views || 0);
        totalLikes += Number(latest.likes || 0);
        totalSaves += Number(latest.saves || 0);
      }
      for (const h of pub.hashtags || []) {
        allTags.set(h, (allTags.get(h) || 0) + 1);
      }
    }

    const topTags = Array.from(allTags.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12);

    return { totalViews, totalLikes, totalSaves, topTags };
  }, [items]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/published", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          platform,
          published_url: publishedUrl,
          published_at: publishedAt,
          caption,
          hashtags: hashtagsText
            .split(/[\s,]+/)
            .map((h) => h.replace(/^#/, "").trim())
            .filter(Boolean),
          campaign_name: campaignName,
          partnership_id: partnershipId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao registrar publicação." });
        return;
      }
      setItems((prev) => [json.data, ...prev]);
      setModalOpen(false);
      setTitle("");
      setPublishedUrl("");
      setCaption("");
      setHashtagsText("");
      setCampaignName("");
      notify({ type: "success", title: "Publicação registrada!" });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveMetrics(e: React.FormEvent) {
    e.preventDefault();
    if (!metricModalFor) return;
    setSavingMetrics(true);
    try {
      const res = await fetch("/api/metrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          published_content_id: metricModalFor.id,
          views: Number(views) || 0,
          likes: Number(likes) || 0,
          comments: Number(comments) || 0,
          shares: Number(shares) || 0,
          saves: Number(saves) || 0,
          reach: Number(reach) || 0,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao salvar métricas." });
        return;
      }
      setItems((prev) =>
        prev.map((item) =>
          item.id === metricModalFor.id
            ? { ...item, metrics: [json.data, ...(item.metrics || [])] }
            : item
        )
      );
      setMetricModalFor(null);
      notify({ type: "success", title: "Resultados registrados manualmente!" });
    } finally {
      setSavingMetrics(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/published/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((i) => i.id !== id));
      notify({ type: "info", title: "Registro removido." });
    }
  }

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Divulgação e Publicações"
        subtitle="Registre links publicados, legendas, hashtags, campanhas e acompanhe seus resultados reais."
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Registrar publicação
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Publicações registradas" value={items.length} icon={<Megaphone className="h-5 w-5" />} tone="lavender" />
        <StatCard label="Visualizações (manuais)" value={totals.totalViews.toLocaleString("pt-BR")} />
        <StatCard label="Curtidas registradas" value={totals.totalLikes.toLocaleString("pt-BR")} />
        <StatCard label="Salvamentos" value={totals.totalSaves.toLocaleString("pt-BR")} tone="green" />
      </div>

      {/* Arquitetura transparente para futuras APIs oficiais */}
      <Card className="flex flex-col gap-3 border-[#DDD6FE] bg-[#FAF8FF] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#6D4AFF]">
            <PlugZap className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#172238]">
              Integrações oficiais com APIs de redes sociais (arquitetura pronta)
            </p>
            <p className="mt-0.5 text-xs text-[#5C667A]">
              Nesta fase piloto, todos os links e métricas são registrados manualmente com total controle.
              O CreatorFlow não solicita senhas de redes sociais nem simula integrações OAuth ainda não habilitadas.
            </p>
          </div>
        </div>
        <Badge tone="lavender">Registro manual ativo</Badge>
      </Card>

      {totals.topTags.length > 0 && (
        <Card className="p-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#172238]">
            <Hash className="h-3.5 w-3.5 text-[#6D4AFF]" />
            Hashtags mais utilizadas
          </div>
          <div className="flex flex-wrap gap-1.5">
            {totals.topTags.map(([tag, count]) => (
              <Badge key={tag} tone="neutral">
                #{tag} ({count})
              </Badge>
            ))}
          </div>
        </Card>
      )}

      {items.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-6 w-6 text-[#6D4AFF]" />}
          title="Nenhuma publicação registrada ainda"
          description="Salve aqui o histórico dos seus conteúdos publicados, links, legendas, campanhas e métricas reais."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Registrar primeira publicação
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((pub) => {
            const latest = pub.metrics?.[0];
            return (
              <Card key={pub.id} className="p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="lavender">{getPlatformLabel(pub.platform)}</Badge>
                      {pub.campaign_name && (
                        <Badge tone="green">{pub.campaign_name}</Badge>
                      )}
                    </div>
                    <span className="font-mono text-xs text-[#6B768B]">
                      {formatDateBR(pub.published_at)}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-bold text-[#172238]">
                    {pub.title}
                  </h3>

                  {pub.published_url && (
                    <a
                      href={pub.published_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#6D4AFF] hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Abrir publicação
                    </a>
                  )}

                  {pub.caption && (
                    <p className="mt-2 text-xs text-[#5C667A] line-clamp-3 leading-relaxed">
                      {pub.caption}
                    </p>
                  )}

                  {latest ? (
                    <div className="mt-3 grid grid-cols-4 gap-2 rounded-xl bg-[#F8F9FB] p-2.5 text-center">
                      <div>
                        <p className="text-[10px] text-[#6B768B]">Views</p>
                        <p className="font-mono text-xs font-bold text-[#172238]">
                          {latest.views.toLocaleString("pt-BR")}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#6B768B]">Curtidas</p>
                        <p className="font-mono text-xs font-bold text-[#172238]">
                          {latest.likes.toLocaleString("pt-BR")}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#6B768B]">Coment.</p>
                        <p className="font-mono text-xs font-bold text-[#172238]">
                          {latest.comments.toLocaleString("pt-BR")}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#6B768B]">Salvos</p>
                        <p className="font-mono text-xs font-bold text-[#172238]">
                          {latest.saves.toLocaleString("pt-BR")}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-[11px] text-[#8B95A8]">
                      Nenhuma métrica registrada ainda.
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#EDF0F4] pt-3">
                  <button
                    type="button"
                    onClick={() => handleDelete(pub.id)}
                    className="rounded-lg p-1.5 text-[#6B768B] hover:bg-rose-50 hover:text-rose-600"
                    title="Remover publicação"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <Button
                    variant="lavender"
                    size="sm"
                    onClick={() => {
                      setMetricModalFor(pub);
                      setViews(String(latest?.views || 0));
                      setLikes(String(latest?.likes || 0));
                      setComments(String(latest?.comments || 0));
                      setShares(String(latest?.shares || 0));
                      setSaves(String(latest?.saves || 0));
                      setReach(String(latest?.reach || 0));
                    }}
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    Registrar métricas
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal Registrar Publicação */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar conteúdo publicado"
        subtitle="Guarde link, legenda, hashtags e vínculo com campanha ou parceria."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <Label htmlFor="pub-title">Título</Label>
            <Input id="pub-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="pub-plat">Plataforma</Label>
              <Select id="pub-plat" value={platform} onChange={(e) => setPlatform(e.target.value)}>
                {PLATFORMS.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="pub-dt">Data e hora</Label>
              <Input id="pub-dt" type="datetime-local" value={publishedAt} onChange={(e) => setPublishedAt(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="pub-url">Link da publicação</Label>
            <Input id="pub-url" value={publishedUrl} onChange={(e) => setPublishedUrl(e.target.value)} placeholder="https://instagram.com/reel/..." />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="pub-camp">Campanha (opcional)</Label>
              <Input id="pub-camp" value={campaignName} onChange={(e) => setCampaignName(e.target.value)} placeholder="Ex.: Lançamento Outono" />
            </div>
            <div>
              <Label htmlFor="pub-part">Parceria vinculada (opcional)</Label>
              <Select id="pub-part" value={partnershipId} onChange={(e) => setPartnershipId(e.target.value)}>
                <option value="">— Nenhuma —</option>
                {partnerships.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="pub-cap">Legenda utilizada</Label>
            <Textarea id="pub-cap" rows={3} value={caption} onChange={(e) => setCaption(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="pub-tags">Hashtags</Label>
            <Input id="pub-tags" value={hashtagsText} onChange={(e) => setHashtagsText(e.target.value)} placeholder="#creator #rotina #publi" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button type="submit" loading={saving}>Salvar publicação</Button>
          </div>
        </form>
      </Modal>

      {/* Modal Métricas Manuais */}
      <Modal
        open={Boolean(metricModalFor)}
        onClose={() => setMetricModalFor(null)}
        title={`Métricas — ${metricModalFor?.title || ""}`}
        subtitle="Informe os números reais obtidos diretamente no aplicativo da rede social."
      >
        <form onSubmit={handleSaveMetrics} className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="m-views">Visualizações</Label>
              <Input id="m-views" type="number" min={0} value={views} onChange={(e) => setViews(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="m-reach">Alcance</Label>
              <Input id="m-reach" type="number" min={0} value={reach} onChange={(e) => setReach(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="m-likes">Curtidas</Label>
              <Input id="m-likes" type="number" min={0} value={likes} onChange={(e) => setLikes(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="m-comments">Comentários</Label>
              <Input id="m-comments" type="number" min={0} value={comments} onChange={(e) => setComments(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="m-shares">Compartilhamentos</Label>
              <Input id="m-shares" type="number" min={0} value={shares} onChange={(e) => setShares(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="m-saves">Salvamentos</Label>
              <Input id="m-saves" type="number" min={0} value={saves} onChange={(e) => setSaves(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setMetricModalFor(null)}>Cancelar</Button>
            <Button type="submit" loading={savingMetrics}>Salvar resultados</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
