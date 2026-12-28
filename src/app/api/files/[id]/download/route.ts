import { NextResponse } from "next/server";
import { dbSelectOne } from "@/lib/db/adapter";
import { jsonError, requireApiAuth } from "@/lib/http";
import { readWorkspaceFile } from "@/lib/storage/files";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const file = await dbSelectOne<{
    id: string;
    file_name: string;
    mime_type: string;
    storage_path: string;
  }>(ctx.userId, "files", { id, workspace_id: ctx.workspaceId });

  if (!file) {
    return jsonError("Arquivo não encontrado.", 404);
  }

  try {
    const buffer = await readWorkspaceFile(file.storage_path);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": file.mime_type || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(file.file_name)}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return jsonError("Não foi possível ler o arquivo armazenado.", 404);
  }
}
