"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ShieldCheck } from "lucide-react";
import { signInSchema } from "@/lib/validation/schemas";
import type { z } from "zod";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

type FormValues = z.infer<typeof signInSchema>;

export default function LoginPage() {
  const router = useRouter();
  const { notify } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(signInSchema),
  });

  async function onSubmit(values: FormValues) {
    setServerError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const json = await res.json();
    if (!res.ok) {
      setServerError(json.error || "Não foi possível entrar.");
      return;
    }
    notify({ type: "success", title: "Bem-vinda de volta ao CreatorFlow!" });
    router.push(json.data.redirectTo || "/dashboard");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F5F7] px-4 py-12">
      <Link href="/" className="mb-8 flex items-center gap-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#172238] text-sm font-bold text-white">
          CF
        </div>
        <span className="text-xl font-bold tracking-tight text-[#172238]">
          CreatorFlow
        </span>
      </Link>

      <Card className="w-full max-w-md p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-[#172238]">Entrar no seu estúdio</h1>
        <p className="mt-1.5 text-sm text-[#5C667A]">
          Acesse suas ideias, calendário editorial, parcerias e assistente.
        </p>

        {serverError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <Label htmlFor="login-email">E-mail</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="voce@seudominio.com"
              {...register("email")}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="login-password">Senha</Label>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="Sua senha"
              {...register("password")}
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
            Entrar
          </Button>
        </form>

        <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-[#6B768B]">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span>Ambiente isolado com proteção RLS e LGPD</span>
        </div>

        <p className="mt-5 text-center text-sm text-[#5C667A]">
          Ainda não tem conta?{" "}
          <Link href="/cadastro" className="font-semibold text-[#172238] underline decoration-[#A78BFA] underline-offset-4">
            Criar conta gratuitamente
          </Link>
        </p>
      </Card>
    </div>
  );
}
