import { describe, expect, it } from "vitest";
import {
  buildSystemPrompt,
  findAvoidedWords,
  runContextualAssistant,
  type WorkspaceAiContext,
} from "@/lib/ai/assistant";
import { AI_ACTIONS } from "@/lib/domain/constants";

const sampleContext: WorkspaceAiContext = {
  creatorName: "Camila",
  niche: "Organização Criativa",
  platforms: ["instagram", "tiktok"],
  weeklyTarget: 4,
  categories: ["Bastidores", "Educativo", "Publi"],
  communicationProfile: {
    tone_of_voice: "Acolhedor e direto",
    writing_style: "Frases curtas, tom de conversa",
    habitual_expressions: ["Bora descomplicar"],
    communication_preferences: "Sem promessas exageradas",
    preferred_words: ["leveza", "prática"],
    avoided_words: ["hack", "mindset"],
    audience_relationship_style: "Próximo como uma amiga",
    approved_examples: [
      {
        title: "Legenda aprovada",
        text: "Bora descomplicar sua semana sem precisar de 10 aplicativos diferentes.",
      },
    ],
    ai_enabled: true,
  },
  ideas: [{ title: "Como gravo em lote", platform: "instagram", status: "ready", category: "Bastidores" }],
  contentItems: [
    {
      title: "Reels rotina real",
      status: "roteiro",
      primary_platform: "instagram",
      due_date: "2020-01-10",
    },
  ],
  tasks: [
    { title: "Finalizar roteiro da semana", status: "pendente", priority: "alta", due_date: "2020-01-05" },
  ],
  demands: [
    {
      title: "Proposta Marca Aurora",
      contact_name: "Juliana",
      category: "publicidade",
      priority: "urgente",
      status: "recebida",
      due_date: "2026-12-30",
    },
  ],
  published: [
    { title: "Meu setup simples de gravação", platform: "instagram", published_at: "2026-12-20T18:00:00Z" },
  ],
  financialPending: [
    { description: "Publi Marca Solar", amount: 2500, due_date: "2020-01-01", status: "atrasado" },
  ],
};

describe("Assistente Inteligente Contextualizada", () => {
  it("inclui perfil de comunicação e proibição de ações automáticas no prompt de sistema", () => {
    const prompt = buildSystemPrompt(sampleContext);
    expect(prompt).toContain("Acolhedor e direto");
    expect(prompt).toContain("Bora descomplicar");
    expect(prompt).toContain("PALAVRAS PROIBIDAS (NUNCA USE): hack, mindset");
    expect(prompt).toContain("Nunca envie mensagens, publique conteúdos");
  });

  it("detecta palavras que a criadora prefere evitar na revisão de texto", async () => {
    expect(findAvoidedWords("Esse hack muda seu mindset", ["hack", "mindset"])).toEqual([
      "hack",
      "mindset",
    ]);

    const res = await runContextualAssistant({
      action: "revisao_texto",
      promptInput: "Hoje vou te mostrar um hack incrível de mindset criativo.",
      context: sampleContext,
    });
    expect(res.output).toContain("hack, mindset");
  });

  it("executa todas as 10 ações contextualizadas com dados reais do workspace", async () => {
    for (const action of AI_ACTIONS) {
      const result = await runContextualAssistant({
        action: action.key,
        promptInput: "Preciso organizar meus conteúdos desta semana",
        context: sampleContext,
      });
      expect(result.output.length).toBeGreaterThan(40);
      expect(result.contextSummary).toContain("Organização Criativa");
    }
  });

  it("identifica atrasos reais em tarefas, conteúdos e financeiro", async () => {
    const result = await runContextualAssistant({
      action: "identificacao_atrasos",
      promptInput: "Verificar atrasos",
      context: sampleContext,
    });
    expect(result.output).toContain("Finalizar roteiro da semana");
    expect(result.output).toContain("Reels rotina real");
    expect(result.output).toContain("Publi Marca Solar");
  });
});
