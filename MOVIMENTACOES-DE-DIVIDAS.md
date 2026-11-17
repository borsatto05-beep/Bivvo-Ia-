# Abatimentos e acréscimos em transações normais

Abra uma despesa pendente no extrato, no início ou na agenda. Os botões no rodapé do detalhe permitem **Abater pagamento** ou **Acrescentar à dívida**, sem usar o módulo de empréstimos.

- Dívida de R$ 800 e abatimento de R$ 100: saldo devedor R$ 700, situação pendente.
- Dívida de R$ 800 e acréscimo de R$ 100: saldo devedor R$ 900, situação pendente.
- Ao pagar o saldo restante, a dívida fica paga. Um novo acréscimo reabre a pendência.
- Cada movimento registra tipo, valor, data, forma e observação. O estorno preserva o registro e recalcula os saldos; para corrigir um movimento, estorne e registre o correto.
- Pagamentos não podem ultrapassar o saldo devedor. São aceitas datas até hoje. Caso dois aparelhos registrem pagamentos simultâneos que, juntos, excedam a dívida, ambos são preservados e o crédito excedente aparece no detalhe.

O abatimento desconta do saldo na data escolhida e reduz o valor pendente, sem criar outra transação no extrato. Os relatórios somam a parte paga e o saldo pendente sem duplicar o gasto. Todo o histórico fica dentro da transação original. Os cálculos de caixa e relatórios leem esse histórico diretamente, sem criar linhas adicionais. Ao abrir dados da versão anterior, os lançamentos derivados são removidos e o histórico original é preservado.

Ao acrescentar um valor, é obrigatório responder **Adicionar o valor ao saldo?**: **Sim, adicionar ao saldo** ou **Não, só aumentar a dívida**. A opção Sim afeta o caixa sem contar como renda e sem criar uma transação separada. Para juros ou encargos, escolha Não.

Depois do primeiro movimento, **Editar** altera descrição, vencimento, categoria e observação; alterações de valor e quitação passam pelo histórico. A exclusão da dívida inclui seus lançamentos de caixa e pede confirmação. O botão Desfazer recupera a dívida e o histórico com novos identificadores.

A função se aplica a despesas normais fora do cartão, incluindo ocorrências de contas fixas e boletos. Não modifica compras no crédito, pagamentos de cartão, investimentos, nem contratos do módulo de empréstimos. Em uma conta fixa, só a ocorrência movimentada muda; as próximas continuam com o valor padrão.

## Validação e publicação

- `npm run build`
- `npm test`
- Com as dependências de desenvolvimento instaladas e o servidor `python scripts/serve.py` aberto: `node tests/debt-browser.cjs`.

Não requer migração SQL: usa campos adicionais no payload financeiro já existente e funciona nos perfis pessoal e empresarial. Publique o `dist` reconstruído e as funções pelo fluxo habitual. Esta branch inclui as correções anteriores de `fix/duplicacao-cobranca-convites`.
