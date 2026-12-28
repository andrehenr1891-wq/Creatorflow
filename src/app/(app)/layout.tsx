import React from "react";
import { requireApprovedCreator } from "@/lib/auth/session";
import { dbSelect, dbSelectOne } from "@/lib/db/adapter";
import { AppShell } from "@/components/layout/app-shell";

interface NotificationRow {
  [key: string]: unknown;
  id: string;
  type: string;
  title: string;
  body: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Gate obrigatório: bloqueia no servidor criadoras pendentes, em análise ou rejeitadas
  const ctx = await requireApprovedCreator();

  const [notifications, conversation] = await Promise.all([
    dbSelect<NotificationRow>(ctx.userId, "notifications", {
      eq: { workspace_id: ctx.workspaceId, user_id: ctx.userId },
      orderBy: { column: "created_at", ascending: false },
      limit: 15,
    }),
    dbSelectOne<{ unread_by_creator: number }>(ctx.userId, "conversations", {
      creator_user_id: ctx.userId,
    }),
  ]);

  return (
    <AppShell
      user={{
        displayName: ctx.profile.display_name,
        fullName: ctx.profile.full_name,
        email: ctx.email,
        workspaceName: ctx.workspaceName,
        onboardingCompleted: ctx.profile.onboarding_completed,
        isSuperAdmin: ctx.isSuperAdmin,
        planName: ctx.plan?.name || "CREATORFLOW PARCEIRA — GRATUITO",
      }}
      unreadChatCount={Number(conversation?.unread_by_creator || 0)}
      notifications={notifications}
    >
      {children}
    </AppShell>
  );
}
