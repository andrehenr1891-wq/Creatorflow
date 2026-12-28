import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { isSupabaseConfigured } from "@/lib/db/env";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { ALLOWED_UPLOAD_MIME_TYPES, MAX_UPLOAD_BYTES } from "@/lib/domain/constants";

const LOCAL_STORAGE_ROOT = path.join(process.cwd(), ".local-storage");
const SUPABASE_BUCKET = "creatorflow-files";

export function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, "_");
  return base.slice(0, 120) || "arquivo";
}

export function validateFileUpload(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true } | { ok: false; error: string } {
  if (file.size <= 0) {
    return { ok: false, error: "O arquivo enviado está vazio." };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "O arquivo excede o limite máximo de 50 MB." };
  }
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(file.type)) {
    return {
      ok: false,
      error: "Tipo de arquivo não permitido. Envie imagens, PDF, textos, documentos, áudio ou vídeo.",
    };
  }
  return { ok: true };
}

export async function uploadWorkspaceFile(params: {
  workspaceId: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<{ storagePath: string }> {
  const safeName = sanitizeFileName(params.fileName);
  const uniqueId = crypto.randomUUID();
  const storagePath = `${params.workspaceId}/${uniqueId}-${safeName}`;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .upload(storagePath, params.buffer, {
        contentType: params.mimeType,
        upsert: false,
      });
    if (error) throw new Error(error.message);
    return { storagePath };
  }

  const fullPath = path.join(LOCAL_STORAGE_ROOT, storagePath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, params.buffer);
  return { storagePath };
}

export async function readWorkspaceFile(storagePath: string): Promise<Buffer> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .download(storagePath);
    if (error || !data) throw new Error(error?.message || "Arquivo não encontrado.");
    return Buffer.from(await data.arrayBuffer());
  }

  const normalized = path.normalize(storagePath);
  if (normalized.startsWith("..") || path.isAbsolute(normalized)) {
    throw new Error("Caminho de arquivo inválido.");
  }
  const fullPath = path.join(LOCAL_STORAGE_ROOT, normalized);
  return fs.readFile(fullPath);
}

export async function removeWorkspaceFile(storagePath: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.storage.from(SUPABASE_BUCKET).remove([storagePath]);
    return;
  }

  const normalized = path.normalize(storagePath);
  if (normalized.startsWith("..") || path.isAbsolute(normalized)) return;
  const fullPath = path.join(LOCAL_STORAGE_ROOT, normalized);
  await fs.unlink(fullPath).catch(() => undefined);
}
