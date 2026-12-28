"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Lightbulb,
  CalendarDays,
  Clapperboard,
  Inbox,
  Handshake,
  Megaphone,
  Wallet,
  Sparkles,
  Settings,
  ClipboardCheck,
  Bell,
  Menu,
  X,
  LogOut,
  CheckCheck,
  MessageSquareHeart,
  MessageCircle,
  Shield,
} from "lucide-react";
import { cn } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

interface AppShellProps {
  user: {
    displayName: string;
    fullName: string;
    email: string;
    workspaceName: string;
    onboardingCompleted: boolean;
    isSuperAdmin?: boolean;
    planName?: string;
  };
  unreadChatCount?: number;
  notifications: NotificationItem[];
  children: React.ReactNode;
}

const NAV_GROUPS = [
  {
    label: "Rotina & Criação",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/ideias", label: "Banco de Ideias", icon: Lightbulb },
      { href: "/calendario", label: "Calendário Editorial", icon: CalendarDays },
      { href: "/producao", label: "Produção", icon: Clapperboard },
    ],
  },
  {
    label: "Negócio & Parcerias",
    items: [
      { href: "/demandas", label: "Central de Demandas", icon: Inbox },
      { href: "/parcerias", label: "CRM de Parcerias", icon: Handshake },
      { href: "/publicacoes", label: "Divulgação", icon: Megaphone },
      { href: "/financeiro", label: "Financeiro", icon: Wallet },
    ],
  },
  {
    label: "Relacionamento & IA",
    items: [
      { href: "/chat", label: "Chat com Admin", icon: MessageCircle, badgeKey: "chat" as const },
      { href: "/feedback", label: "Feedbacks", icon: MessageSquareHeart },
      { href: "/assistente", label: "Assistente IA", icon: Sparkles },
      { href: "/private-business", label: "Private Business (18+)", icon: Shield },
      { href: "/piloto", label: "Área do Piloto", icon: ClipboardCheck },
      { href: "/configuracoes", label: "Configurações", icon: Settings },
    ],
  },
];

const MOBILE_TABS = [
  { href: "/dashboard", label: "Hoje", icon: LayoutDashboard },
  { href: "/ideias", label: "Ideias", icon: Lightbulb },
  { href: "/producao", label: "Produção", icon: Clapperboard },
  { href: "/chat", label: "Chat", icon: MessageCircle },
  { href: "/assistente", label: "IA", icon: Sparkles },
];

export function AppShell({
  user,
  unreadChatCount = 0,
  notifications: initialNotifications,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { notify } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState(initialNotifications);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    notify({ type: "info", title: "Sessão encerrada com segurança." });
    router.push("/login");
    router.refresh();
  }

  async function markAllRead() {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    if (res.ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    }
  }

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3" aria-label="Navegação principal">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#8C96A9]">
            {group.label}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-[#EDE9FE] text-[#172238] font-semibold"
                        : "text-[#4B5568] hover:bg-[#F4F5F7] hover:text-[#172238]"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-[18px] w-[18px] shrink-0",
                        active ? "text-[#6D4AFF]" : "text-[#7B869B]"
                      )}
                    />
                    <span className="truncate flex-1">{item.label}</span>
                    {"badgeKey" in item &&
                      item.badgeKey === "chat" &&
                      unreadChatCount > 0 && (
                        <span className="rounded-full bg-[#7C5CE6] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {unreadChatCount}
                        </span>
                      )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F5F7]">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E7EAF0] bg-white">
        <div className="flex h-16 items-center gap-2.5 border-b border-[#EDF0F4] px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#172238] text-white font-bold text-sm">
            CF
          </div>
          <div className="min-w-0">
            <p className="font-bold text-base tracking-tight text-[#172238] leading-none">
              CreatorFlow
            </p>
            <p className="mt-1 truncate text-[11px] text-[#6B768B]">
              {user.workspaceName}
            </p>
          </div>
        </div>

        {renderNavLinks()}

        <div className="border-t border-[#EDF0F4] p-3 space-y-2">
          {user.isSuperAdmin && (
            <Link
              href="/admin"
              className="flex items-center justify-center gap-2 rounded-xl bg-[#172238] px-3 py-2 text-xs font-semibold text-white hover:bg-[#223254]"
            >
              <Shield className="h-3.5 w-3.5 text-[#A78BFA]" />
              Painel Super Admin
            </Link>
          )}
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F8F9FB] px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#172238]">
                {user.displayName || user.fullName}
              </p>
              <p className="truncate text-[11px] text-[#6B768B]">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sair da conta"
              className="rounded-lg p-1.5 text-[#6B768B] hover:bg-white hover:text-[#172238]"
              aria-label="Sair da conta"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E7EAF0] bg-white/90 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl p-2 text-[#172238] hover:bg-[#F4F5F7] lg:hidden"
              aria-label="Abrir menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#172238] text-xs font-bold text-white">
                CF
              </div>
              <span className="font-bold text-sm text-[#172238]">CreatorFlow</span>
            </div>
            {!user.onboardingCompleted && (
              <Link
                href="/onboarding"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#EDE9FE] px-3 py-1 text-xs font-semibold text-[#4C1D95] hover:bg-[#E2DAFC]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Personalizar minha rotina (Onboarding)
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Notifications popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#E7EAF0] bg-white text-[#334155] hover:bg-[#F4F5F7]"
                aria-label="Notificações"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#7C5CE6] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="cf-animate-in absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-[#E7EAF0] bg-white p-4 shadow-xl shadow-[#172238]/10">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#172238]">Notificações</h3>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#6D4AFF] hover:underline"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Marcar todas como lidas
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#6B768B]">
                      Tudo em dia por aqui. Nenhuma notificação pendente.
                    </p>
                  ) : (
                    <ul className="max-h-72 space-y-2 overflow-y-auto">
                      {notifications.slice(0, 10).map((n) => (
                        <li key={n.id}>
                          <Link
                            href={n.link || "/dashboard"}
                            onClick={() => setNotifOpen(false)}
                            className={cn(
                              "block rounded-xl border p-3 transition",
                              n.is_read
                                ? "border-[#EDF0F4] bg-white hover:bg-[#F8F9FB]"
                                : "border-[#DDD6FE] bg-[#F8F6FF] hover:bg-[#EDE9FE]/60"
                            )}
                          >
                            <p className="text-xs font-semibold text-[#172238]">
                              {n.title}
                            </p>
                            {n.body && (
                              <p className="mt-0.5 text-xs text-[#5C667A] line-clamp-2">
                                {n.body}
                              </p>
                            )}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <Link
              href="/assistente"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#172238] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#223254]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#A78BFA]" />
              Assistente IA
            </Link>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-[#172238]/40 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-[#EDF0F4] px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#172238] text-xs font-bold text-white">
                  CF
                </div>
                <span className="font-bold text-[#172238]">CreatorFlow</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-[#5C667A]"
                aria-label="Fechar menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(() => setMobileMenuOpen(false))}
            <div className="border-t border-[#EDF0F4] p-4">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E2E6EE] py-2.5 text-sm font-medium text-[#172238] hover:bg-[#F4F5F7]"
              >
                <LogOut className="h-4 w-4" />
                Sair da conta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Navegação rápida mobile"
        className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-[#E7EAF0] bg-white/95 px-2 py-1.5 backdrop-blur lg:hidden"
      >
        {MOBILE_TABS.map((tab) => {
          const active = pathname === tab.href;
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-medium",
                active ? "text-[#172238] font-semibold" : "text-[#6B768B]"
              )}
            >
              <div
                className={cn(
                  "flex h-7 w-10 items-center justify-center rounded-full",
                  active ? "bg-[#EDE9FE] text-[#5B21B6]" : ""
                )}
              >
                <Icon className="h-4 w-4" />
              </div>
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
