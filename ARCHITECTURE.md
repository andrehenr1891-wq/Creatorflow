# ARCHITECTURE.md — CreatorFlow

## 1. Visão Arquitetural

O **CreatorFlow** é uma plataforma SaaS multi-tenant (multi-workspace) construída com **Next.js (App Router)**, **React**, **TypeScript em modo strict**, **Tailwind CSS** e **Supabase (PostgreSQL + Auth + Storage + RLS)**, preparada para implantação na **Vercel**.

Princípio central de engenharia:
- **Isolamento por Workspace com RLS real**: toda entidade operacional pertence a um `workspace_id`, permitindo operação imediata para uma criadora individual (`type = 'solo'`) e expansão futura sem migração estrutural para equipes (`team`) e agências (`agency`).
- **Segurança por padrão**: autenticação server-side, validação estrita com `Zod`, proteção de rotas via proxy/middleware + verificação em cada Server Component e API Route, e registro em `audit_logs`.
- **IA contextualizada e sob controle humano**: nenhuma ação externa (envio de mensagens, publicação, aceite de proposta ou compromisso) é executada automaticamente. Todo uso de contexto pela IA depende de consentimento explícito (`profiles.ai_data_consent`).

## 2. Estrutura de Diretórios

```text
Creatorflow/
├── supabase/
│   ├── migrations/
│   │   ├── 0001_initial_schema.sql      # 26 tabelas, constraints, índices, triggers
│   │   ├── 0002_rls_policies.sql        # Row Level Security em todas as tabelas
│   │   └── 0003_storage_buckets.sql     # Bucket privado e políticas de Storage
│   └── local_auth_shim.sql              # Shim local para validar RLS no Postgres local
├── scripts/
│   └── migrate-local.ts                 # Executor versionado de migrations locais
├── src/
│   ├── app/
│   │   ├── (auth)/                      # /login, /cadastro
│   │   ├── (app)/                       # Shell autenticado mobile-first
│   │   │   ├── dashboard/               # Módulo A — Dashboard e "Meu dia"
│   │   │   ├── ideias/                  # Módulo B — Banco de Ideias
│   │   │   ├── calendario/              # Módulo C — Planejamento Editorial
│   │   │   ├── producao/                # Módulo D — Produção (Kanban + Lista)
│   │   │   ├── demandas/                # Módulo E — Central de Demandas
│   │   │   ├── parcerias/               # Módulo F — CRM de Parcerias
│   │   │   ├── publicacoes/             # Módulo G — Divulgação e Publicações
│   │   │   ├── financeiro/              # Módulo H — Gestão Financeira
│   │   │   ├── assistente/              # Módulo I — Assistente Inteligente
│   │   │   ├── piloto/                  # Seção 12 — Acompanhamento e Feedback do Piloto
│   │   │   └── configuracoes/           # Módulo J — Configurações, LGPD e Segurança
│   │   ├── onboarding/                  # Onboarding inteligente em etapas
│   │   └── api/                         # Route Handlers validados com Zod + RLS
│   ├── components/
│   │   ├── layout/                      # AppShell, Sidebar, MobileNav, Header
│   │   ├── ui/                          # Primitivos reutilizáveis (Button, Card, Modal, etc.)
│   │   └── modules/                     # Componentes interativos de cada módulo
│   ├── lib/
│   │   ├── auth/                        # Sessão Supabase Auth + fallback local seguro
│   │   ├── db/                          # Adaptador unificado Supabase / Postgres+RLS
│   │   ├── storage/                     # Supabase Storage + fallback local autenticado
│   │   ├── validation/                  # Schemas Zod por módulo
│   │   ├── ai/                          # Motor contextualizado da Assistente
│   │   └── domain/                      # Constantes, rótulos pt-BR e tipos estritos
│   └── middleware.ts                    # Proteção de rotas e refresh de sessão
├── tests/                               # Testes unitários, validação, API e RLS real
└── *.md                                 # Documentação viva do produto
```

## 3. Fluxo de Dados e Camada de Persistência

O módulo `src/lib/db` oferece uma interface unificada e tipada que opera em dois modos transparentes:

1. **Modo Supabase (Produção — Vercel + Supabase)**: ativado automaticamente quando `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` estão configuradas. Usa `@supabase/ssr` para cookies de sessão, PostgREST com JWT do usuário (aplicando RLS no banco) e Supabase Storage para anexos.
2. **Modo PostgreSQL Local (Desenvolvimento e CI)**: ativado quando `DATABASE_URL` está configurada sem credenciais Supabase. Executa todas as consultas usando a role não-privilegiada `creatorflow_app` (`NOBYPASSRLS`) dentro de transações com `SET LOCAL ROLE authenticated` e `SET LOCAL request.jwt.claim.sub = <user_id>`, garantindo que **as mesmas políticas RLS da migration 0002 sejam efetivamente aplicadas e testadas**.

## 4. Preparação para Futuras Integrações Oficiais

A tabela `social_accounts` armazena apenas metadados públicos declarados pelo criador (`platform`, `handle`, `profile_url`, `followers_count`, `connection_status = 'manual'`). Nenhuma senha ou credencial de rede social é armazenada. Quando integrações OAuth oficiais (Instagram Graph API, YouTube Data API, TikTok Display API) forem habilitadas com aprovação de aplicativo, tokens OAuth serão persistidos em cofre/tabela criptografada dedicada, sem alterar o modelo operacional.
