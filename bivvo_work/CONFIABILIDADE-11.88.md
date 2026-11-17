# Bivvo 11.88 — confiabilidade, cotações e conferência de saldo

## Entrega

- Investigação das 31 suítes que falhavam: reconciliação dos arquivos de servidor antigos com as implementações já existentes no repositório do Bivvo, preservando as notificações 11.86/11.87 e o indicador de lucro/prejuízo.
- “Meu saldo não bate” no Início pessoal e empresarial: composição completa, itens fora do saldo, comparação com o saldo informado e indícios de repetições. A tela é somente leitura até a pessoa escolher e confirmar um ajuste no formulário existente.
- A composição e o saldo usam a mesma função financeira. Principal do Capital, juros, cartão e pagamento de fatura conservam as regras anteriores.
- Listas da conferência carregam em grupos de 50 ao abrir, sem montar milhares de linhas escondidas.
- Cotações com origem e horário do preço separado do horário da consulta; preços manuais identificados. Uma consulta sem horário não é apresentada como preço atualizado agora.
- Validação de ticker, moeda e preço antes de substituir dados; falhas conservam o preço anterior, mostram aviso por ativo e informam atualização parcial.
- Campo opcional para informar a cotação por cota manualmente. Cotação não altera quantidade ou custo de compra.
- Ao trocar o ticker, o preço do ticker anterior não é reaproveitado. Respostas tardias e troca de conta/espaço não aplicam preços no investimento errado.
- Botão flutuante “Adicionar lançamento” restaurado em todas as abas da aplicação, incluindo Início, mantendo o contexto pessoal/Empresa/Casal.
- Agenda semanal retirada da aba Capital, conforme solicitado. A agenda do Calendário e as notificações dos empréstimos permanecem.
- Estado de sincronização mais claro, com horário da confirmação da nuvem; mensagens de falha/pendência não afirmam que houve gravação definitiva no aparelho.

## Correções recuperadas na revisão

A base enviada tinha uma interface 11.85 mais completa e vários arquivos de servidor antigos. As correções históricas foram recuperadas do próprio projeto, referência origin/fix/billing-checkout (commit 311f91c), e verificadas com os testes existentes. Foram conciliados 15 arquivos de servidor; o módulo de cotação recebeu as correções adicionais desta versão.

- Cobrança: planos e preços coerentes com o catálogo atual, checkout mensal/anual, tratamento de erros e cancelamento de assinatura pendente quando não é possível registrar o checkout.
- Reconciliação de cobrança: indisponibilidade do provedor não revoga acesso pago por engano; pagamentos antigos não renovam o acesso indefinidamente.
- Webhooks: assinatura validada, janela de repetição, identificação consistente e controle de concorrência/nova tentativa.
- Exclusão de conta: senha realmente recente e verificação de MFA, com bloqueio quando a segurança não pode ser verificada.
- Histórico compartilhado: paginação completa, isolamento de membros e falha explícita em vez de apresentar total parcial.
- Scanner: parser e validações compatíveis com o frontend e os testes; privacidade preservada.
- Planos/cotas, origem e atividade no Admin, APIs de lista de compras e rastreamento consentido recuperados.
- Rotas API de homologação, acesso permanente existente e captura rápida restauradas.
- Ofertas não reapresentam a pessoa a um recurso já disponível no seu plano.
- Atalhos de compra e cenários do Copiloto restaurados na área da IA.
- Política de conteúdo do frontend reconciliada com a configuração já existente no repositório, incluindo o scanner WASM e serviços de medição condicionados a consentimento. Não foi liberado unsafe-inline para scripts.

## Antes de publicar

Esta entrega é o projeto completo. Nenhuma alteração foi aplicada ao banco ou site de produção nesta tarefa.

1. **No Supabase do Bivvo**, execute `supabase-hardening-11-43.sql` se ainda não executou essa revisão. O script é transacional e repetível: prepara a verificação de MFA e o controle seguro dos webhooks. Não apaga lançamentos. É importante aplicar antes do novo servidor, pois a ausência dessas funções bloqueia exclusão/webhooks com segurança em vez de aceitar operações sem verificação.
2. Confira as variáveis existentes na Netlify: `SUPABASE_SECRET_KEY` ou a chave legada `SUPABASE_SERVICE_ROLE_KEY`; `MERCADOPAGO_ACCESS_TOKEN`; **`MERCADOPAGO_WEBHOOK_SECRET`** com o segredo correspondente ao webhook configurado na conta Mercado Pago; e as VAPID já utilizadas. O segredo de webhook agora é exigido pela implementação recuperada. Não altere as chaves VAPID existentes.
3. Para cotações automáticas dos FIIs, configure **`BRAPI_API_KEY`** com um token e cobertura válidos para os ativos. Sem ele, a interface mantém os dados anteriores com aviso e permite cotação manual. Esta atualização não fornece uma assinatura de dados nem promete preços em tempo real.
4. Se a instalação ainda rejeita os planos Casal, Capital ou Empreendedor no checkout, aplique `supabase-billing-planos-fix.sql`. As migrações históricas de famílias, lista de compras e planos continuam incluídas no projeto; não recrie tabelas ou rode indiscriminadamente todos os SQLs antigos.
5. Publique pela integração Git ou Netlify CLI com build: `npm run build`, saída `dist`, Functions em `netlify/functions`. Arrastar apenas `dist` não publica as Functions.
6. Depois da publicação, valide com uma conta de teste: login, conferência de saldo, cotação, cadastro/edição de investimento, notificações e as áreas que utiliza. Cobranças reais e exclusão de conta não foram executadas para teste.

A central de notificações e outras ideias do roteiro não foram adicionadas nesta etapa: esta versão conclui a revisão de confiabilidade, cotações e conferência de saldo proposta como próximo trabalho, além dos dois ajustes de interface pedidos durante a execução.

## Como testar no app

- Início → **Meu saldo não bate**: veja os totais e abra os lançamentos que compõem o valor. Digitar o saldo do banco apenas calcula a diferença; não grava ajuste automaticamente. Ajustes explícitos aceitam valores negativos e não gravam quando o campo está vazio.
- Metas e investimentos → **Atualizar cotações**: cada ativo mostra a origem e a referência do preço. Falhas não ganham um horário fictício de cotação.
- Editar investimento → **Consultar cotação** ou informar cotação por cota: o preço de compra continua independente.
- Confira o “+” flutuante no Início e nas demais abas; Casal mantém o formulário do espaço compartilhado.
- Abra Capital: a faixa de Agenda da semana foi removida. Os avisos de vencimento continuam configurados em Você → Preferências → Avisos e lembretes.

## Testes e limites

Consulte `TESTES-CONFIABILIDADE-11.88.md`. A suíte completa passou, mas isso não substitui a validação em produção e em aparelho. A conta Supabase acessível nesta sessão não é o projeto Bivvo; por isso não foram aplicados SQLs nem verificados dados reais desse banco. O envio de push, a resposta real da brapi e a reconciliação de pagamentos foram simulados nos testes. O APK preservado não foi recompilado.
