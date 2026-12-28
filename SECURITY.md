# SECURITY.md — Segurança e Conformidade LGPD

## 1. Controles Técnicos Implementados

- **Autenticação segura**:
  - Produção: Supabase Auth com cookies gerenciados server-side via `@supabase/ssr`.
  - Desenvolvimento/Testes locais: hash de senha com `crypto.scryptSync` + salt aleatório de 16 bytes + comparação em tempo constante (`timingSafeEqual`) e cookies de sessão assinados com HMAC-SHA256 (`HttpOnly`, `SameSite=Lax`, `Secure` em produção).
- **Autorização e Isolamento Multi-tenant (RLS)**:
  - Todas as 26 tabelas têm `ENABLE ROW LEVEL SECURITY` e `FORCE ROW LEVEL SECURITY`.
  - Funções `is_workspace_member` e `has_workspace_role` garantem que usuários nunca acessem ou alterem registros de workspaces aos quais não pertencem.
  - Operações de escrita exigem papel `owner`, `admin` ou `editor`; usuários `viewer` possuem apenas leitura.
- **Validação no servidor**: todas as rotas `/api/*` validam corpo e parâmetros com `Zod` antes de qualquer consulta ao banco.
- **Proteção de rotas**: `src/middleware.ts` bloqueia acesso não autenticado às rotas privadas e redireciona para `/login`; toda API Route valida a sessão novamente no servidor.
- **Controle de arquivos**: validação de MIME type permitido, limite de 50 MB, sanitização de nome de arquivo e verificação de pertencimento ao workspace antes de upload, download ou exclusão.
- **Sem senhas de redes sociais**: o CreatorFlow jamais solicita ou armazena senhas de Instagram, TikTok, YouTube ou quaisquer contas externas.
- **Trilha de auditoria**: ações críticas (cadastro, login, alterações de consentimento IA, criação/exclusão de registros relevantes, exportação de dados e exclusão de conta) são registradas em `audit_logs` (política append-only).

## 2. Direitos da Titular (LGPD — Lei nº 13.709/2018)

1. **Consentimento explícito para IA**: desativado por padrão (`ai_data_consent = false`). A assistente só acessa contexto operacional do workspace após ativação consciente pela usuária, revogável a qualquer momento em `/configuracoes` ou `/assistente`.
2. **Transparência e controle humano**: a IA gera apenas rascunhos e sugestões; jamais envia mensagens, publica conteúdos ou assume compromissos comerciais automaticamente.
3. **Portabilidade / Exportação de dados**: endpoint `/api/settings/export` exporta todos os dados do perfil e workspace em JSON estruturado.
4. **Eliminação de conta e dados**: endpoint `/api/settings/account` (com confirmação explícita) remove permanentemente a conta e todos os dados vinculados por `ON DELETE CASCADE`, incluindo arquivos armazenados.
5. **Política de retenção**: configurável no perfil (`data_retention_days`, padrão 365 dias).
