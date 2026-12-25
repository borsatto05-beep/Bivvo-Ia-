# Verificações locais

Node 24.24.0. Passaram 25 arquivos .mjs distintos. Seleção em tests por nome com expressão loan|capital|investment|number-parsing|b3-assets|recurring-month|budget|invoice, mais sync-hardening.test.mjs. O teste de números exige 1.000 como mil também para quantidades. Não cobre reabertura com três casas.

Passou também o cenário em memória do patch month-committed-expenses, importado da árvore local. Dezembro total 1.400, direto 1.200, crédito 200, janeiro 150. scripts/verify-dist.mjs passou. A checagem git apply --check falhou por divergência com a cópia local.

Falhou tests/loans-month.test.cjs antes das asserções por import em contexto de script. O executor padrão não inclui os 15 arquivos .cjs. Separar testes de navegador dos unitários.

Provas isoladas com valores artificiais em AUDITORIA_GERAL, itens 1, 2 e 7. Cinco simulações de B3 pelo agente de back-end incluem respostas 500 e 502 com cache público e dados inválidos com 200. O teste existente verifica timeout e limitador por texto. Há timeout de 12 s por chamada, sem medição do tempo total.

Pendentes suíte integral, edição ponta a ponta, dispositivo real, regressão offline e ambiente isolado do banco. Não houve build ou publicação.

## Primeira implementação aprovada • base 295e273

Itens 1 a 7 em revisão após validação automatizada. Itens 8 a 10 continuam pendentes. Esta atualização substitui o estado inicial do plano. Sem publicação.

- Financeiro • js/util.js e js/views/{forms,loans,plans,family,company-education}.js. Taxas e cotas aceitam ponto ou vírgula decimal. Estoque mantém milhar. Entradas malformadas são verificadas nos campos tratados. Custo e data de aportes vinculados ficam protegidos na edição de posição. Não corrige divergências anteriores.
- Persistência • js/store.js e js/cloud.js. Aviso de pendência quando falha o cache, nova tentativa após sincronizar e proteção contra envio repetido. Fechamento forçado com falha dupla ainda pode perder alterações em memória.
- B3 • netlify/functions/b3-assets.js. Cache de 15 minutos só para respostas válidas. Falhas sem cache. Timeout mantido em 12 segundos.
- QA • scripts/test.mjs inclui .test.cjs. Teste mensal de empréstimos cobre virada de ano. Ajustados caminhos Windows em seis suítes. Incluídos testes de despesas mensais, ida e volta de valores e falhas de sessão. Ampliado o teste da B3.
- Evidência • 115 suítes Node passaram, zero falhas em duas rodadas integradas isoladas. Build com 302 arquivos públicos e 177 recursos de pré-cache. Serviços simulados, sem banco real. Pendentes validação em celular, navegador, homologação e revisão de dados históricos. Sem commit ou deploy.

## Segunda etapa • execução local

Itens 8–10 implementados. A busca de ativos em js/views/forms.js invalida respostas antigas ao editar, limpar ou selecionar. js/ui.js, js/views/cards.js e js/views/budget-report.js identificam filtros e barras e informam o excesso. js/views/admin.js trata foco, saída e retorno nos diálogos de ajuda e jornada.

118 suítes Node passaram sem falhas, incluindo accessible-controls, admin-dialog-focus e asset-search-order. Build local gerou 302 arquivos públicos com 177 recursos em pré-cache.

No Edge com perfil temporário e rede simulada, o erro de ordem da busca ocorreu antes da mudança em 360, 390 e 1280 px. Após a mudança as três larguras passaram em busca invertida, limpeza de campo, gravação de 1,125 cota por R$ 11,25, seleção por seta, barra com texto de 120% e diálogo de ajuda com Tab, Escape e retorno do foco. Componentes carregados isoladamente com CSS do aplicativo. A jornada administrativa foi coberta apenas por teste simulado. Sem aparelho físico, leitor de tela ou integração com serviços reais. Sem publicação.
