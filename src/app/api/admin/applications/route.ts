import { dbSelect } from "@/lib/db/adapter";
import { jsonOk, requireSuperAdminApiAuth } from "@/lib/http";

export async function GET() {
  const { ctx, errorResponse } = await requireSuperAdminApiAuth();
  if (errorResponse) return errorResponse;

  const applications = await dbSelect(ctx.userId, "creator_applications", {
    orderBy: { column: "created_at", ascending: false },
  });
  return jsonOk(applications);
}
