# PROGRESS.md — Controle de Execução CreatorFlow

## Status Geral
- **Fase atual**: Todas as 6 fases implementadas, testadas e validadas (pronto para piloto com criadora real).

## Funcionalidades Implementadas e Testadas

### Fase 1 — Fundação
- [x] Estrutura Next.js 16 (App Router) + React 19 + TypeScript `strict` + Tailwind CSS 4.
- [x] 26 tabelas relacionais em `supabase/migrations/0001_initial_schema.sql` com constraints, índices, triggers `updated_at` e provisionamento automático de conta/workspace solo no cadastro.
- [x] Row Level Security (`ENABLE` + `FORCE ROW LEVEL SECURITY`) em todas as 26 tabelas (`0002_rls_policies.sql`) + bucket privado de arquivos (`0003_storage_buckets.sql`).
- [x] Autenticação segura (`Supabase Auth` em produção + `scrypt` / `HMAC-SHA256` em Postgres local) e proteção de rotas (`src/proxy.ts`).
- [x] Layout responsivo mobile-first (`AppShell` com sidebar desktop, header, drawer de notificações e barra inferior mobile).
- [x] Onboarding inteligente em 4 etapas (`/onboarding`) com personalização de plataformas, categorias, meta semanal e linha de base do piloto.

### Fase 2 — Operação
- [x] **Módulo A — Dashboard (`/dashboard`)**: seção "Meu dia", prioridades com conclusão rápida, KPIs, próximas publicações, conteúdos em produção, demandas, parcerias, gráfico de produção (`Recharts`) e sugestões contextuais da IA.
- [x] **Módulo B — Banco de Ideias (`/ideias`)**: captura rápida, criação/edição completa, referências, anexos privados, filtros, visualizações em Cards e Lista, importação manual em lote e conversão em projeto de conteúdo com 1 clique.
- [x] **Módulo C — Planejamento Editorial (`/calendario`)**: visualizações Mensal, Semanal e Diária, suporte multiplataforma, filtros por plataforma/status, edição rápida, reagendamento rápido e alertas de prazo.
- [x] **Módulo D — Produção de Conteúdo (`/producao`)**: fluxo configurável em 9 etapas (`Ideia` até `Publicado`), quadro Kanban + Lista, roteiro, legenda, hashtags, tarefas vinculadas, anexos e histórico automático de alterações.

### Fase 3 — Relacionamento
- [x] **Módulo E — Central de Demandas (`/demandas`)**: 8 categorias (incluindo personalizada), prioridade, datas, status, anexos, histórico, conversão para CRM e política explícita sem respostas automáticas.
- [x] **Módulo F — CRM de Parcerias (`/parcerias`)**: funil comercial visual, cadastro de marcas, contatos/agências, propostas recebidas/enviadas, entregáveis e contratos/documentos.
- [x] **Módulo G — Divulgação e Publicações (`/publicacoes`)**: registro de conteúdos publicados, links, legendas, hashtags mais usadas, campanhas, métricas manuais e arquitetura pronta para futuras APIs oficiais sem simulações.

### Fase 4 — Inteligência
- [x] **Módulo I — Assistente Inteligente (`/assistente`)**: todas as 10 capacidades contextualizadas com dados reais do workspace, Perfil de Comunicação completo (tom, estilo, expressões, palavras preferidas/evitadas, relacionamento e exemplos aprovados), consentimento LGPD obrigatório, proibição de ações automáticas e avaliação/correção de aderência à personalidade.

### Fase 5 — Gestão & Piloto
- [x] **Módulo H — Gestão Financeira (`/financeiro`)**: receitas de parcerias, pagamentos pendentes, despesas de produção, projeção e gráfico mensal (`Recharts`).
- [x] **Área do Piloto (`/piloto`)**: comparativo antes x depois com linha de base do onboarding, checklist de jornada e diário estruturado de feedbacks (dificuldades, mais usadas, desnecessárias, sugestões, problemas e economia de tempo).
- [x] **Módulo J — Configurações (`/configuracoes`)**: perfil, estúdio, redes sociais (sem senhas), categorias, notificações, preferências de IA, gerenciamento de arquivos, trilha de auditoria, exportação integral LGPD (JSON) e exclusão definitiva de conta.

### Fase 6 — Validação
- [x] Verificação TypeScript estrita (`pnpm typecheck`) — 0 erros.
- [x] Verificação ESLint (`pnpm lint`) — 0 erros, 0 avisos.
- [x] Testes automatizados (`pnpm test`) — 3 suítes, 10/10 testes passando (incluindo isolamento multi-tenant RLS real no PostgreSQL 16).
- [x] Build de produção (`pnpm build`) — 46 rotas compiladas sem erros.
- [x] Teste ponta a ponta em navegador real (desktop `1280x712` e mobile `390x844`) cobrindo cadastro, onboarding, persistência em PostgreSQL, conversão ideia→produção, todas as páginas e Assistente IA.

## Funcionalidades Pendentes (Pós-Piloto)
- [ ] Convite visual de múltiplos membros por e-mail para modo equipe/agência (estrutura de banco e RLS já prontas).
- [ ] Integrações OAuth oficiais (Instagram Graph API, YouTube Data API, TikTok API) após aprovação dos respectivos aplicativos externos.
- [ ] Envio opcional de lembretes por e-mail transacional (ex.: Resend) mediante opt-in.

## Problemas Encontrados e Resolvidos
1. `create-next-app` rejeitou o nome do diretório por conter maiúscula (`Creatorflow`) → contornado com scaffold em pasta temporária minúscula e cópia limpa para o repositório.
2. Next.js 16.5 gerou `cacheComponents: true` por padrão, incompatível com prerenderização estática de rotas autenticadas via `cookies()` → ajustado em `next.config.ts`.
3. Verificação E2E apontou 3 detalhes visuais sutis (espaçamento da sidebar em tela `712px`, renderização de markdown da Assistente IA e quebra de texto em cards KPI mobile) → todos corrigidos e reconstruídos.

## Configurações Externas Necessárias para Produção (Vercel + Supabase)
1. Criar projeto no **Supabase** e aplicar as migrations de `supabase/migrations/` (`0001`, `0002`, `0003`) via `supabase db push` ou SQL Editor.
2. Conectar o repositório `andrehenr1891-wq/Creatorflow` na **Vercel**.
3. Configurar na Vercel as variáveis de ambiente (conforme `.env.example`):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (para exclusão definitiva de conta LGPD)
   - `OPENAI_API_KEY` (opcional — habilita geração por LLM externo; sem ela, a assistente opera em Modo Contextual Local usando dados reais do workspace).

## Atualização CreatorFlow 2.0 / 3.0 (2026-12-28)
- [x] **Auditoria Completa (Fase Zero)**: `AUDIT_REPORT.md` criado com classificação P0–P3.
- [x] **Migrations `0004`, `0005` e `0006`**: roles, `creator_applications`, `plans` (`CREATORFLOW FOUNDERS — GRATUITO` + `Free`, `Creator`, `Creator Pro`, `Agency`), `subscriptions`, `conversations`, `conversation_participants`, `messages`, `message_attachments`, `feedback`, `feedback_updates`, `admin_dev_tasks`, `platform_settings`, `private_business_*` (segregado por RLS), `abuse_incident_reports`, `coupons` e `billing_webhook_events`.
- [x] **Fluxo Obrigatório de Aprovação**: `/cadastro` (11 campos), bloqueio real em `/aguardando-aprovacao` e 29+ rotas `/api/*`, aprovação/rejeição/solicitação de info no Super Admin.
- [x] **Painel Super Admin (`/admin/*`)**: `AdminShell` dedicado em Azul-Marinho + todas as 8 seções (`Visão geral`, `Criadoras`, `Aprovações`, `Chat`, `Feedbacks`, `Planos & Founders`, `Indicadores`, `Configurações`).
- [x] **Chat Privado em Tempo Real (`/chat` e `/admin/chat`)**: Supabase Realtime + fallback automático, indicadores `Enviada / Entregue / Lida`, anexos privados e isolamento rigoroso por RLS.
- [x] **Central de Feedback (`/feedback` e `/admin/feedbacks`)**: categorias, status, histórico, tempo médio de resposta e conversão em tarefas internas de desenvolvimento.
- [x] **Módulo Private Business (18+) (`/private-business`)**: aferição etária, Política de Uso Aceitável, limites profissionais, pacotes comerciais, agenda de disponibilidade, histórico de acessos e canal de denúncias (sem hospedagem explícita).
- [x] **Central de Comando & IA**: Indicador de Sobrecarga Operacional no Dashboard, cota mensal de IA por plano + rate limiting.
- [x] **Comercial, Legal & Segurança**: `/precos`, `/termos`, `/privacidade`, webhook de pagamentos HMAC idempotente (`/api/webhooks/billing`), correção do fallback `127.0.0.1:5432` em produção na Vercel, `LGPD.md`, `DEPLOYMENT.md` e `PRODUCTION_READINESS_REPORT.md`.
