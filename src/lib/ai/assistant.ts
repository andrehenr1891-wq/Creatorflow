import {
  AI_ACTIONS,
  type AiActionKey,
  formatDateBR,
  getPlatformLabel,
  getProductionStageLabel,
} from "@/lib/domain/constants";

export interface CommunicationProfileData {
  tone_of_voice: string;
  writing_style: string;
  habitual_expressions: string[];
  communication_preferences: string;
  preferred_words: string[];
  avoided_words: string[];
  audience_relationship_style: string;
  approved_examples: Array<{ title: string; text: string; platform?: string }>;
  ai_enabled: boolean;
}

export interface WorkspaceAiContext {
  creatorName: string;
  niche: string;
  platforms: string[];
  weeklyTarget: number;
  categories: string[];
  communicationProfile: CommunicationProfileData;
  ideas: Array<{ title: string; platform: string; status: string; category: string }>;
  contentItems: Array<{ title: string; status: string; primary_platform: string; due_date: string | null }>;
  tasks: Array<{ title: string; status: string; priority: string; due_date: string | null }>;
  demands: Array<{ title: string; contact_name: string; category: string; priority: string; status: string; due_date: string | null }>;
  published: Array<{ title: string; platform: string; published_at: string }>;
  financialPending: Array<{ description: string; amount: number | string; due_date: string; status: string }>;
}

export interface AiGenerationResult {
  output: string;
  contextSummary: string;
  engine: "external_llm" | "local_contextual";
  detectedAvoidedWords: string[];
}

export function findAvoidedWords(text: string, avoidedWords: string[]): string[] {
  if (!avoidedWords.length) return [];
  const lower = text.toLowerCase();
  return avoidedWords.filter((w) => {
    const clean = w.trim().toLowerCase();
    return clean.length > 0 && lower.includes(clean);
  });
}

export function stripAvoidedWordsNotice(
  text: string,
  avoidedWords: string[]
): { cleaned: string; found: string[] } {
  const found = findAvoidedWords(text, avoidedWords);
  return { cleaned: text, found };
}

export function buildSystemPrompt(ctx: WorkspaceAiContext): string {
  const cp = ctx.communicationProfile;
  return [
    "Você é a Assistente Inteligente do CreatorFlow, dedicada a apoiar uma criadora de conteúdo em português do Brasil.",
    "REGRAS INEGOCIÁVEIS:",
    "1. Nunca substitua a personalidade, criatividade ou autonomia da criadora.",
    "2. Nunca envie mensagens, publique conteúdos, aceite propostas ou assuma compromissos automaticamente. Sempre entregue apenas rascunhos/sugestões para revisão humana.",
    "3. Respeite rigorosamente o Perfil de Comunicação da criadora abaixo:",
    `   - Tom de voz: ${cp.tone_of_voice}`,
    `   - Estilo de escrita: ${cp.writing_style}`,
    `   - Relacionamento com o público: ${cp.audience_relationship_style}`,
    cp.habitual_expressions.length
      ? `   - Expressões habituais: ${cp.habitual_expressions.join(", ")}`
      : "",
    cp.preferred_words.length
      ? `   - Palavras preferidas: ${cp.preferred_words.join(", ")}`
      : "",
    cp.avoided_words.length
      ? `   - PALAVRAS PROIBIDAS (NUNCA USE): ${cp.avoided_words.join(", ")}`
      : "",
    cp.communication_preferences
      ? `   - Preferências adicionais: ${cp.communication_preferences}`
      : "",
    cp.approved_examples.length
      ? `   - Exemplos de textos aprovados pela criadora:\n${cp.approved_examples
          .slice(0, 3)
          .map((e) => `     • ${e.title}: "${e.text.slice(0, 300)}"`)
          .join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildContextSummary(ctx: WorkspaceAiContext): string {
  const today = new Date().toISOString().slice(0, 10);
  const openTasks = ctx.tasks.filter((t) => t.status !== "concluida" && t.status !== "cancelada");
  const lateTasks = openTasks.filter((t) => t.due_date && t.due_date < today);
  const openDemands = ctx.demands.filter(
    (d) => !["concluida", "recusada", "arquivada"].includes(d.status)
  );
  return `Nicho: ${ctx.niche || "geral"} | Redes: ${ctx.platforms.map(getPlatformLabel).join(", ")} | Meta: ${ctx.weeklyTarget}/semana | Ideias: ${ctx.ideas.length} | Em produção: ${ctx.contentItems.filter((c) => c.status !== "publicado").length} | Tarefas abertas: ${openTasks.length} (${lateTasks.length} atrasadas) | Demandas abertas: ${openDemands.length}`;
}

function generateLocalContextualResponse(
  action: AiActionKey,
  promptInput: string,
  ctx: WorkspaceAiContext
): string {
  const cp = ctx.communicationProfile;
  const today = new Date().toISOString().slice(0, 10);
  const greeting = cp.habitual_expressions[0]
    ? `${cp.habitual_expressions[0]}! `
    : `Oi, ${ctx.creatorName}! `;
  const platformsLabel = ctx.platforms.map(getPlatformLabel).join(", ") || "Instagram";
  const openTasks = ctx.tasks.filter((t) => t.status !== "concluida" && t.status !== "cancelada");
  const lateTasks = openTasks.filter((t) => t.due_date && t.due_date < today);
  const inProd = ctx.contentItems.filter((c) => c.status !== "publicado");
  const lateContent = inProd.filter((c) => c.due_date && c.due_date < today);
  const openDemands = ctx.demands.filter(
    (d) => !["concluida", "recusada", "arquivada"].includes(d.status)
  );
  const preferredHint = cp.preferred_words.length
    ? `\n*Vocabulário incorporado do seu perfil:* ${cp.preferred_words.slice(0, 5).join(", ")}.`
    : "";
  const avoidedHint = cp.avoided_words.length
    ? `\n*Palavras evitadas respeitadas:* ${cp.avoided_words.join(", ")}.`
    : "";

  switch (action) {
    case "sugestao_ideias": {
      const cats = ctx.categories.slice(0, 4);
      return [
        `${greeting}Preparei 4 sugestões alinhadas ao seu pedido ("${promptInput}"), ao nicho **${ctx.niche || "criação de conteúdo"}** e ao seu tom **${cp.tone_of_voice}**:`,
        "",
        `1. **Bastidores reais (${cats[0] || "Bastidores"})** — Mostre o antes e depois de como você tira um projeto do papel para ${platformsLabel}, destacando um aprendizado prático.`,
        `2. **Guia direto ao ponto (${cats[1] || "Educativo"})** — Responda à dúvida mais frequente da sua audiência sobre "${promptInput.slice(0, 60)}" em 3 passos simples.`,
        `3. **Mito vs. Realidade (${cats[2] || "Opinião"})** — Traga seu ponto de vista autêntico sobre algo que todo mundo fala no seu nicho, mantendo sua linguagem próxima.`,
        `4. **Checklist salvável (${cats[3] || "Tendências"})** — Carrossel curto ou vídeo de 40s com resumo prático para o público salvar e aplicar hoje.`,
        preferredHint,
        avoidedHint,
        "",
        "> *Sugestão para revisão:* se gostar de alguma ideia, salve no Banco de Ideias e ajuste com suas próprias palavras.",
      ]
        .filter((l) => l !== "")
        .join("\n");
    }

    case "planejamento_semanal": {
      const nextContents = inProd.slice(0, Math.max(ctx.weeklyTarget, 3));
      const list =
        nextContents.length > 0
          ? nextContents
              .map(
                (c, i) =>
                  `- **Bloco ${i + 1}:** ${c.title} (${getPlatformLabel(c.primary_platform)} · etapa atual: ${getProductionStageLabel(c.status)}${c.due_date ? ` · prazo ${formatDateBR(c.due_date)}` : ""})`
              )
              .join("\n")
          : "- Você ainda não tem conteúdos ativos em produção. Sugiro converter 2 ideias do Banco de Ideias para iniciar a semana.";

      return [
        `${greeting}Aqui está uma proposta de planejamento semanal respeitando sua meta de **${ctx.weeklyTarget} conteúdo(s)/semana** em ${platformsLabel}:`,
        "",
        "### Foco de produção da semana",
        list,
        "",
        "### Ritmo sugerido (sem sobrecarga)",
        "- **Segunda:** Revisar demandas abertas e fechar roteiros da semana.",
        "- **Terça / Quarta:** Bloco de gravação em lote para reduzir troca de contexto.",
        "- **Quinta:** Edição, revisão de legendas e agendamento no Calendário Editorial.",
        "- **Sexta:** Follow-up de parcerias, métricas manuais e captura de novas ideias.",
        "",
        `Contexto considerado: ${promptInput}`,
      ].join("\n");
    }

    case "organizacao_tarefas": {
      const sorted = [...openTasks].sort((a, b) => {
        const order: Record<string, number> = { urgente: 0, alta: 1, media: 2, baixa: 3 };
        return (order[a.priority] ?? 2) - (order[b.priority] ?? 2);
      });
      const lines =
        sorted.length > 0
          ? sorted
              .slice(0, 8)
              .map(
                (t, i) =>
                  `${i + 1}. **[${t.priority.toUpperCase()}]** ${t.title}${t.due_date ? ` (prazo: ${formatDateBR(t.due_date)})` : ""}`
              )
              .join("\n")
          : "Nenhuma tarefa pendente encontrada no momento. Aproveite para revisar seu calendário ou descansar a mente criativa!";

      return [
        `${greeting}Organizei suas **${openTasks.length} tarefa(s) pendente(s)** por prioridade e prazo:`,
        "",
        lines,
        "",
        lateTasks.length > 0
          ? `⚠️ Atenção: há **${lateTasks.length} tarefa(s) atrasada(s)**. Escolha no máximo 2 para resolver hoje e reagende as demais com calma.`
          : "✅ Ótima notícia: nenhuma tarefa está atrasada hoje.",
      ].join("\n");
    }

    case "geracao_roteiro": {
      const refWord = cp.preferred_words[0] ? ` (usando seu toque de "${cp.preferred_words[0]}")` : "";
      return [
        `### Rascunho de Roteiro — Tom: ${cp.tone_of_voice}${refWord}`,
        `**Tema solicitado:** ${promptInput}`,
        "",
        "**1. Gancho (0–3s):**",
        `${greeting}Deixa eu te contar o que realmente mudou na minha rotina quando parei de complicar esse assunto...`,
        "",
        "**2. Contexto rápido (3–15s):**",
        "Mostre uma cena real de bastidores ou um exemplo prático que conecte imediatamente com quem assiste.",
        "",
        "**3. Desenvolvimento em 3 pontos claros (15–40s):**",
        "- Ponto 1: O ajuste mais simples que já traz resultado hoje.",
        "- Ponto 2: O erro comum que faz a gente perder tempo sem perceber.",
        "- Ponto 3: Como adaptar para a sua própria realidade sem copiar fórmulas prontas.",
        "",
        "**4. Fechamento e CTA natural (40–50s):**",
        `Estilo de relacionamento (${cp.audience_relationship_style}): "Me conta aqui nos comentários qual parte fez mais sentido pra você — ou salva esse vídeo para consultar depois."`,
        avoidedHint,
        "",
        "> *Rascunho aberto:* edite com suas falas naturais antes de gravar.",
      ]
        .filter((l) => l !== "")
        .join("\n");
    }

    case "sugestao_legenda": {
      return [
        `### Opções de Legenda — Estilo: ${cp.writing_style}`,
        `**Pedido:** ${promptInput}`,
        "",
        "**Opção 1 — Curta e conversacional:**",
        `${greeting}Às vezes a gente acha que precisa fazer tudo ao mesmo tempo, mas organização leve muda o jogo. Qual dessas dicas você vai testar primeiro? Me conta aqui 👇`,
        "",
        "**Opção 2 — Storytelling próximo:**",
        "Por muito tempo eu anotava tudo em lugares diferentes e sentia que o dia não rendia. Quando passei a organizar um passo de cada vez, sobrou mais espaço para criar de verdade. Salva esse post para lembrar disso na sua semana.",
        "",
        `**Sugestão de hashtags:** #${(ctx.niche || "criacaodeconteudo").toLowerCase().replace(/\s+/g, "")} #rotinacriativa #bastidores`,
        preferredHint,
        avoidedHint,
      ]
        .filter((l) => l !== "")
        .join("\n");
    }

    case "revisao_texto": {
      const foundAvoided = findAvoidedWords(promptInput, cp.avoided_words);
      const wordCount = promptInput.trim().split(/\s+/).length;
      return [
        "### Revisão respeitando sua identidade",
        `- **Extensão:** ${wordCount} palavra(s).`,
        `- **Alinhamento ao estilo declarado:** ${cp.writing_style}.`,
        foundAvoided.length > 0
          ? `- **Alerta do seu Perfil de Comunicação:** o texto contém palavra(s) que você prefere evitar: **${foundAvoided.join(", ")}**. Considere substituí-las por termos mais naturais para você.`
          : "- **Vocabulário:** nenhuma palavra evitada do seu perfil foi detectada.",
        "",
        "**Sugestões objetivas de polimento:**",
        "1. Garanta que a primeira frase já entregue o benefício ou curiosidade principal.",
        "2. Quebre parágrafos longos em blocos de 2 a 3 linhas para leitura confortável no celular.",
        "3. Mantenha suas expressões pessoais no fechamento para preservar autenticidade.",
      ].join("\n");
    }

    case "organizacao_demandas": {
      const list =
        openDemands.length > 0
          ? openDemands
              .slice(0, 8)
              .map(
                (d, i) =>
                  `${i + 1}. **${d.title}** — ${d.contact_name} (${d.priority}${d.due_date ? ` · prazo ${formatDateBR(d.due_date)}` : ""}) · status: ${d.status}`
              )
              .join("\n")
          : "Nenhuma demanda aberta no momento.";

      return [
        `${greeting}Triagem das suas **${openDemands.length} demanda(s) em aberto**:`,
        "",
        list,
        "",
        "**Próximo passo sugerido:** responda primeiro as demandas com prioridade `urgente`/`alta` ou prazo nos próximos 3 dias. Para propostas comerciais promissoras, mova para o CRM de Parcerias.",
        "",
        "> *Aviso:* nenhuma mensagem foi enviada automaticamente.",
      ].join("\n");
    }

    case "resposta_comercial": {
      return [
        "### Rascunho de Resposta Comercial (somente para revisão e envio manual)",
        `**Contexto informado:** ${promptInput}`,
        "",
        "---",
        `Olá! Tudo bem? Muito obrigada pelo contato e pelo interesse no meu trabalho.`,
        "",
        `Adorei conhecer a proposta! Para eu avaliar os detalhes com carinho e montar um formato que faça sentido para a minha audiência e para os objetivos de vocês, você poderia me confirmar:`,
        "- Período previsto de veiculação e prazo de aprovação;",
        "- Quais entregáveis e plataformas estão considerando;",
        "- Se há previsão de impulsionamento / uso de imagem e o investimento estimado.",
        "",
        `Assim que tiver esses pontos, retorno rapidinho com a proposta certinha. Obrigada mais uma vez!`,
        `Um abraço, ${ctx.creatorName}`,
        "---",
        avoidedHint,
        "",
        "> **Importante:** o CreatorFlow nunca envia e-mails ou mensagens automaticamente. Revise, ajuste valores/termos e envie pelo seu canal oficial.",
      ]
        .filter((l) => l !== "")
        .join("\n");
    }

    case "identificacao_atrasos": {
      const latePayments = ctx.financialPending.filter(
        (f) => f.status === "atrasado" || (f.status === "pendente" && f.due_date < today)
      );
      return [
        `### Diagnóstico de Prazos e Gargalos (${formatDateBR(today)})`,
        `- **Tarefas atrasadas:** ${lateTasks.length}`,
        `- **Conteúdos com prazo vencido:** ${lateContent.length}`,
        `- **Pagamentos pendentes vencidos:** ${latePayments.length}`,
        "",
        lateTasks.length > 0
          ? `**Tarefas em atraso:**\n${lateTasks.slice(0, 5).map((t) => `- ${t.title} (${formatDateBR(t.due_date)})`).join("\n")}`
          : "✔ Nenhuma tarefa de produção atrasada.",
        "",
        lateContent.length > 0
          ? `**Conteúdos em atraso:**\n${lateContent.slice(0, 5).map((c) => `- ${c.title} (${getProductionStageLabel(c.status)} · ${formatDateBR(c.due_date)})`).join("\n")}`
          : "✔ Nenhum conteúdo atrasado no fluxo de produção.",
        "",
        latePayments.length > 0
          ? `**Atenção financeira:**\n${latePayments.slice(0, 5).map((f) => `- ${f.description} (venceu em ${formatDateBR(f.due_date)})`).join("\n")}`
          : "✔ Sem pagamentos vencidos registrados.",
      ].join("\n");
    }

    case "reaproveitamento_conteudo": {
      const recentPub = ctx.published[0];
      const baseTitle = recentPub
        ? `"${recentPub.title}" (${getPlatformLabel(recentPub.platform)})`
        : `"${promptInput.slice(0, 80)}"`;
      return [
        `${greeting}Veja como multiplicar o alcance de ${baseTitle} sem começar do zero:`,
        "",
        "1. **Corte vertical (Reels / TikTok / Shorts):** extraia os 30 segundos com a dica mais forte e adicione gancho direto na tela.",
        "2. **Carrossel salvável (Instagram / LinkedIn):** transforme os 3 pontos centrais em 5 slides limpos + slide final com pergunta.",
        "3. **Sequência de Stories:** faça 3 telas de bastidores respondendo uma dúvida real que surgiu nos comentários.",
        "4. **Newsletter ou texto curto:** aprofunde o porquê por trás da dica em formato de conversa próxima.",
      ].join("\n");
    }
  }
}

export async function runContextualAssistant(params: {
  action: AiActionKey;
  promptInput: string;
  context: WorkspaceAiContext;
}): Promise<AiGenerationResult> {
  const { action, promptInput, context } = params;
  const contextSummary = buildContextSummary(context);
  const actionMeta = AI_ACTIONS.find((a) => a.key === action);

  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    try {
      const baseUrl = (
        process.env.OPENAI_BASE_URL || "https://api.openai.com/v1"
      ).replace(/\/$/, "");
      const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.7,
          messages: [
            { role: "system", content: buildSystemPrompt(context) },
            {
              role: "user",
              content: `Ação solicitada: ${actionMeta?.label ?? action}\nResumo do workspace da criadora: ${contextSummary}\nPedido da criadora: ${promptInput}`,
            },
          ],
        }),
      });

      if (response.ok) {
        const json = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content?.trim();
        if (content) {
          const { cleaned, found } = stripAvoidedWordsNotice(
            content,
            context.communicationProfile.avoided_words
          );
          return {
            output: cleaned,
            contextSummary,
            engine: "external_llm",
            detectedAvoidedWords: found,
          };
        }
      }
    } catch (err) {
      console.error("[AI] Fallback para modo contextual local:", err);
    }
  }

  const localOutput = generateLocalContextualResponse(action, promptInput, context);
  const { cleaned, found } = stripAvoidedWordsNotice(
    localOutput,
    context.communicationProfile.avoided_words
  );

  return {
    output: cleaned,
    contextSummary,
    engine: "local_contextual",
    detectedAvoidedWords: found,
  };
}
