# CHANGELOG.md — CreatorFlow

## [1.0.0-pilot] — 2026-12-28

### Adicionado
- **Fase 1 (Fundação)**: Next.js 16 App Router, TypeScript strict, Tailwind CSS 4, 26 tabelas PostgreSQL/Supabase com migrations versionadas (`0001` a `0003`), RLS forçada em todas as tabelas, autenticação segura, proteção de rotas (`src/proxy.ts`), design system responsivo mobile-first e onboarding inteligente em 4 etapas.
- **Fase 2 (Operação)**: Dashboard com seção "Meu dia" e gráfico de etapas; Banco de Ideias (captura rápida, lista/cards, importação em lote, anexos e conversão 1-clique em projeto); Planejamento Editorial (Mês/Semana/Dia, multiplataforma e reagendamento); Produção de Conteúdo em 9 etapas (Kanban + Lista, roteiro, legenda, tarefas e histórico).
- **Fase 3 (Relacionamento)**: Central de Demandas (8 categorias, histórico, anexos, conversão em parceria, sem respostas automáticas); CRM de Parcerias (funil visual, marcas, contatos/agências, propostas e entregáveis); Divulgação e Publicações (links, hashtags, campanhas, métricas manuais e arquitetura pronta para APIs oficiais).
- **Fase 4 (Inteligência)**: Assistente Inteligente contextualizada com 10 ações, Perfil de Comunicação completo, consentimento LGPD obrigatório, controle humano explícito e ciclo de correção/feedback de voz.
- **Fase 5 (Gestão & Piloto)**: Gestão Financeira simplificada com gráficos mensais e projeção; Área do Piloto com comparativo antes x depois e diário de feedbacks; Configurações completas com auditoria, redes sociais sem senhas, exportação LGPD (JSON) e exclusão definitiva de conta.
- **Fase 6 (Validação)**: Testes unitários, de validação Zod, de IA contextualizada e de isolamento multi-tenant RLS real no PostgreSQL 16 + validação ponta a ponta em navegador (desktop e mobile).

### Corrigido
- Desativado `cacheComponents` em `next.config.ts` para renderização dinâmica correta de rotas autenticadas com `cookies()`.
- Ajustado espaçamento vertical da barra lateral desktop, quebra de texto nos cards KPI mobile e renderização formatada das respostas da Assistente IA.
