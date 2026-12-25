# Controles defensivos e integridade

supabase-security.sql 10–11 e 28–31 declara RLS forçada e acesso por titular. js/store.js 106–111 compara identificador ao ler cache. js/cloud.js 607–649 preserva pendências diante de erro. netlify/functions/b3-assets.js 10–19 verifica método, formato de busca, configuração, limite e timeout.

Prioridade alta para falhas de persistência e cache descritas nos itens 4 e 5. Antes de publicar, conferir em homologação se políticas implantadas correspondem às declaradas, validar ciclo de sessão e recuperação com dados fictícios. Registrar resultados sem identificadores pessoais. Não houve acesso ao banco ativo, credenciais, produção ou contas reais. Esta revisão documental não certifica segurança.

## Atualização após aprovação

Primeira implementação dos itens 1–7 em revisão. Passaram 115 suítes locais. Itens 8–10 pendentes. Consulte a seção final de RELATORIO_DE_TESTES.md para arquivos, evidências e limites. Sem publicação.
