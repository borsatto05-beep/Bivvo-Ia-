# Testes — Bivvo 11.86

## Funcionalidade nova

PASSOU: 12 cenários de notifications-1186.test.mjs.

- Semana de segunda a domingo, inclusive virada de mês/ano e rejeição de datas inválidas.
- Entradas, despesas, faturas e empréstimos, sem repetir a compra no cartão como saída adicional.
- Parcelas futuras, pagamento parcial, quitação, renovação e itens excluídos.
- Contas e receitas recorrentes, pausa, ocorrência apagada e quitação antecipada.
- Todos os compromissos hoje/amanhã, resumo independente e ausência de bloqueio por plano.
- Privacidade dos nomes/valores e controles de horário, empréstimos e resumo.
- UTC zero, fuso IANA e horário de verão.
- Duplicidade por conta/aparelho/evento/dia, incluindo oito tentativas concorrentes.
- Recuperação de reserva abandonada e nova tentativa após erro.
- Falha do histórico impede envio sem controle de duplicidade.
- RLS e ausência de chaves privadas nos novos módulos públicos.
- 10 mil lançamentos e 100 contratos: cerca de 73–92 ms neste ambiente, sem mutar o estado original.

PASSOU: notifications-cron-1186.test.mjs.

- Execução integrada da Function com banco e provedor de push simulados: resumo, entrada no dia e empréstimo no dia anterior no mesmo ciclo.
- Segunda execução não reenviou nada.
- No dia seguinte, consulta os pagamentos atualizados; envia somente a parcela pendente.
- Isolamento entre duas contas: nenhum aparelho recebe mensagens da outra.
- Pacote isolado com functions/ e lib/, sem fontes externas: importa o motor ESM e calcula os avisos corretamente.

## Regressão da base

O ZIP original mistura fontes antigas com dist 11.85. Antes das mudanças, os testes sobre a raiz original deram 31 suítes aprovadas e 61 falhas. Reconstituindo as fontes dos bytes originais de dist para uma base coerente 11.85: 60 aprovadas, 32 falhas.

Resultado da entrega: 63 suítes aprovadas e 31 falhas. Nenhuma nova suíte falhou em relação à base 11.85 reconstituída. O teste de evolução dos investimentos passou após preservar a melhoria mais recente que estava na raiz.

As falhas herdadas são de outras áreas; não declarei o app inteiro como livre de erros. Não alterei testes para fazê-las passar. Atualizei somente expectativas de versão pública nos testes de metadados afetados pelo incremento de versão.

### Suítes herdadas ainda falhando

- admin-activity-1174.test.mjs
- admin-user-journey-1180.test.mjs
- admin-user-origin-1178.test.mjs
- assistant-direction-11426.test.mjs
- assistant-quality-1149.test.mjs
- billing-checkout.test.mjs
- billing-hardening.test.mjs
- block-f-copilot.test.mjs
- console-clean-11722.test.mjs
- console-fix-11424.test.mjs
- conversion-engine.test.mjs
- couple-demo-shopping-1156.test.mjs
- couple-paid.test.mjs
- demo-data.test.mjs
- distribution-1142.test.js
- gemini-chat.test.mjs
- permanent-capital-1161.test.mjs
- plan-testing-1150.test.mjs
- plans-1147.test.mjs
- plans-ai-1148.test.mjs
- profile-quickcapture-1155.test.mjs
- quick-capture-server-1155.test.mjs
- receipt-scan-114210.test.mjs
- receipt-scan-11427.test.mjs
- receipt-scan-11428.test.mjs
- reliability-family-history.test.mjs
- scan-handler-hardening.test.mjs
- scan-hardening.test.mjs
- security-hardening.test.mjs
- version-auth-11422.test.mjs
- webhook-hardening.test.mjs

## Build e verificações finais

- npm run build: passou; 248 arquivos públicos e 132 recursos no precache.
- Grafo de imports do dist verificado pelo build: passou.
- Verificação de sintaxe dos arquivos JavaScript modificados: passou.
- Integridade e composição do ZIP: verificadas antes da entrega.
- As fontes e o dist entregues usam a versão 11.86.0; o cache do service worker deriva do conteúdo.

## Limites da verificação

- Não executei os SQLs no Supabase real: não há credenciais de produção nesta tarefa. A revisão de SQL/RLS foi estática e as operações foram simuladas nos testes.
- Não enviei push a celulares reais. VAPID, permissões do aparelho, entrega APNs/FCM, atraso do sistema e agendamento real dependem da implantação.
- Tentei a conferência visual pelo navegador remoto, mas ele não alcançou o servidor local (ERR_CONNECTION_REFUSED). Não houve validação visual real em desktop/iPhone/Android nesta tarefa. Os estilos móveis foram preparados, mas a inspeção em aparelho continua necessária.
- Não foi feito pentest em produção. Os testes defensivos locais verificaram isolamento de conta, privacidade, concorrência, falhas fechadas e exposição de segredos nos módulos novos.
- Nenhuma transação real, cobrança, baixa de conta ou alteração financeira foi executada.
