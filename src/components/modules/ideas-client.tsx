"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  LayoutGrid,
  Lightbulb,
  List,
  Plus,
  Search,
  Trash2,
  Upload,
  ExternalLink,
  Pencil,
} from "lucide-react";
import {
  CONTENT_FORMATS,
  IDEA_STATUSES,
  PLATFORMS,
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
  Textarea,
} from "@/components/ui/primitives";
import { FileAttachments } from "@/components/ui/file-attachments";
import { useToast } from "@/components/ui/toast";

interface IdeaRow {
  [key: string]: unknown;
  id: string;
  title: string;
  description: string;
  category: string;
  platform: string;
  format: string;
  tags: string[];
  references_links: Array<{ label: string; url: string }>;
  status: string;
  converted_content_id: string | null;
  created_at: string;
}

export function IdeasClient({
  initialIdeas,
  categories,
  preferredPlatforms,
}: {
  initialIdeas: Array<Record<string, unknown>>;
  categories: string[];
  preferredPlatforms: string[];
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [ideas, setIdeas] = useState<IdeaRow[]>(initialIdeas as IdeaRow[]);
  const [viewMode, setViewMode] = useState<"cards" | "list">("cards");
  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Captura rápida
  const [quickTitle, setQuickTitle] = useState("");
  const [quickPlatform, setQuickPlatform] = useState(preferredPlatforms[0] || "instagram");
  const [quickSaving, setQuickSaving] = useState(false);

  // Modal de edição / criação completa
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<IdeaRow | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(categories[0] || "Geral");
  const [platform, setPlatform] = useState(preferredPlatforms[0] || "instagram");
  const [format, setFormat] = useState<string>(CONTENT_FORMATS[0]);
  const [status, setStatus] = useState("captured");
  const [tagsText, setTagsText] = useState("");
  const [refUrl, setRefUrl] = useState("");
  const [refLabel, setRefLabel] = useState("");
  const [references, setReferences] = useState<Array<{ label: string; url: string }>>([]);
  const [saving, setSaving] = useState(false);

  // Importação manual em lote (Piloto)
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);

  const filtered = useMemo(() => {
    return ideas.filter((item) => {
      if (platformFilter !== "all" && item.platform !== platformFilter) return false;
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${item.title} ${item.description} ${(item.tags || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ideas, platformFilter, categoryFilter, search]);

  function openNewModal() {
    setEditing(null);
    setTitle("");
    setDescription("");
    setCategory(categories[0] || "Geral");
    setPlatform(preferredPlatforms[0] || "instagram");
    setFormat(CONTENT_FORMATS[0]);
    setStatus("captured");
    setTagsText("");
    setReferences([]);
    setRefUrl("");
    setRefLabel("");
    setModalOpen(true);
  }

  function openEditModal(idea: IdeaRow) {
    setEditing(idea);
    setTitle(idea.title);
    setDescription(idea.description || "");
    setCategory(idea.category || categories[0] || "Geral");
    setPlatform(idea.platform || "instagram");
    setFormat(idea.format || CONTENT_FORMATS[0]);
    setStatus(idea.status || "captured");
    setTagsText((idea.tags || []).join(", "));
    setReferences(Array.isArray(idea.references_links) ? idea.references_links : []);
    setRefUrl("");
    setRefLabel("");
    setModalOpen(true);
  }

  async function handleQuickCapture(e: React.FormEvent) {
    e.preventDefault();
    if (quickTitle.trim().length < 2) return;
    setQuickSaving(true);
    try {
      const res = await fetch("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: quickTitle.trim(),
          platform: quickPlatform,
          category: categories[0] || "Geral",
          format: CONTENT_FORMATS[0],
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao salvar ideia." });
        return;
      }
      setIdeas((prev) => [json.data, ...prev]);
      setQuickTitle("");
      notify({ type: "success", title: "Ideia registrada no Banco de Ideias!" });
    } finally {
      setQuickSaving(false);
    }
  }

  function addReferenceLink() {
    if (!refUrl.trim()) return;
    try {
      new URL(refUrl.trim());
    } catch {
      notify({ type: "error", title: "Informe uma URL completa (https://...)" });
      return;
    }
    setReferences((prev) => [
      ...prev,
      { label: refLabel.trim() || "Referência", url: refUrl.trim() },
    ]);
    setRefUrl("");
    setRefLabel("");
  }

  async function handleSaveModal(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        description,
        category,
        platform,
        format,
        status,
        tags: tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        references_links: references,
      };
      const url = editing ? `/api/ideas/${editing.id}` : "/api/ideas";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao salvar." });
        return;
      }
      if (editing) {
        setIdeas((prev) => prev.map((i) => (i.id === editing.id ? json.data : i)));
        notify({ type: "success", title: "Ideia atualizada!" });
      } else {
        setIdeas((prev) => [json.data, ...prev]);
        notify({ type: "success", title: "Ideia criada!" });
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleConvert(idea: IdeaRow) {
    const res = await fetch(`/api/ideas/${idea.id}/convert`, { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      notify({ type: "error", title: json.error || "Erro ao converter ideia." });
      return;
    }
    setIdeas((prev) =>
      prev.map((i) =>
        i.id === idea.id
          ? { ...i, status: "converted", converted_content_id: json.data.content.id }
          : i
      )
    );
    notify({
      type: "success",
      title: "Ideia transformada em projeto de conteúdo!",
      description: "Você já pode roteirizar e produzir no módulo Produção.",
    });
    router.refresh();
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/ideas/${id}`, { method: "DELETE" });
    if (res.ok) {
      setIdeas((prev) => prev.filter((i) => i.id !== id));
      notify({ type: "info", title: "Ideia excluída." });
    }
  }

  async function handleBatchImport(e: React.FormEvent) {
    e.preventDefault();
    setImporting(true);
    try {
      const res = await fetch("/api/ideas/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText: importText,
          platform: quickPlatform,
          category: categories[0] || "Geral",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao importar." });
        return;
      }
      setIdeas((prev) => [...json.data.items, ...prev]);
      setImportText("");
      setImportOpen(false);
      notify({
        type: "success",
        title: `${json.data.count} ideia(s) importada(s) com sucesso!`,
      });
    } finally {
      setImporting(false);
    }
  }

  function getStatusLabel(s: string) {
    return IDEA_STATUSES.find((i) => i.key === s)?.label ?? s;
  }

  return (
    <div className="space-y-6 cf-animate-in">
      <PageHeader
        title="Banco de Ideias"
        subtitle="Capture inspirações em segundos, anexe referências e transforme ideias em projetos de conteúdo."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" />
              Importar lista
            </Button>
            <Button size="sm" onClick={openNewModal}>
              <Plus className="h-4 w-4" />
              Nova ideia completa
            </Button>
          </>
        }
      />

      {/* Captura Rápida */}
      <Card className="p-4">
        <form
          onSubmit={handleQuickCapture}
          className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
        >
          <div className="flex-1">
            <Input
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Captura rápida: anote uma ideia agora e pressione Enter..."
              aria-label="Captura rápida de ideia"
            />
          </div>
          <div className="flex gap-2">
            <Select
              value={quickPlatform}
              onChange={(e) => setQuickPlatform(e.target.value)}
              className="w-36"
              aria-label="Plataforma"
            >
              {PLATFORMS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </Select>
            <Button type="submit" loading={quickSaving}>
              Salvar
            </Button>
          </div>
        </form>
      </Card>

      {/* Filtros e Alternância Lista / Cards */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#8E98AB]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por título, descrição ou etiqueta..."
              className="pl-9"
            />
          </div>
          <Select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="w-40"
          >
            <option value="all">Todas plataformas</option>
            {PLATFORMS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </Select>
          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-40"
          >
            <option value="all">Todas categorias</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[#E2E6EE] bg-white p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
              viewMode === "cards"
                ? "bg-[#EDE9FE] text-[#172238]"
                : "text-[#5C667A]"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Cards
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
              viewMode === "list"
                ? "bg-[#EDE9FE] text-[#172238]"
                : "text-[#5C667A]"
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Lista
          </button>
        </div>
      </div>

      {/* Lista / Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Lightbulb className="h-6 w-6 text-[#6D4AFF]" />}
          title="Nenhuma ideia encontrada"
          description="Use a barra de captura rápida acima ou importe suas anotações para começar seu acervo criativo."
          action={
            <Button onClick={openNewModal}>
              <Plus className="h-4 w-4" />
              Registrar primeira ideia
            </Button>
          }
        />
      ) : viewMode === "cards" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((idea) => (
            <Card key={idea.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="lavender">{getPlatformLabel(idea.platform)}</Badge>
                    <Badge tone="neutral">{idea.category || "Geral"}</Badge>
                  </div>
                  <Badge tone={idea.status === "converted" ? "green" : "neutral"}>
                    {getStatusLabel(idea.status)}
                  </Badge>
                </div>

                <h3 className="mt-3 text-base font-bold text-[#172238]">
                  {idea.title}
                </h3>
                {idea.description && (
                  <p className="mt-1.5 text-xs text-[#5C667A] line-clamp-3 leading-relaxed">
                    {idea.description}
                  </p>
                )}

                <p className="mt-2.5 text-[11px] font-medium text-[#6B768B]">
                  Formato: {idea.format}
                </p>

                {idea.tags?.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {idea.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-[#F4F5F7] px-2 py-0.5 text-[11px] text-[#4B5568]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {Array.isArray(idea.references_links) &&
                  idea.references_links.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {idea.references_links.map((ref, idx) => (
                        <a
                          key={idx}
                          href={ref.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6D4AFF] hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          {ref.label || "Referência"}
                        </a>
                      ))}
                    </div>
                  )}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#EDF0F4] pt-3">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(idea)}
                    className="rounded-lg p-1.5 text-[#5C667A] hover:bg-[#F4F5F7] hover:text-[#172238]"
                    title="Editar ideia"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(idea.id)}
                    className="rounded-lg p-1.5 text-[#6B768B] hover:bg-rose-50 hover:text-rose-600"
                    title="Excluir ideia"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {idea.status === "converted" ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => router.push("/producao")}
                  >
                    Ver na Produção
                  </Button>
                ) : (
                  <Button
                    variant="lavender"
                    size="sm"
                    onClick={() => handleConvert(idea)}
                  >
                    Virar projeto
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EDF0F4] bg-[#F8F9FB] text-xs font-semibold text-[#5C667A]">
                <tr>
                  <th className="px-4 py-3">Ideia</th>
                  <th className="px-4 py-3">Plataforma</th>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3">Formato</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F4]">
                {filtered.map((idea) => (
                  <tr key={idea.id} className="hover:bg-[#FAFBFD]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#172238]">{idea.title}</p>
                      {idea.description && (
                        <p className="text-xs text-[#6B768B] line-clamp-1">
                          {idea.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">{getPlatformLabel(idea.platform)}</td>
                    <td className="px-4 py-3 text-xs">{idea.category}</td>
                    <td className="px-4 py-3 text-xs">{idea.format}</td>
                    <td className="px-4 py-3">
                      <Badge tone={idea.status === "converted" ? "green" : "neutral"}>
                        {getStatusLabel(idea.status)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {idea.status !== "converted" && (
                          <Button
                            variant="lavender"
                            size="sm"
                            onClick={() => handleConvert(idea)}
                          >
                            Virar projeto
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditModal(idea)}
                        >
                          Editar
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Modal Criar / Editar Ideia */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Editar ideia" : "Nova ideia de conteúdo"}
        subtitle="Organize referências, formato, etiquetas e arquivos de apoio."
      >
        <form onSubmit={handleSaveModal} className="space-y-4">
          <div>
            <Label htmlFor="idea-title">Título</Label>
            <Input
              id="idea-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: 3 erros que atrasam sua edição semanal"
            />
          </div>

          <div>
            <Label htmlFor="idea-desc">Descrição e ângulo criativo</Label>
            <Textarea
              id="idea-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Anote ganchos, pontos-chave ou inspiração..."
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="idea-platform">Plataforma</Label>
              <Select
                id="idea-platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
              >
                {PLATFORMS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="idea-format">Formato</Label>
              <Select
                id="idea-format"
                value={format}
                onChange={(e) => setFormat(e.target.value)}
              >
                {CONTENT_FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="idea-cat">Categoria</Label>
              <Select
                id="idea-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="Geral">Geral</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="idea-status">Status</Label>
              <Select
                id="idea-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {IDEA_STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="idea-tags">Etiquetas (separadas por vírgula)</Label>
            <Input
              id="idea-tags"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="rotina, bastidores, tutorial"
            />
          </div>

          <div className="rounded-xl border border-[#E7EAF0] bg-[#F8F9FB] p-3.5">
            <Label>Links de referência</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={refLabel}
                onChange={(e) => setRefLabel(e.target.value)}
                placeholder="Nome (ex.: Vídeo inspiração)"
                className="sm:w-44"
              />
              <Input
                value={refUrl}
                onChange={(e) => setRefUrl(e.target.value)}
                placeholder="https://..."
              />
              <Button type="button" variant="secondary" onClick={addReferenceLink}>
                Adicionar
              </Button>
            </div>
            {references.length > 0 && (
              <ul className="mt-2.5 space-y-1">
                {references.map((r, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between text-xs text-[#334155]"
                  >
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                      className="truncate text-[#6D4AFF] hover:underline"
                    >
                      {r.label} — {r.url}
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        setReferences((prev) => prev.filter((_, idx) => idx !== i))
                      }
                      className="ml-2 text-rose-600 hover:underline"
                    >
                      Remover
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {editing && <FileAttachments entityType="idea" entityId={editing.id} />}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Salvar alterações" : "Criar ideia"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Importação Manual */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Importar lista de ideias"
        subtitle="Cole suas ideias atuais (uma por linha) para trazer seu bloco de notas para o CreatorFlow."
      >
        <form onSubmit={handleBatchImport} className="space-y-4">
          <Textarea
            rows={7}
            required
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={`- Rotina de gravação em 1 hora\n- Como precificar primeiro UGC\n- Bastidores de uma semana real`}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setImportOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={importing}>
              Importar ideias
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
