# Bivvo 11.87.1 — lucro ou prejuízo no topo

A faixa superior de Metas e investimentos agora mostra quatro indicadores: Total acumulado, Guardado em metas, Investido e Lucro / prejuízo.

O resultado usa o mesmo motor da carteira: valor atual dos investimentos menos custo de compra, com centavos e sinal. Verde para lucro, vermelho para prejuízo e neutro para zero. Metas guardadas não são somadas ao lucro. A faixa usa quatro colunas em telas maiores e duas em celulares.

O subtítulo “Pelas cotações salvas” indica a referência do cálculo. Esta alteração não atualiza nem corrige as cotações: preços desatualizados continuam produzindo um resultado diferente da corretora. Nenhum dado financeiro foi alterado e nenhum preço foi preenchido com base em imagens.

Arquivos alterados: js/views/plans.js, app.css e metadados de versão; dist recompilado.

Verificação: sintaxe do módulo passou; build e grafo de imports passaram. Conferência do motor com os números dos prints: +R$ 6,57 com os preços salvos exibidos pelo Bivvo; -R$ 42,73 com os preços exibidos na corretora; R$ 0,00 com carteira vazia. Cálculos executados apenas em dados de teste locais. Não houve inspeção visual em aparelho ou publicação em produção. As 31 falhas herdadas documentadas anteriormente não foram tratadas nesta alteração de interface; não foi repetida a suíte geral para esta mudança pequena.

Publicar o projeto completo com as Functions preserva as notificações 11.86/11.87. Não há novo SQL ou variável de ambiente.
