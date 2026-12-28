import { describe, expect, it } from "vitest";
import {
  signUpSchema,
  ideaSchema,
  contentItemSchema,
  demandSchema,
  financialTransactionSchema,
  communicationProfileSchema,
  socialAccountSchema,
} from "@/lib/validation/schemas";
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
} from "@/lib/auth/session";
import { sanitizeFileName, validateFileUpload } from "@/lib/storage/files";

describe("Validação Zod e Segurança de Entrada", () => {
  it("exige consentimento LGPD e senha forte no cadastro", () => {
    const fail = signUpSchema.safeParse({
      fullName: "Ana Criadora",
      email: "ana@exemplo.com",
      password: "123",
      acceptLgpd: false,
    });
    expect(fail.success).toBe(false);

    const ok = signUpSchema.safeParse({
      fullName: "Ana Criadora",
      email: "ana@exemplo.com",
      password: "SenhaForte123!",
      acceptLgpd: true,
    });
    expect(ok.success).toBe(true);
  });

  it("valida ideias, conteúdos multiplataforma, demandas e transações", () => {
    expect(
      ideaSchema.safeParse({
        title: "Rotina real de gravação",
        platform: "instagram",
        references_links: [{ label: "Ref", url: "https://example.com/ref" }],
      }).success
    ).toBe(true);

    expect(
      ideaSchema.safeParse({
        title: "Link malicioso",
        references_links: [{ label: "Bad", url: "not-a-url" }],
      }).success
    ).toBe(false);

    expect(
      contentItemSchema.safeParse({
        title: "Reels de bastidores",
        primary_platform: "instagram",
        platforms: ["instagram", "tiktok"],
        status: "roteiro",
      }).success
    ).toBe(true);

    expect(
      demandSchema.safeParse({
        title: "Campanha Outono",
        contact_name: "Agência Nova",
        category: "publicidade",
        priority: "alta",
      }).success
    ).toBe(true);

    expect(
      financialTransactionSchema.safeParse({
        type: "receita",
        category: "Publicidade / Publi",
        description: "Publi Marca X",
        amount: -50,
        due_date: "2026-12-30",
      }).success
    ).toBe(false);

    expect(
      communicationProfileSchema.safeParse({
        tone_of_voice: "Leve e sincero",
        writing_style: "Frases diretas",
        avoided_words: ["hack", "mindset"],
      }).success
    ).toBe(true);

    expect(
      socialAccountSchema.safeParse({
        platform: "instagram",
        handle: "@criadora",
        profile_url: "https://instagram.com/criadora",
        followers_count: 15000,
      }).success
    ).toBe(true);
  });

  it("gera hash scrypt seguro e detecta adulteração de cookie HMAC", () => {
    const hash = hashPassword("MinhaSenhaSuperSegura!2026");
    expect(verifyPassword("MinhaSenhaSuperSegura!2026", hash)).toBe(true);
    expect(verifyPassword("OutraSenha", hash)).toBe(false);

    const token = signSessionToken({
      sub: "11111111-1111-4111-8111-111111111111",
      email: "teste@creatorflow.app",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    expect(verifySessionToken(token)?.email).toBe("teste@creatorflow.app");

    const tampered = `${token.slice(0, -3)}xyz`;
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it("bloqueia uploads perigosos e sanitiza nomes de arquivo", () => {
    expect(sanitizeFileName("../../etc/passwd")).toBe("passwd");
    expect(
      validateFileUpload({
        name: "script.exe",
        type: "application/x-msdownload",
        size: 1024,
      }).ok
    ).toBe(false);
    expect(
      validateFileUpload({
        name: "contrato.pdf",
        type: "application/pdf",
        size: 1024 * 500,
      }).ok
    ).toBe(true);
  });
});
