# Correções: pacote, exclusão e convites

A raiz do repositório é a fonte do app. A cópia aninhada `bivvo_work/` foi removida; seu conteúdo anterior permanece no histórico Git. O build e o .gitignore impedem a reintrodução dessa cópia no pacote.

## Ordem para publicar

1. No SQL Editor do projeto Supabase, aplicar `supabase-family-invite-atomic.sql`, após as migrações existentes de família e monetização.
2. Publicar o código desta revisão pelo fluxo habitual do Netlify (`npm run build`).
3. Conferir o aceite de convite Família e a exclusão com uma conta de teste e assinaturas de homologação.

A migração cria somente uma função, com execução restrita a `service_role`. Ela bloqueia convite e família e confirma vaga, validade e uso único na mesma transação. Sem essa migração, o aceite falha com segurança; não há retorno ao fluxo antigo.

A exclusão consulta todas as assinaturas locais, confirma no Mercado Pago e cancela as que ainda não estão canceladas, inclusive pendentes e pausadas. Só depois exclui o usuário. Falhas do banco ou do provedor preservam a conta. Se uma tentativa cancelar parte das assinaturas e falhar, a próxima continua com segurança. A configuração `MERCADOPAGO_ACCESS_TOKEN` já usada na cobrança é necessária para contas com assinaturas.

Os testes de service worker agora consultam a versão de `package.json`, em vez de fixar 11.88.0.

As verificações locais usam simulações das APIs. Não executam cobranças, exclusões reais ou migrações no banco de produção.
