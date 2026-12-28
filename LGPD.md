# LGPD.md — Governança de Dados, Privacidade e Conformidade (CreatorFlow 3.0)

## 1. Base Legal e Princípios Aplicados
O CreatorFlow segue os princípios da **Lei Geral de Proteção de Dados (Lei nº 13.709/2018)** e do **Marco Civil da Internet (Lei nº 12.965/2014)**:
- **Finalidade e Necessidade**: coleta apenas dados necessários para operar o estúdio da criadora e a análise de aprovação.
- **Minimização em Dados Sensíveis (Módulo 18+)**: aferição de maioridade sem armazenamento desnecessário de documentos íntimos ou material explícito; proibição expressa de hospedagem de conteúdo pornográfico/explícito e tolerância zero com qualquer conteúdo envolvendo menores (alinhado ao ECA e ECA Digital).
- **Transparência e Consentimento**: aceite explícito de Termos e Política de Privacidade no cadastro e consentimento separado e revogável para uso de contexto pela Assistente IA (`profiles.ai_data_consent`).

## 2. Matriz de Permissões e Isolamento de Dados

| Recurso | Criadora Pendente/Rejeitada | Criadora Aprovada | Super Admin |
|---|---|---|---|
| Própria solicitação (`creator_applications`) | Leitura e complemento | Leitura | Leitura e decisão |
| Módulos operacionais (`ideas`, `content_items`, `financial_transactions`, etc.) | **Bloqueado (servidor + RLS)** | Somente próprio workspace | Sem acesso operacional irrestrito |
| Chat privado (`conversations`, `messages`) | **Bloqueado (servidor + RLS)** | Somente própria conversa | Central de todas as conversas |
| Feedbacks (`feedback`, `feedback_updates`) | **Bloqueado** | Próprio workspace | Todos + conversão em tarefa interna |
| `admin_dev_tasks`, `plans`, `platform_settings` | Bloqueado | Leitura de `plans` | Controle total |
| **Private Business (18+)** (`private_business_*`) | **Bloqueado** | Somente se `adult_age_affirmed = true` AND `private_business_authorized = true` | **Sem acesso irrestrito aos pacotes/limites privados** |
| Denúncias de abuso (`abuse_incident_reports`) | N/A | Cria e acompanha próprias | Investiga e resolve |

## 3. Direitos da Titular Implementados
1. **Acesso e correção**: `/configuracoes` e `/assistente`.
2. **Portabilidade (Exportação integral)**: `GET /api/settings/export` baixa JSON completo com todas as entidades do workspace.
3. **Eliminação definitiva**: `DELETE /api/settings/account` (com confirmação `"EXCLUIR MINHA CONTA"`) remove arquivos físicos e executa `ON DELETE CASCADE`.
4. **Revogação de consentimento IA**: alternável a qualquer momento sem perder acesso aos demais módulos.
5. **Retenção configurável**: `profiles.data_retention_days` (padrão 365 dias).

> **Aviso Jurídico:** Antes do lançamento comercial amplo (especialmente para a categoria 18+ e cobrança recorrente), recomenda-se revisão formal dos Termos de Uso, Política de Privacidade, fluxo de aferição etária e políticas do provedor de pagamentos por assessoria jurídica especializada.
