# Critérios de aceite • PENDENTE de aprovação

| ID | Prioridade | Item | Verificação |
| --- | --- | --- | --- |
| 1 | CRÍTICO | Cotas e rendimento ao reabrir | Salvar duas vezes sem mudanças preserva quantidade, taxa e custo. |
| 2 | ALTO | Juros e margens ambíguos | Separar taxa, quantidade e dinheiro. Conferir criação, edição, renovação e simulador com prévia. |
| 3 | ALTO | Aporte e extrato podem divergir | Distinguir correção de aporte e valorização. Reconciliar data e valor sem duplicar ou reescrever histórico silenciosamente. |
| 4 | ALTO | Gravação local silenciosa | Simular quota e rede indisponíveis. Mostrar pendência e confirmar recuperação após reconexão. |
| 5 | ALTO | Erros da B3 com cache público | Cache apenas no sucesso válido. Falhas sem cache, formato inválido com 502, lista vazia válida distinta de indisponibilidade. |
| 6 | ALTO | Teste mensal de empréstimos inoperante | Executar teste com módulos reais no conjunto padrão e verificar fronteira dezembro/janeiro. |
| 7 | MÉDIO | Entradas malformadas | Rejeitar sinais internos e agrupamentos inválidos mantendo 50,00- e formatos suportados. |
| 8 | MÉDIO | Sugestões antigas de ativos | Inverter ordem das respostas e limpar campo durante espera. Só o último termo pode aparecer. |
| 9 | MÉDIO | Filtros e barras sem contexto suficiente | Testar teclado e leitor de tela com dois cartões e consumo de 120%. Anunciar excesso e identificar cartão. |
| 10 | MÉDIO | Foco nos diálogos administrativos | Reutilizar padrão de js/ui.js 43–85. Testar Escape, contenção e retorno do foco e TalkBack. |

## Atualização após aprovação

Primeira implementação dos itens 1–7 em revisão. Passaram 115 suítes locais. Itens 8–10 pendentes. Consulte a seção final de RELATORIO_DE_TESTES.md para arquivos, evidências e limites. Sem publicação.

## Segunda etapa

Itens 8–10 implementados e verificados localmente. 118 suítes passaram. Busca, filtros, barra e ajuda passaram em três larguras no Edge. Homologação em dispositivo e leitor de tela pendentes. Detalhes em RELATORIO_DE_TESTES.md.
