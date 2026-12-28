import { deleteAccountPermanent } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { removeWorkspaceFile } from "@/lib/storage/files";
import { jsonError, jsonOk, requireApiAuth } from "@/lib/http";

export async function DELETE(request: Request) {
  const { ctx, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const body = (await request.json().catch(() => ({}))) as {
    confirmation?: string;
  };

  if (body.confirmation !== "EXCLUIR MINHA CONTA") {
    return jsonError(
      'Para confirmar a exclusão definitiva, digite exatamente "EXCLUIR MINHA CONTA".',
      400
    );
  }

  try {
    // Remove arquivos físicos armazenados antes do cascade no banco
    const files = await dbSelect<{ storage_path: string }>(ctx.userId, "files", {
      eq: { workspace_id: ctx.workspaceId },
    });
    for (const f of files) {
      await removeWorkspaceFile(f.storage_path);
    }

    await deleteAccountPermanent(ctx.userId);
    return jsonOk({ deleted: true });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Erro ao excluir conta.",
      500
    );
  }
}
