# DEPLOYMENT.md — Guia de Implantação e Operação (Vercel + Supabase)

## 1. Ambientes
- **Desenvolvimento local**: PostgreSQL 16 local (`pnpm db:migrate`) + `pnpm dev` + `npx tsx scripts/seed-super-admin.ts`.
- **CI / Homologação automatizada**: GitHub Actions (`.github/workflows/ci.yml`) executa migrations `0001`–`0006` com role `NOBYPASSRLS`, `typecheck`, `lint`, todos os testes (incluindo RLS multiusuário e Private Business) e `pnpm build`.
- **Produção (Vercel)**: conectado continuamente ao branch `main` em `https://creatorflow-gold.vercel.app`.

## 2. Passo a Passo para Ativar o Banco em Produção (Supabase)

Se o deploy da Vercel exibir erro de banco não configurado (`Banco de dados não configurado em produção` ou `ECONNREFUSED`), execute os 4 passos abaixo:

1. **Criar ou conectar o Supabase no projeto `creatorflow` na Vercel**:
   - Acesse **Vercel → Projeto `creatorflow` → Storage → Create Database → Supabase** (ou conecte um projeto Supabase já criado em **Settings → Environment Variables**).
2. **Garantir as variáveis obrigatórias na Vercel (Production & Preview)**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPER_ADMIN_EMAIL` *(e-mail que receberá papel Super Admin ao cadastrar-se)*
   - Opcionais: `OPENAI_API_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`, `BILLING_WEBHOOK_SECRET`, `BILLING_PROVIDER_SECRET_KEY`.
3. **Aplicar as 6 migrations versionadas no Supabase** (via `supabase db push` ou executando no SQL Editor em ordem):
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_rls_policies.sql`
   3. `supabase/migrations/0003_storage_buckets.sql`
   4. `supabase/migrations/0004_v2_saas_governance_chat_feedback.sql`
   5. `supabase/migrations/0005_v2_rls_and_realtime.sql`
   6. `supabase/migrations/0006_v3_multicategory_private_business_billing.sql`
4. **Fazer Redeploy na Vercel** e executar os **Smoke Tests**:
   - Acessar `/`, `/precos`, `/termos`, `/privacidade` (HTTP 200).
   - Cadastrar o e-mail definido em `SUPER_ADMIN_EMAIL` → verificar redirecionamento automático para `/admin`.
   - Cadastrar uma criadora teste → verificar bloqueio em `/aguardando-aprovacao`.
   - Aprovar no `/admin/aprovacoes` → verificar liberação do plano `CREATORFLOW FOUNDERS — GRATUITO`, `/dashboard` e `/chat`.
