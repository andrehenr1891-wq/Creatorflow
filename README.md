# CreatorFlow

> **O sistema operacional inteligente para criadores de conteúdo.**  
> Automatize a organização da sua operação sem nunca abrir mão da sua personalidade, criatividade ou autonomia.

## Principais Módulos

- **Onboarding Inteligente**: adapta categorias, rotina, metas e dashboard ao estilo de trabalho da criadora.
- **Dashboard & "Meu dia"**: visão clara das prioridades do dia, prazos, publicações, tarefas, demandas, parcerias e sugestões da IA.
- **Banco de Ideias**: captura rápida, filtros, referências, anexos, importação em lote e conversão em projeto de conteúdo com 1 clique.
- **Planejamento Editorial**: calendário mensal, semanal e diário com suporte multiplataforma, reagendamento rápido e alertas de prazo.
- **Produção de Conteúdo**: fluxo configurável em 9 etapas (`Ideia` até `Publicado`) com quadro Kanban, visualização em lista, roteiros, legendas, tarefas e histórico.
- **Central de Demandas**: triagem completa de solicitações comerciais, publicidades, eventos, orçamentos e compromissos (sem respostas automáticas).
- **CRM de Parcerias**: funil comercial visual, marcas, agências/contatos, propostas enviadas/recebidas, entregáveis e contratos.
- **Divulgação e Publicações**: registro de conteúdos publicados, links, hashtags, campanhas e métricas manuais (arquitetura pronta para APIs oficiais).
- **Gestão Financeira**: receitas de parcerias, pagamentos pendentes, despesas de produção, projeções e gráficos mensais.
- **Assistente Inteligente**: 10 capacidades contextualizadas no seu workspace e no seu **Perfil de Comunicação**, com consentimento LGPD e controle humano explícito.
- **Área do Piloto & Configurações LGPD**: acompanhamento de ganhos de rotina, feedback estruturado, auditoria, exportação integral de dados e exclusão de conta.

## Stack Tecnológica

- **Frontend / Full Stack**: Next.js (App Router), React, TypeScript (`strict`), Tailwind CSS, React Hook Form, Zod, Recharts, Lucide Icons.
- **Banco de Dados & Segurança**: PostgreSQL 16 / Supabase (Auth, Storage, Row Level Security em todas as 26 tabelas).
- **Implantação**: Vercel + Supabase.

## Início Rápido

1. Instale as dependências:
   ```bash
   pnpm install
   ```
2. Copie `.env.example` para `.env.local` e configure suas credenciais do **Supabase** (produção) ou **PostgreSQL local** (desenvolvimento):
   ```bash
   cp .env.example .env.local
   ```
3. Aplique as migrations:
   - Com PostgreSQL local: `pnpm db:migrate`
   - Com Supabase: `supabase db push`
4. Inicie o servidor de desenvolvimento:
   ```bash
   pnpm dev
   ```
5. Execute verificações e testes:
   ```bash
   pnpm typecheck
   pnpm test
   pnpm build
   ```

## Documentação

- [ARCHITECTURE.md](./ARCHITECTURE.md) — Arquitetura e diretórios
- [DATABASE.md](./DATABASE.md) — Modelo relacional e migrations
- [SECURITY.md](./SECURITY.md) — Segurança, RLS e LGPD
- [ROADMAP.md](./ROADMAP.md) — Plano por fases
- [TESTING.md](./TESTING.md) — Testes automatizados
- [PROGRESS.md](./PROGRESS.md) — Progresso real e pendências
- [CHANGELOG.md](./CHANGELOG.md) — Histórico de versões
