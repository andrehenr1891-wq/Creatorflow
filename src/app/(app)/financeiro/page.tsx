import { requireAuthContext } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { FinanceClient } from "@/components/modules/finance-client";

export default async function FinanceiroPage() {
  const ctx = await requireAuthContext();

  const [transactions, partnerships] = await Promise.all([
    dbSelect<Record<string, unknown>>(ctx.userId, "financial_transactions", {
      eq: { workspace_id: ctx.workspaceId },
      orderBy: { column: "due_date", ascending: false },
    }),
    dbSelect<{ id: string; title: string; agreed_value: number | string; stage: string }>(
      ctx.userId,
      "partnerships",
      {
        eq: { workspace_id: ctx.workspaceId },
        orderBy: { column: "updated_at", ascending: false },
      }
    ),
  ]);

  return (
    <FinanceClient
      initialTransactions={transactions}
      partnerships={partnerships}
    />
  );
}
