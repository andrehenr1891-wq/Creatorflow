"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { PLATFORMS } from "@/lib/domain/constants";
import {
  Button,
  Card,
  Input,
  Label,
  Select,
  Textarea,
  cn,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

const CONTENT_TYPE_OPTIONS = [
  "Educativo / Tutoriais",
  "Lifestyle & Rotina",
  "Bastidores",
  "UGC para Marcas",
  "Beleza & Moda",
  "Entretenimento",
  "Negócios & Finanças",
  "Tecnologia",
  "Culinária / Saúde",
];

const FOLLOWERS_OPTIONS = [
  "",
  "Até 5 mil seguidores",
  "5 mil a 20 mil seguidores",
  "20 mil a 50 mil seguidores",
  "50 mil a 150 mil seguidores",
  "150 mil a 500 mil seguidores",
  "Acima de 500 mil seguidores",
];

export default function CadastroPage() {
  const router = useRouter();
  const { notify } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [fullName, setFullName] = useState("");
  const [professionalName, setProfessionalName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [contentTypes, setContentTypes] = useState<string[]>([]);
  const [platforms, setPlatforms] = useState<string[]>(["instagram"]);
  const [profileLinks, setProfileLinks] = useState<
    Array<{ platform: string; url: string }>
  >([{ platform: "instagram", url: "" }]);
  const [followersEstimate, setFollowersEstimate] = useState("");
  const [mainChallenges, setMainChallenges] = useState("");
  const [platformGoals, setPlatformGoals] = useState("");
  const [acceptLgpd, setAcceptLgpd] = useState(false);

  function toggleValue(list: string[], value: string, setter: (v: string[]) => void) {
    if (list.includes(value)) setter(list.filter((i) => i !== value));
    else setter([...list, value]);
  }

  function updateLink(idx: number, field: "platform" | "url", value: string) {
    setProfileLinks((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  }

  function addLinkRow() {
    if (profileLinks.length >= 6) return;
    setProfileLinks((prev) => [...prev, { platform: "tiktok", url: "" }]);
  }

  function removeLinkRow(idx: number) {
    setProfileLinks((prev) => prev.filter((_, i) => i !== idx));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);

    if (!acceptLgpd) {
      setServerError("Aceite os termos de uso e política de privacidade para enviar sua solicitação.");
      return;
    }

    const validLinks = profileLinks
      .map((l) => ({ platform: l.platform, url: l.url.trim() }))
      .filter((l) => l.url.length > 0);

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          professionalName: professionalName || fullName,
          email,
          password,
          contentTypes,
          platforms,
          profileLinks: validLinks,
          followersEstimate,
          mainChallenges,
          platformGoals,
          acceptLgpd,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setServerError(json.error || "Não foi possível enviar sua solicitação.");
        return;
      }

      notify({
        type: "success",
        title: json.data.isSuperAdmin
          ? "Conta Super Admin criada!"
          : "Solicitação de cadastro enviada!",
        description: json.data.isSuperAdmin
          ? "Redirecionando para o painel administrativo."
          : "Nossa equipe vai analisar seu perfil e liberar seu plano gratuito de parceria.",
      });
      router.push(json.data.redirectTo || "/aguardando-aprovacao");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F5F7] px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#172238] text-sm font-bold text-white">
              CF
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight text-[#172238] leading-none">
                CreatorFlow
              </p>
              <p className="mt-0.5 text-xs text-[#6B768B]">
                Programa Criadoras Parceiras — Gratuito
              </p>
            </div>
          </Link>
          <Link
            href="/login"
            className="text-xs font-semibold text-[#172238] underline decoration-[#A78BFA] underline-offset-4"
          >
            Já tenho conta
          </Link>
        </div>

        <Card className="p-6 sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDE9FE] px-3 py-1 text-xs font-semibold text-[#4C1D95]">
            Acesso mediante aprovação administrativa
          </span>
          <h1 className="mt-3 text-2xl font-bold text-[#172238]">
            Solicitar entrada no CreatorFlow
          </h1>
          <p className="mt-1.5 text-sm text-[#5C667A] leading-relaxed">
            Criadoras aprovadas recebem acesso gratuito ao plano{" "}
            <strong className="text-[#172238]">CREATORFLOW PARCEIRA — GRATUITO</strong>,
            módulos completos e canal direto de chat com a administração.
          </p>

          {serverError && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {serverError}
            </div>
          )}

          <form onSubmit={onSubmit} className="mt-6 space-y-5">
            {/* Dados de conta */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="signup-name">Nome completo *</Label>
                <Input
                  id="signup-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Seu nome completo"
                />
              </div>
              <div>
                <Label htmlFor="signup-prof">Nome profissional / artístico</Label>
                <Input
                  id="signup-prof"
                  value={professionalName}
                  onChange={(e) => setProfessionalName(e.target.value)}
                  placeholder="Como o público te conhece"
                />
              </div>
              <div>
                <Label htmlFor="signup-email">E-mail *</Label>
                <Input
                  id="signup-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@seudominio.com"
                />
              </div>
              <div>
                <Label htmlFor="signup-password">Senha (mín. 8 caracteres) *</Label>
                <Input
                  id="signup-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Crie uma senha forte"
                />
              </div>
            </div>

            {/* Tipo de conteúdo */}
            <div>
              <Label>Tipo de conteúdo que você produz</Label>
              <div className="flex flex-wrap gap-2">
                {CONTENT_TYPE_OPTIONS.map((ct) => {
                  const selected = contentTypes.includes(ct);
                  return (
                    <button
                      key={ct}
                      type="button"
                      onClick={() => toggleValue(contentTypes, ct, setContentTypes)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition cursor-pointer",
                        selected
                          ? "border-[#172238] bg-[#172238] text-white"
                          : "border-[#DCE1EA] bg-white text-[#4B5568] hover:bg-[#F4F5F7]"
                      )}
                    >
                      {ct}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Redes sociais utilizadas */}
            <div>
              <Label>Redes sociais utilizadas</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {PLATFORMS.slice(0, 9).map((p) => {
                  const selected = platforms.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleValue(platforms, p.id, setPlatforms)}
                      className={cn(
                        "flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer",
                        selected
                          ? "border-[#A78BFA] bg-[#EDE9FE] text-[#172238]"
                          : "border-[#E2E6EE] bg-white text-[#4B5568]"
                      )}
                    >
                      <span>{p.label}</span>
                      {selected && <Check className="h-3.5 w-3.5 text-[#6D4AFF]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Links públicos + Seguidores */}
            <div className="rounded-xl border border-[#E7EAF0] bg-[#FAFBFD] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <Label className="mb-0">Links dos perfis públicos (nunca pedimos senhas)</Label>
                <button
                  type="button"
                  onClick={addLinkRow}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#6D4AFF] hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar perfil
                </button>
              </div>
              {profileLinks.map((row, idx) => (
                <div key={idx} className="flex flex-col gap-2 sm:flex-row">
                  <Select
                    value={row.platform}
                    onChange={(e) => updateLink(idx, "platform", e.target.value)}
                    className="sm:w-40"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </Select>
                  <Input
                    value={row.url}
                    onChange={(e) => updateLink(idx, "url", e.target.value)}
                    placeholder="https://instagram.com/seu.perfil"
                  />
                  {profileLinks.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeLinkRow(idx)}
                      className="rounded-lg p-2 text-[#6B768B] hover:text-rose-600 self-end sm:self-center"
                      aria-label="Remover link"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}

              <div className="pt-1">
                <Label htmlFor="signup-followers">
                  Quantidade aproximada de seguidores (opcional)
                </Label>
                <Select
                  id="signup-followers"
                  value={followersEstimate}
                  onChange={(e) => setFollowersEstimate(e.target.value)}
                >
                  {FOLLOWERS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt || "Prefiro não informar agora"}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {/* Dificuldades e objetivos */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="signup-challenges">Principais dificuldades profissionais</Label>
                <Textarea
                  id="signup-challenges"
                  rows={3}
                  value={mainChallenges}
                  onChange={(e) => setMainChallenges(e.target.value)}
                  placeholder="Ex.: Organizar ideias, acompanhar prazos de gravação, negociar parcerias..."
                />
              </div>
              <div>
                <Label htmlFor="signup-goals">Objetivos com a plataforma</Label>
                <Textarea
                  id="signup-goals"
                  rows={3}
                  value={platformGoals}
                  onChange={(e) => setPlatformGoals(e.target.value)}
                  placeholder="Ex.: Ganhar constância, profissionalizar o comercial, economizar tempo..."
                />
              </div>
            </div>

            {/* Termos & LGPD */}
            <label className="flex items-start gap-2.5 rounded-xl bg-[#F8F9FB] p-3.5 text-xs text-[#4B5568] cursor-pointer">
              <input
                type="checkbox"
                checked={acceptLgpd}
                onChange={(e) => setAcceptLgpd(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#172238]"
              />
              <span>
                Li e aceito os Termos de Uso e a Política de Privacidade (LGPD). Estou ciente
                de que minha solicitação passará por análise da administração antes da liberação
                dos módulos operacionais e do plano gratuito de parceria.
              </span>
            </label>

            <Button type="submit" loading={submitting} className="w-full" size="lg">
              Enviar solicitação de cadastro
            </Button>

            <div className="flex items-center justify-center gap-1.5 text-xs text-[#6B768B]">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Sem cartão de crédito • Sem cobrança automática • 100% LGPD</span>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
