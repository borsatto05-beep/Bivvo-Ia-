# Bivvo 2.0 • Diagnóstico para decisão

Recomendo suspender a publicação até validar a edição de investimentos. A falha de conversão foi reproduzida. Não há evidência de dano em contas reais. Base local 11.88.2, Git 36eed63, com 30 arquivos modificados e quatro novos antes da auditoria.

Aplicação web em JavaScript modular, CSS, service worker e empacotamento Android via Capacitor. Views usam componentes comuns e estado local, sincronizado com Supabase. Funções Netlify intermediam serviços como a consulta de ativos. scripts/build.mjs gera dist e o motor de notificações. Não editar cópias geradas isoladamente. Verificação de dependências de dist passou, sem garantia de igualdade com as fontes. Orçamento estático de desempenho passou. Sem medição de latência real.

## Dez prioridades
### 1. CRÍTICO · Cotas e rendimento ao reabrir
Conversão reproduzida. 1,125 vira número 1.125 e o texto reaberto vira 1125. A R$ 10, custo de R$ 11,25 passaria a R$ 11.250. Fluxo visual pendente.

Evidência em js/views/forms.js 684,691,735–752 e js/util.js 42–51.

### 2. ALTO · Juros e margens ambíguos
Ponto com três casas indica milhar. Sobre R$ 1.000, 1.125% e 1,125% resultam em R$ 11.250 e R$ 11,25. A edição dedicada já preenche com vírgula. Estoque aceita milhar por contrato.

Evidência em js/views/loans.js 93,110–112,140 e plans.js 533–534 e company-education.js 181–193.

### 3. ALTO · Aporte e extrato podem divergir
Editar custo de 100 para 120 não ajusta o lançamento vinculado neste fluxo. Histórico prioriza o extrato.

Evidência em js/views/forms.js 741–756 e js/investment-evolution.js 9–18.

### 4. ALTO · Gravação local silenciosa
Exceção de quota é ignorada. Falha simultânea da nuvem e fechamento da aba podem perder pendências. Perda não reproduzida.

Evidência em js/store.js 106–109 e js/cloud.js 607–649.

### 5. ALTO · Erros da B3 com cache público
Erros permitem cache de 900 s. JSON nulo com HTTP 200 preserva 200 e objeto vazio retorna lista vazia. O fallback depende de erro. Não se confirmou armazenamento em CDN.

Evidência em netlify/functions/b3-assets.js 7–24 e js/views/forms.js 666–672.

### 6. ALTO · Teste mensal de empréstimos inoperante
Executor ignora .cjs. Execução direta falha ao interpretar import na máquina virtual antes das asserções.

Evidência em scripts/test.mjs 4 e tests/loans-month.test.cjs.

### 7. MÉDIO · Entradas malformadas
1-2 vira 12 e 1.2.3 vira 12,3. Conversão isolada, sem confirmação de gravação.

Evidência em js/util.js 25–44.

### 8. MÉDIO · Sugestões antigas de ativos
Resposta lenta pode substituir resultado recente. O atraso de 300 ms não garante ordem.

Evidência em js/views/forms.js 709–714.

### 9. MÉDIO · Filtros e barras sem contexto suficiente
Abas sem navegação por setas. Barras sem nome próprio limitam valor anunciado a 100%.

Evidência em js/ui.js 145–163 e js/views/extrato.js 38–42 e cards.js 94,116.

### 10. MÉDIO · Foco nos diálogos administrativos
Sobreposições sem comportamento completo de diálogo no trecho analisado.

Evidência em js/views/admin.js 31–37,718–732.

## Limites
Amostra dirigida, sem homologação completa. Consultar RELATORIO_DE_TESTES.md e RELATORIO_DE_SEGURANCA.md. Quatro agentes cobriram dez funções. Não houve dez revisões independentes.
