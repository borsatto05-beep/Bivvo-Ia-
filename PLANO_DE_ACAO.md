# Plano sujeito à aprovação

Primeira entrega proposta para proteger valores e recuperar cobertura. Começar 1 e 6 em paralelo com 4 e 5. Antes de mudar conversões, escrever casos que falham hoje. Validar 2 e 7 depois da convenção, 3 após definir conciliação. Depois tratar 8–10.

| ID | Entrega | Responsável | Dias-pessoa | Depende de |
| --- | --- | --- | --- | --- |
| 1 | Cotas e rendimento ao reabrir | Financeiro | 1–2 | Convenção decimal |
| 2 | Juros e margens ambíguos | Financeiro | 1 | 1 |
| 3 | Aporte e extrato podem divergir | Financeiro | 1–2 | Política de correção |
| 4 | Gravação local silenciosa | Back-end | 0,5–1 | Ambiente isolado |
| 5 | Erros da B3 com cache público | Back-end | 0,5–1 | Simulação local |
| 6 | Teste mensal de empréstimos inoperante | QA | 0,5 | Nenhuma |
| 7 | Entradas malformadas | Financeiro | 0,5 | 1 |
| 8 | Sugestões antigas de ativos | Interface | 0,5 | 5 |
| 9 | Filtros e barras sem contexto suficiente | Interface | 1 | Teste mobile |
| 10 | Foco nos diálogos administrativos | Interface | 0,5 | Teste mobile |

Total de 7 a 10 dias-pessoa para correções, mais 1–2 para revisão e regressão, sem prazo de publicação. Estimativas preliminares. Revisão cruzada entre financeiro e back-end e validação de interface por QA. Preservar alterações locais em linha de base separada antes de integrar. Reverter apenas commits de cada entrega. Reverter código não desfaz dados já gravados. Nenhuma migração ou reparação automática de histórico.

## Atualização após aprovação

Primeira implementação dos itens 1–7 em revisão. Passaram 115 suítes locais. Itens 8–10 pendentes. Consulte a seção final de RELATORIO_DE_TESTES.md para arquivos, evidências e limites. Sem publicação.

## Segunda etapa

Itens 8–10 implementados e verificados localmente. 118 suítes passaram. Busca, filtros, barra e ajuda passaram em três larguras no Edge. Homologação em dispositivo e leitor de tela pendentes. Detalhes em RELATORIO_DE_TESTES.md.
