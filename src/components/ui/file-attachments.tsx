"use client";

import React, { useEffect, useState } from "react";
import { Paperclip, Download, Trash2, Upload, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";

interface FileRecord {
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

export function FileAttachments({
  entityType,
  entityId,
}: {
  entityType: "idea" | "content_item" | "demand" | "partnership" | "proposal" | "general";
  entityId?: string;
}) {
  const { notify } = useToast();
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ entity_type: entityType });
    if (entityId) params.set("entity_id", entityId);

    fetch(`/api/files?${params.toString()}`)
      .then((r) => r.json())
      .then((json) => {
        if (active && json.ok) setFiles(json.data || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [entityType, entityId]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];
    if (!selected) return;

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", selected);
      fd.append("entity_type", entityType);
      if (entityId) fd.append("entity_id", entityId);

      const res = await fetch("/api/files", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Falha ao enviar arquivo." });
        return;
      }
      setFiles((prev) => [json.data, ...prev]);
      notify({ type: "success", title: "Arquivo anexado com sucesso." });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/files/${id}`, { method: "DELETE" });
    if (res.ok) {
      setFiles((prev) => prev.filter((f) => f.id !== id));
      notify({ type: "info", title: "Arquivo removido." });
    }
  }

  function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return (
    <div className="rounded-xl border border-[#E7EAF0] bg-[#F8F9FB] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#172238]">
          <Paperclip className="h-3.5 w-3.5 text-[#6D4AFF]" />
          Anexos e documentos ({files.length})
        </div>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DCE1EA] bg-white px-2.5 py-1.5 text-xs font-medium text-[#172238] hover:bg-[#EDE9FE]/60">
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
          <span>{uploading ? "Enviando..." : "Anexar arquivo"}</span>
          <input
            type="file"
            className="hidden"
            onChange={handleUpload}
            disabled={uploading}
          />
        </label>
      </div>

      {loading ? (
        <p className="mt-2.5 text-xs text-[#6B768B]">Carregando anexos...</p>
      ) : files.length === 0 ? (
        <p className="mt-2 text-xs text-[#6B768B]">
          Nenhum arquivo anexado ainda (PDF, imagens, roteiros, contratos até 50 MB).
        </p>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {files.map((f) => (
            <li
              key={f.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-[#E7EAF0] bg-white px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-[#172238]">{f.file_name}</p>
                <p className="text-[11px] text-[#6B768B]">{formatSize(f.size_bytes)}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <a
                  href={`/api/files/${f.id}/download`}
                  className="rounded-lg p-1.5 text-[#4B5568] hover:bg-[#F4F5F7] hover:text-[#172238]"
                  title="Baixar arquivo"
                >
                  <Download className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => handleDelete(f.id)}
                  className="rounded-lg p-1.5 text-[#6B768B] hover:bg-rose-50 hover:text-rose-600"
                  title="Remover arquivo"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
