# TESTING.md — Estratégia e Execução de Testes

## 1. Camadas de Teste

1. **Verificação estática**: `pnpm typecheck` (`tsc --noEmit` em modo `strict`) e `pnpm lint`.
2. **Testes unitários e de validação (`tests/validation.test.ts`)**: valida schemas Zod, sanitização, regras de domínio e limites de entrada.
3. **Testes de segurança e isolamento RLS (`tests/rls-security.test.ts`)**: executados contra PostgreSQL 16 real com role não-privilegiada (`creatorflow_app`, `NOBYPASSRLS`), garantindo que:
   - Usuária A cria ideias, conteúdos, demandas, parcerias, transações financeiras e feedback no seu workspace;
   - Usuária B **não consegue ler, atualizar nem excluir** nenhum registro da Usuária A;
   - Tentativas de inserção cruzada de `workspace_id` são bloqueadas pelo PostgreSQL RLS;
   - A trigger de cadastro cria automaticamente todas as entidades iniciais da conta.
4. **Testes da Assistente IA contextualizada (`tests/ai-assistant.test.ts`)**: valida bloqueio sem consentimento LGPD, respeito às palavras evitadas, incorporação do perfil de comunicação e não-automação de ações externas.
5. **Verificação de build de produção e UI (Desktop + Mobile)**: `pnpm build` + inspeção real em navegador rodando contra o servidor local.

## 2. Como Executar

```bash
pnpm db:migrate
pnpm typecheck
pnpm test
pnpm build
```
