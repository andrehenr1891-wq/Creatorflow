# AUDIT_REPORT.md — Auditoria Técnica e Funcional Integral (CreatorFlow 3.0 — Fase Zero)

**Data da auditoria:** 2026-12-28  
**Escopo inspecionado:** Repositório completo (`src/`, `supabase/migrations/`, `tests/`, `.github/workflows/`, documentação e deploy Vercel).

---

## 1. Inventário do Estado Atual

### 1.1 Arquitetura Atual
- **Frontend / Full Stack:** Next.js 16.5.3 (App Router), React 19.3, TypeScript 5.9 (`strict: true`), Tailwind CSS 4.3, Zod 4.6, React Hook Form 7.94, Recharts 3.11, Lucide Icons.
- **Banco de Dados:** 5 migrations versionadas (`0001` a `0005`) com 38 tabelas relacionais, triggers de provisionamento e `FORCE ROW LEVEL SECURITY` em todas as tabelas.
- **Autenticação e Persistência:** Adaptador unificado (`src/lib/db/adapter.ts`) suportando Supabase Auth/PostgREST/Storage (produção) e PostgreSQL 16 local com role `NOBYPASSRLS` + `scrypt`/`HMAC-SHA256` (desenvolvimento e CI).
- **CI/CD:** GitHub Actions validando migrations, `typecheck`, `lint`, testes RLS e `build`; Vercel vinculada ao repositório (`https://creatorflow-gold.vercel.app`).

### 1.2 Funcionalidades Realmente Operacionais (Persistentes e Testadas)
1. **Gestão Operacional da Criadora (v1.0)**:
   - Dashboard com seção "Meu dia", tarefas rápidas, gráfico de produção e sugestões contextuais.
   - Banco de Ideias (captura rápida, cards/lista, filtros, referências, anexos privados, importação em lote, conversão em conteúdo).
   - Planejamento Editorial (Mensal, Semanal, Diário, multiplataforma, reagendamento e alertas).
   - Produção de Conteúdo em 9 etapas (Kanban + Lista, roteiro, legenda, tarefas vinculadas, anexos e histórico).
   - Central de Demandas (8 categorias, histórico, anexos, conversão para CRM, sem respostas automáticas).
   - CRM de Parcerias (funil comercial, marcas, contatos/agências, propostas, entregáveis e anexos).
   - Divulgação e Publicações (links, hashtags, campanhas, métricas manuais).
   - Gestão Financeira simplificada (receitas, despesas, projeções e gráfico mensal).
   - Assistente IA contextualizada (10 ações, Perfil de Comunicação, consentimento LGPD, avaliação e correção de voz).
   - Configurações & LGPD (exportação JSON, exclusão permanente de conta, auditoria, redes sociais sem senhas).
2. **Camada Backend v2.0 (recém-adicionada, aguardando UI completa e testes v2/v3)**:
   - Migrations `0004` e `0005` aplicadas com sucesso no PostgreSQL 16.
   - Cadastro público (`/cadastro`) com 11 campos criando `creator_applications`.
   - Gate obrigatório de aprovação em `src/app/(app)/layout.tsx`, `src/app/onboarding/page.tsx`, `/aguardando-aprovacao` e 29 rotas operacionais (`/api/*`).
   - APIs administrativas (`/api/admin/applications`, `/api/admin/creators`, `/api/admin/plans`, `/api/admin/settings`), APIs de chat (`/api/chat/*`) e APIs de feedback (`/api/feedback/*`).

### 1.3 Funcionalidades Parcialmente Implementadas (Lacunas Identificadas)
- **Painel Super Admin (`/admin/*`)**: APIs criadas, mas as telas administrativas (`/admin`, `/admin/criadoras`, `/admin/aprovacoes`, `/admin/chat`, `/admin/feedbacks`, `/admin/planos`, `/admin/indicadores`, `/admin/configuracoes`) ainda não existem.
- **Chat Privado (`/chat`) e Central de Feedback (`/feedback`) da Criadora**: APIs prontas, telas e assinatura Realtime ainda pendentes.
- **Programa Founders & Planos Comerciais**: Plano `partner_free` existe no banco, mas precisa refletir **CREATORFLOW FOUNDERS — GRATUITO** (com reconhecimento opt-in, condições da parceria, data de encerramento) + página pública de preços (`/precos`), arquitetura de checkout/assinaturas, cupons e webhook idempotente com verificação HMAC.
- **Sistema Multicategoria (11 categorias)**: Cadastro atual tem apenas tipos de conteúdo genéricos; falta seleção multicategoria real (Influenciador, Criador adulto 18+, UGC, YouTube, Streaming, Podcast, Educação, Arte e design, Fotografia, Audiovisual, Outros) com adaptação da interface.
- **Módulo Private Business (`/private-business`)**: ainda não implementado (gestão estritamente profissional para criadores 18+ elegíveis, sem hospedagem de material explícito, com aferição etária, limites profissionais, pacotes comerciais, agenda de disponibilidade, histórico de acessos e canal de denúncia de abusos).
- **Indicador de Sobrecarga Operacional na Central de Comando**: Dashboard ainda não calcula conflitos de prazo e concentração de tarefas.
- **Limites de IA por Plano e Assuntos Evitados**: `/api/ai/generate` ainda não bloqueia quando o limite mensal do plano (`ai_monthly_limit`) é atingido, e `avoided_topics` ainda não está exposto na UI da Assistente.
- **Páginas Institucionais / Legais**: faltam `/precos`, `/termos` e `/privacidade` acessíveis publicamente.

### 1.4 Funcionalidades Simuladas
- **Nenhuma funcionalidade crítica foi simulada como real.** As integrações externas (redes sociais, e-mail transacional) foram mantidas transparentes sem mocks enganosos; porém, falta estruturar um **Registro Formal de Adaptadores de Integração** (`src/lib/integrations/registry.ts`) para Instagram, Facebook, YouTube, TikTok, Google Calendar, Google Drive, E-mail, Storage, IA e Pagamentos.

---

## 2. Classificação de Problemas e Débitos (P0 – P3)

### P0 — Bloqueadores Críticos (Impedem lançamento comercial)
1. **P0-1 — Ausência das telas do Painel Super Admin (`/admin/*`)**: sem UI administrativa não é possível aprovar cadastros pendentes nem gerenciar o programa Founders.
2. **P0-2 — Ausência das telas de Chat (`/chat`, `/admin/chat`) e Feedback (`/feedback`, `/admin/feedbacks`)**: links adicionados na sidebar do `AppShell` apontam para rotas que precisam ser entregues imediatamente.
3. **P0-3 — Falta de Rate Limiting em rotas críticas**: `/api/auth/login`, `/api/auth/signup`, `/api/ai/generate`, `/api/chat/messages` e webhooks precisam de proteção contra força bruta e abuso de custos.
4. **P0-4 — Banco de produção na Vercel ainda sem variáveis Supabase conectadas**: o deploy em produção na Vercel precisa das credenciais Supabase do proprietário para persistência em nuvem (documentado como dependência externa).

### P1 — Alta Prioridade (Essenciais para operação comercial 3.0)
1. **P1-1 — Sistema Multicategoria (11 categorias)** com adaptação real dos módulos recomendados/visíveis no estúdio.
2. **P1-2 — Módulo Private Business (18+)** com segregação de dados sensíveis, aferição etária, autorização administrativa, política de uso aceitável, histórico de acessos e canal de denúncias de abuso — estritamente gestão de negócios, zero hospedagem explícita.
3. **P1-3 — Limites de uso de IA por plano (`ai_monthly_limit`)** aplicados no servidor em `/api/ai/generate` + controle de custos por usuário + `avoided_topics`.
4. **P1-4 — Programa CREATORFLOW FOUNDERS — GRATUITO + Página de Preços (`/precos`) + Webhooks de Pagamento Idempotentes** com validação de assinatura HMAC e bloqueio de cobrança automática em contas Founders e restrição explícita para categorias adultas sem política aprovada do provedor.
5. **P1-5 — Indicador de Sobrecarga Operacional** na Central de Comando (`/dashboard`) + destaque de notificações administrativas, propostas, pagamentos e atalho para Chat.
6. **P1-6 — Páginas legais públicas (`/termos`, `/privacidade`)** e documentação `LGPD.md`, `DEPLOYMENT.md` e `PRODUCTION_READINESS_REPORT.md`.
7. **P1-7 — Suíte completa de testes v3** cobrindo bloqueio antes da aprovação, aprovação + plano Founders, isolamento de chat entre criadoras, permissões Super Admin, Private Business 18+ gate, rate limiting, limites de IA e idempotência de webhooks.

### P2 — Prioridade Intermediária
1. **P2-1 — Arquitetura formal de adaptadores de integrações (`src/lib/integrations/registry.ts`)** visível nas configurações.
2. **P2-2 — Separação explícita entre finanças da operação criadora e finanças pessoais** com controle de privacidade (`financial_transactions.scope`).
3. **P2-3 — MFA/TOTP administrativo e fluxo de recuperação de senha**: estruturado para uso nativo via Supabase Auth MFA / Reset Password, com tela dedicada de recuperação (`/recuperar-senha`) e checagem de segurança no painel admin.

### P3 — Melhorias Futuras (Pós-lançamento Founders)
1. Convite visual de múltiplos colaboradores por workspace (`team` / `agency`).
2. Integrações OAuth oficiais após revisão/aprovação de aplicativos (Meta/Instagram, YouTube, TikTok, Google Calendar/Drive).
3. Observabilidade externa dedicada (Sentry / OpenTelemetry) e backups automatizados point-in-time configurados no painel Supabase.

---

## 3. Plano de Execução Imediata (P0 + P1 + P2)

1. **Migration `0006_v3_multicategory_private_business_billing.sql`**: tabelas e RLS para categorias de atuação, módulo `private_business_*` (configurações/limites, pacotes comerciais, agenda de disponibilidade, log de acessos, denúncias de abuso/incidentes), `coupons`, `billing_webhook_events` (idempotência), `founders_program` metadata, e `financial_transactions.scope`.
2. **Segurança & Infraestrutura**: Rate limiter (`src/lib/security/rate-limit.ts`), registro de adaptadores de integrações (`src/lib/integrations/registry.ts`), checagem de limite mensal de IA no servidor, webhook de billing idempotente com HMAC (`/api/webhooks/billing`), checkout preparado (`/api/billing/checkout`), e `/recuperar-senha`.
3. **Painel Super Admin Completo (`/admin/*`)**: `AdminShell` diferenciado + todas as 8 páginas (`Visão geral`, `Criadoras`, `Aprovações`, `Chat`, `Feedbacks`, `Planos & Founders`, `Indicadores`, `Configurações` + gestão de Private Business e denúncias).
4. **Chat em Tempo Real (`/chat`, `/admin/chat`) & Central de Feedback (`/feedback`, `/admin/feedbacks`)**.
5. **Multicategoria, Módulo Private Business (`/private-business`), Central de Comando com Indicador de Sobrecarga (`/dashboard`), Preços (`/precos`) e Páginas Legais (`/termos`, `/privacidade`)**.
6. **Validação completa**: `typecheck`, `lint`, testes unitários + segurança + RLS + rate limit + webhook + Private Business, `build`, E2E desktop/mobile, documentos `LGPD.md`, `DEPLOYMENT.md`, `PRODUCTION_READINESS_REPORT.md`, commit/push e smoke test do deploy na Vercel.
