"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  UserCheck,
  MessageCircle,
  MessageSquareHeart,
  Layers,
  BarChart3,
  Settings,
  Shield,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
} from "lucide-react";
import { cn } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface AdminShellProps {
  adminName: string;
  adminEmail: string;
  badges: {
    pendingApprovals: number;
    unreadMessages: number;
    openFeedbacks: number;
  };
  children: React.ReactNode;
}

const ADMIN_NAV = [
  { href: "/admin", label: "Visão geral", icon: LayoutDashboard, exact: true },
  { href: "/admin/criadoras", label: "Criadoras", icon: Users },
  {
    href: "/admin/aprovacoes",
    label: "Aprovações",
    icon: UserCheck,
    badgeKey: "pendingApprovals" as const,
  },
  {
    href: "/admin/chat",
    label: "Chat",
    icon: MessageCircle,
    badgeKey: "unreadMessages" as const,
  },
  {
    href: "/admin/feedbacks",
    label: "Feedbacks",
    icon: MessageSquareHeart,
    badgeKey: "openFeedbacks" as const,
  },
  { href: "/admin/planos", label: "Planos & Founders", icon: Layers },
  { href: "/admin/indicadores", label: "Indicadores", icon: BarChart3 },
  { href: "/admin/configuracoes", label: "Configurações", icon: Settings },
];

export function AdminShell({
  adminName,
  adminEmail,
  badges,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { notify } = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    notify({ type: "info", title: "Sessão administrativa encerrada." });
    router.push("/login");
    router.refresh();
  }

  const renderLinks = (onNavigate?: () => void) => (
    <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Menu Super Admin">
      {ADMIN_NAV.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        const count = item.badgeKey ? badges[item.badgeKey] : 0;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-[#A78BFA]/20 text-white font-semibold"
                : "text-[#CBD5E1] hover:bg-white/5 hover:text-white"
            )}
          >
            <Icon
              className={cn(
                "h-[18px] w-[18px] shrink-0",
                active ? "text-[#A78BFA]" : "text-[#94A3B8]"
              )}
            />
            <span className="truncate flex-1">{item.label}</span>
            {count > 0 && (
              <span className="rounded-full bg-[#A78BFA] px-2 py-0.5 text-[10px] font-bold text-[#172238]">
                {count}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F5F7]">
      {/* Distinct Deep Navy Sidebar for Super Admin */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#172238] text-white">
        <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#A78BFA] text-[#172238] font-bold">
            <Shield className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-sm tracking-tight leading-none">
              CreatorFlow Admin
            </p>
            <p className="mt-1 text-[11px] text-[#A78BFA]">Super Admin SaaS</p>
          </div>
        </div>

        {renderLinks()}

        <div className="border-t border-white/10 p-3 space-y-2">
          <Link
            href="/dashboard"
            className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/15"
          >
            <span>Abrir visão Criadora</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#A78BFA]" />
          </Link>
          <div className="flex items-center justify-between gap-2 rounded-xl bg-black/20 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{adminName}</p>
              <p className="truncate text-[11px] text-[#94A3B8]">{adminEmail}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/10 hover:text-white"
              aria-label="Sair"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E5E8EF] bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl p-2 text-[#172238] hover:bg-[#F4F5F7] lg:hidden"
              aria-label="Abrir menu administrativo"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[#172238] px-2.5 py-0.5 text-[11px] font-semibold text-[#A78BFA]">
                SUPER ADMIN
              </span>
              <span className="hidden sm:inline text-xs text-[#5C667A]">
                Governança, Programa Founders e Relacionamento Direto
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/admin/aprovacoes"
              className="rounded-xl border border-[#E2E6EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#172238] hover:bg-[#F8F9FB]"
            >
              Aprovações ({badges.pendingApprovals})
            </Link>
            <Link
              href="/admin/chat"
              className="rounded-xl bg-[#172238] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#223254]"
            >
              Chat ({badges.unreadMessages})
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-[#172238]/50 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="flex h-full w-72 max-w-[85vw] flex-col bg-[#172238] text-white">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
              <span className="font-bold text-sm">CreatorFlow Admin</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-[#CBD5E1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderLinks(() => setMobileOpen(false))}
            <div className="border-t border-white/10 p-4">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 py-2.5 text-xs font-semibold text-white"
              >
                <LogOut className="h-4 w-4" />
                Sair
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
