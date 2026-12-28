import { getAuthContext } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError("Não autenticado.", 401);
  return jsonOk(ctx);
}
