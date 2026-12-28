"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signUpSchema } from "@/lib/validation/schemas";
import type { z } from "zod";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

type FormValues = z.infer<typeof signUpSchema>;

export default function CadastroPage() {
  const router = useRouter();
  const { notify } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { acceptLgpd: false },
  });

  async function onSubmit(values: FormValues) {
    setServerError(null);
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const json = await res.json();
    if (!res.ok) {
      setServerError(json.error || "Não foi possível criar sua conta.");
      return;
    }
    notify({
      type: "success",
      title: "Conta criada com sucesso!",
      description: "Vamos configurar rapidamente o seu ambiente.",
    });
    router.push(json.data.redirectTo || "/onboarding");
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
        <h1 className="text-2xl font-bold text-[#172238]">Criar sua conta</h1>
        <p className="mt-1.5 text-sm text-[#5C667A]">
          Comece seu espaço criativo organizado. Você poderá exportar ou excluir seus dados quando quiser.
        </p>

        {serverError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <Label htmlFor="signup-name">Seu nome</Label>
            <Input
              id="signup-name"
              type="text"
              autoComplete="name"
              placeholder="Como você prefere ser chamada"
              {...register("fullName")}
            />
            {errors.fullName && (
              <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="signup-email">E-mail</Label>
            <Input
              id="signup-email"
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
            <Label htmlFor="signup-password">Senha (mínimo 8 caracteres)</Label>
            <Input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              placeholder="Crie uma senha forte"
              {...register("password")}
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>

          <label className="flex items-start gap-2.5 rounded-xl bg-[#F8F9FB] p-3 text-xs text-[#4B5568] cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#172238]"
              {...register("acceptLgpd")}
            />
            <span>
              Concordo com o tratamento dos meus dados apenas para operar meu estúdio no
              CreatorFlow, conforme a LGPD. O uso de dados pela Assistente IA só ocorre
              mediante consentimento explícito adicional.
            </span>
          </label>
          {errors.acceptLgpd && (
            <p className="text-xs text-rose-600">{errors.acceptLgpd.message}</p>
          )}

          <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
            Criar minha conta
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-[#5C667A]">
          Já possui conta?{" "}
          <Link href="/login" className="font-semibold text-[#172238] underline decoration-[#A78BFA] underline-offset-4">
            Entrar
          </Link>
        </p>
      </Card>
    </div>
  );
}
