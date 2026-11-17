# Bivvo 11.87 — Missão do dia

## Comportamento

Uma notificação de engajamento por dia, em horário escolhido em Você → Preferências → Avisos e lembretes. Usa o horário do lembrete diário anterior (20h por padrão). Os lembretes de vencimento continuam separados, no horário financeiro definido anteriormente.

Na segunda-feira, com resumo semanal ligado, ele substitui a Missão do dia. Ambos usam a mesma chave de entrega por data/aparelho: até uma mudança de preferência depois do resumo não gera outro convite no mesmo dia.

A missão depende dos dados atuais:

- Cadastro vazio: registrar a primeira movimentação.
- Contas/faturas pendentes em atraso: revisar os pagamentos e a previsão.
- Risco projetado nos próximos sete dias: revisar o planejamento antes de novos gastos. É apresentado como previsão, nunca certeza de falta de dinheiro.
- Registros antigos: atualizar o que mudou, sem inventar que a pessoa ficou dias sem abrir o aplicativo.
- Registro já feito hoje: análise em vez de pedir outro registro.
- Cartões: revisar faturas e limite comprometido.
- Metas: conferir o avanço real; quando próximas da conclusão, mostrar percentual e valor restante somente se valores nos avisos estiverem autorizados.
- Empréstimos: consultar parcelas pendentes dos próximos sete dias e registrar apenas recebimentos que realmente chegaram.
- Sexta: revisar o planejamento do fim de semana.
- Sábado: simular o impacto de uma compra.
- Domingo: revisar as despesas registradas na semana.

As mensagens alternam conforme dia e contexto. Não há promessa de que cada pessoa receberá exatamente a mesma tarefa de terça/quarta: pendências e risco financeiro têm prioridade. Não é necessário criar um novo gasto ou fazer um aporte para completar uma tarefa.

## Controles

- Ligar/desligar “Missão do dia” sem desligar os vencimentos.
- Escolher horário de 00h a 23h.
- “Ver prévia da Missão do dia” calcula a mensagem a partir dos dados atuais, sem enviar push ou criar lançamentos. Na demonstração usa somente os dados fictícios do modo demo.
- “Mostrar valores nos avisos” mantém o comportamento de privacidade: desligado, oculta nomes de metas, valores e percentuais.
- Ao tocar, abre diretamente a previsão, cartões, metas, empréstimos, registro rápido ou simulador correspondente.
- Empresa usa seu próprio espaço de dados; missões de custos e simuladores têm destinos empresariais próprios.

## Instalação

1. Publique o projeto completo com build e Netlify Functions. netlify.toml está configurado para npm run build e saída dist. Arrastar somente dist não instala o agendador.
2. Preserve as chaves VAPID e a configuração Supabase existentes. Não é preciso trocar as chaves.
3. Se já ativou a versão 11.86 e executou seu SQL, não há SQL novo nesta versão. Se ainda não ativou os avisos, siga NOTIFICACOES-11.86.md: supabase-push.sql e depois supabase-notificacoes-semanais.sql.
4. Abra Você → Preferências → Avisos e lembretes, mantenha Missão do dia ligada e escolha o horário. Ative os avisos neste aparelho se ainda estiverem desligados. Use a prévia e o teste de push.

A notificação funciona com o aplicativo fechado quando o aparelho, o navegador, o banco e as Functions estiverem configurados. O sistema operacional pode atrasar a entrega. No iPhone, é necessário PWA instalado na Tela de Início com permissão (iOS 16.4+). O APK antigo preservado no ZIP não foi recompilado.

## Implementação

- Novo módulo puro js/daily-mission.js, compartilhado entre prévia e servidor.
- push-cron troca o aviso genérico anterior pela missão atual e mantém os avisos de vencimento.
- A mesma tabela técnica push_deliveries evita duplicidade. Não guarda o conteúdo financeiro.
- Nenhuma consulta a IA externa, nenhum custo de geração de texto por usuário e nenhuma gravação automática de movimentação.
- Saldo e previsão aceitam uma data de referência opcional para respeitar o dia local no servidor. Chamadas anteriores conservam o comportamento padrão.
- O build gera novamente netlify/lib/notification-engine a partir dos módulos compartilhados e atualiza os arquivos públicos/offline.

## Testes

- 15 cenários da Missão do dia passaram: calendário, destinos, configurações independentes, tarefas já feitas, retorno, pendências e baixa, faturas, metas, privacidade, empréstimos, dados excluídos, horário zero, repetição na segunda-feira, Empresa, payload, risco financeiro e desempenho.
- 12 cenários anteriores de notificações passaram.
- Cron integrado e empacotamento isolado anteriores passaram.
- Suíte geral: 64 suítes passaram e 31 falharam. São as mesmas 31 falhas já documentadas na versão 11.86; nenhuma nova suíte falhou nesta atualização.
- Build: passou, 249 arquivos públicos e 133 recursos no precache.
- Sintaxe dos módulos alterados e grafo de imports: passaram.
- Cálculo de missão com 10 mil registros: aproximadamente 52–58 ms neste ambiente, sem alteração do estado original.
- ZIP completo validado por CRC e presença dos arquivos necessários.

Os testes de push e banco usam simulações. Nenhuma notificação real foi enviada nesta tarefa, nenhum SQL foi executado em produção e o site não foi publicado. A inspeção visual em navegador/aparelho não foi executada nesta atualização; o navegador remoto não alcançou o servidor local na tentativa anterior. Depois do deploy, confirme a entrega real no celular.

Consulte TESTES-NOTIFICACOES-11.86.md para a lista das falhas herdadas e os limites de verificação da base.
