import React from "react";
import { requireAuthContext } from "@/lib/auth/session";
import { dbSelect } from "@/lib/db/adapter";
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
  const ctx = await requireAuthContext();

  const notifications = await dbSelect<NotificationRow>(ctx.userId, "notifications", {
    eq: { workspace_id: ctx.workspaceId, user_id: ctx.userId },
    orderBy: { column: "created_at", ascending: false },
    limit: 15,
  });

  return (
    <AppShell
      user={{
        displayName: ctx.profile.display_name,
        fullName: ctx.profile.full_name,
        email: ctx.email,
        workspaceName: ctx.workspaceName,
        onboardingCompleted: ctx.profile.onboarding_completed,
      }}
      notifications={notifications}
    >
      {children}
    </AppShell>
  );
}
