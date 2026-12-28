# DATABASE.md — Modelo de Dados do CreatorFlow

## 1. Visão Geral

O banco de dados utiliza **PostgreSQL 16** (compatível com Supabase) com **migrations versionadas** em `supabase/migrations/`. Todas as 26 tabelas têm chave primária `uuid`, integridade referencial explícita, constraints de domínio, índices compostos por `workspace_id` e **Row Level Security (RLS)** habilitada e forçada (`FORCE ROW LEVEL SECURITY`).

## 2. Entidades Principais

| Domínio | Tabelas | Finalidade |
|---|---|---|
| Identidade e Multi-tenant | `users`, `profiles`, `workspaces`, `workspace_members` | Contas, preferências LGPD, workspaces solo/equipe/agência e papéis (`owner`, `admin`, `editor`, `viewer`) |
| Personalização e Voz | `creator_preferences`, `communication_profiles`, `social_accounts` | Resultado do onboarding, categorias customizadas, etapas de fluxo, perfil de comunicação da IA e redes cadastradas |
| Conteúdo e Operação | `ideas`, `content_items`, `content_platforms`, `production_tasks`, `editorial_calendar` | Banco de ideias, fluxo configurável de 9 etapas, suporte multiplataforma, tarefas e calendário editorial |
| Demandas e CRM | `demands`, `brands`, `contacts`, `partnerships`, `proposals`, `deliverables` | Triagem de solicitações, cadastro de marcas/agências/contatos, funil comercial, propostas e entregáveis |
| Divulgação e Métricas | `published_content`, `content_metrics` | Histórico de publicações, links, hashtags, campanhas e métricas registradas manualmente |
| Financeiro | `financial_transactions` | Receitas de parcerias, pagamentos pendentes, despesas de produção e projeções |
| Arquivos e Sistema | `files`, `notifications`, `ai_interactions`, `audit_logs`, `pilot_feedback` | Anexos controlados, alertas, histórico + feedback de voz da IA, trilha de auditoria e diário do piloto |

## 3. Migrations Versionadas

1. `supabase/migrations/0001_initial_schema.sql`: cria extensões, 26 tabelas, FKs, constraints, índices, triggers `updated_at` e o trigger `handle_new_auth_user()` que provisiona automaticamente `users`, `profiles`, `workspaces`, `workspace_members`, `creator_preferences`, `communication_profiles` e a notificação de boas-vindas no cadastro.
2. `supabase/migrations/0002_rls_policies.sql`: cria `public.is_workspace_member(uuid)` e `public.has_workspace_role(uuid, text[])`, ativa `ENABLE/FORCE ROW LEVEL SECURITY` em todas as 26 tabelas e define políticas de leitura/escrita por papel e isolamento absoluto por workspace.
3. `supabase/migrations/0003_storage_buckets.sql`: cria o bucket privado `creatorflow-files` (limite 50MB e lista explícita de MIME types permitidos) com políticas RLS baseadas no prefixo `<workspace_id>/`.

## 4. Comandos de Migração

- **Supabase Cloud / CLI**: `supabase db push`
- **PostgreSQL Local**: `pnpm db:migrate`
