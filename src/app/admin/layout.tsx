import React from "react";
import { requireSuperAdmin } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
import { AdminShell } from "@/components/layout/admin-shell";

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireSuperAdmin();

  const [applications, conversations, feedbacks] = await Promise.all([
    dbSelect<{ status: string }>(ctx.userId, "creator_applications"),
    dbSelect<{ unread_by_admin: number }>(ctx.userId, "conversations"),
    dbSelect<{ status: string }>(ctx.userId, "feedback"),
  ]);

  const pendingApprovals = applications.filter((a) =>
    ["pendente", "em_analise", "aguardando_informacoes"].includes(a.status)
  ).length;
  const unreadMessages = conversations.reduce(
    (acc, c) => acc + Number(c.unread_by_admin || 0),
    0
  );
  const openFeedbacks = feedbacks.filter((f) =>
    ["recebido", "em_analise"].includes(f.status)
  ).length;

  return (
    <AdminShell
      adminName={ctx.profile.display_name || ctx.profile.full_name}
      adminEmail={ctx.email}
      badges={{ pendingApprovals, unreadMessages, openFeedbacks }}
    >
      {children}
    </AdminShell>
  );
}
