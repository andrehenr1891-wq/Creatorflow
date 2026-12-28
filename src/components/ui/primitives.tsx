"use client";

import React from "react";
import { Loader2, X } from "lucide-react";

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "lavender" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A78BFA] focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer";

  const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary:
      "bg-[#172238] text-white hover:bg-[#223254] shadow-sm shadow-[#172238]/10",
    secondary:
      "bg-white text-[#172238] border border-[#E2E6EE] hover:bg-[#F8F9FB] hover:border-[#CFD6E3]",
    lavender:
      "bg-[#EDE9FE] text-[#172238] hover:bg-[#E2DAFC] border border-[#DDD6FE]",
    ghost: "text-[#4B5568] hover:bg-[#EDE9FE]/60 hover:text-[#172238]",
    danger:
      "bg-rose-600 text-white hover:bg-rose-700 shadow-sm shadow-rose-600/15",
  };

  const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
    sm: "h-8 px-3 text-xs",
    md: "h-10 px-4 text-sm",
    lg: "h-11 px-5 text-sm",
  };

  return (
    <button
      disabled={disabled || loading}
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[#E7EAF0] bg-white shadow-[0_1px_2px_rgba(23,34,56,0.03)]",
        className
      )}
    >
      {children}
    </div>
  );
}

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: "neutral" | "lavender" | "green" | "amber" | "rose" | "navy";
  className?: string;
  children: React.ReactNode;
}) {
  const tones = {
    neutral: "bg-[#F4F5F7] text-[#4A5568] border-[#E5E8EF]",
    lavender: "bg-[#EDE9FE] text-[#4C1D95] border-[#DDD6FE]",
    green: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
    amber: "bg-amber-50 text-amber-800 border-amber-200/80",
    rose: "bg-rose-50 text-rose-700 border-rose-200/80",
    navy: "bg-[#172238] text-white border-[#172238]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full rounded-xl border border-[#DCE1EA] bg-white px-3.5 py-2.5 text-sm text-[#172238] placeholder:text-[#8E98AB] transition focus:border-[#A78BFA] focus:outline-none focus:ring-2 focus:ring-[#EDE9FE]",
        className
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-xl border border-[#DCE1EA] bg-white px-3.5 py-2.5 text-sm text-[#172238] placeholder:text-[#8E98AB] transition focus:border-[#A78BFA] focus:outline-none focus:ring-2 focus:ring-[#EDE9FE]",
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "w-full rounded-xl border border-[#DCE1EA] bg-white px-3.5 py-2.5 text-sm text-[#172238] transition focus:border-[#A78BFA] focus:outline-none focus:ring-2 focus:ring-[#EDE9FE]",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Label({
  className,
  children,
  htmlFor,
}: {
  className?: string;
  children: React.ReactNode;
  htmlFor?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn("mb-1.5 block text-xs font-semibold text-[#334155]", className)}
    >
      {children}
    </label>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D6DCE8] bg-white/80 px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EDE9FE] text-[#172238]">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-[#172238]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#5C667A] leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#172238] sm:text-[26px]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-sm text-[#5C667A] leading-relaxed">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#172238]/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          "cf-animate-in max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl",
          maxWidth
        )}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#EDF0F4] bg-white/95 px-6 py-4 backdrop-blur">
          <div>
            <h2 className="text-lg font-bold text-[#172238]">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#5C667A]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[#64748B] hover:bg-[#F4F5F7] hover:text-[#172238]"
            aria-label="Fechar janela"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: "default" | "lavender" | "green";
}) {
  const iconBg =
    tone === "green"
      ? "bg-emerald-50 text-emerald-700"
      : tone === "lavender"
      ? "bg-[#EDE9FE] text-[#5B21B6]"
      : "bg-[#F4F5F7] text-[#172238]";

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#5C667A]">{label}</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-[#172238]">
            {value}
          </p>
          {hint && (
            <p className="mt-1 text-xs text-[#6B768B] leading-snug break-words">
              {hint}
            </p>
          )}
        </div>
        {icon && (
          <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", iconBg)}>
            {icon}
          </div>
        )}
      </div>
    </Card>
  );
}
