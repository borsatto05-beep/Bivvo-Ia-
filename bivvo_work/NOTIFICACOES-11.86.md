> Documento da base 11.86. A entrega atual é 11.87 e inclui a Missão do dia, descrita em MISSAO-DO-DIA-11.87.md.

# Bivvo 11.86 — resumo semanal e vencimentos

## O que foi implementado

- Resumo toda segunda-feira, com pendências de segunda a domingo: receitas, despesas, faturas e contratos/parcelas de empréstimos.
- Notificação individual um dia antes e no dia de cada vencimento, sem limitar a apenas um compromisso.
- Horário padrão 8h, ajustável em Você → Preferências → Avisos e lembretes. O lembrete inteligente diário preserva seu horário anterior.
- Empréstimos com principal e juros, parcelas pagas/parciais, renovação e quitação. Usa o vencimento real de cada parcela e o restante a receber.
- Agenda completa no Calendário e agenda de empréstimos na aba Capital/Empréstimos, com navegação semanal.
- Faturas representam a saída de caixa: compras no crédito não geram uma segunda despesa no resumo.
- Valores e nomes ocultos na tela bloqueada por padrão; controles de resumo, vencimentos e empréstimos.
- Leitura do estado atual salvo na conta pelo servidor, sem depender de digest antigo nem de reabrir o app diariamente.
- Controle de duplicidade por conta, aparelho, evento e data, com reserva concorrente, recuperação de reserva abandonada e novas tentativas em falhas.
- Funcionamento sem restrição por plano para os lembretes de dados já cadastrados. Os controles de acesso existentes do app permanecem.

O resumo usa apenas valores ainda pendentes. Ao tocar no aviso, a lista no app mostra todos os itens, nomes, valores e datas; uma notificação do sistema tem espaço limitado e pode ser cortada pelo aparelho.

Previsões de empréstimos incluem devolução do principal: isso não é renda nova nem saldo garantido. Nenhum lembrete dá baixa ou movimenta dinheiro automaticamente.

## Ativação — necessária após publicar

1. Faça uma cópia de segurança do seu projeto e do banco.
2. No Supabase, SQL Editor, execute supabase-push.sql caso ainda não tenha configurado notificações. Depois execute supabase-notificacoes-semanais.sql. São scripts idempotentes e não apagam lançamentos.
3. Preserve no Netlify as variáveis existentes SUPABASE_SECRET_KEY (ou SUPABASE_SERVICE_ROLE_KEY), VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY e VAPID_SUBJECT. Não troque as chaves VAPID já usadas pelos aparelhos. Nenhum segredo foi incluído neste ZIP.
4. Publique o projeto completo por Git integrado à Netlify ou Netlify CLI. O netlify.toml já define npm run build, saída dist e functions netlify/functions. Arrastar só o dist na Netlify NÃO publica as Functions agendadas.
5. Confirme no painel Netlify que push-cron está agendada a cada 15 minutos. O motor usa o fuso salvo pelo aparelho; abrir as preferências e salvar qualquer controle atualiza o fuso IANA.
6. No Bivvo instalado, entre na conta, vá em Você → Preferências → Avisos e lembretes, ative neste aparelho e envie um teste. Quem já tinha avisos ativos não precisa trocar as chaves ou reativar para receber os novos lembretes.
7. Cadastre uma despesa e uma entrada para amanhã, e uma parcela de empréstimo. Espere a sincronização. Confira as agendas e os logs de push-cron no horário configurado.
8. Dê baixa e sincronize: o item deve desaparecer da agenda e deixar de gerar os próximos lembretes.

O push depende da permissão do aparelho, das Functions, do banco, do serviço de notificações e de conexão. O sistema operacional pode atrasar a entrega. No iPhone, é preciso o PWA instalado na Tela de Início (iOS 16.4+) e permissão. O ZIP atualiza a aplicação web; o APK antigo preservado no projeto não foi recompilado.

## Organização do projeto recebido

O ZIP continha fontes antigas na raiz e uma aplicação 11.85 mais completa em dist. Reconstituí as fontes públicas a partir dos bytes originais desse dist, preservando a interface e os módulos publicados. Mantive a melhoria posterior de juros compostos/dividendos de investimentos existente nas fontes da raiz e seus módulos adicionais. O build agora gera um dist coerente a partir da raiz.

Os arquivos do servidor continuam baseados nas fontes netlify do ZIP; não houve alteração dos fluxos de cobrança, credenciais, permissões de planos ou dados de produção.

## Arquivos principais

Criados: js/notification-events.js, js/views/weekly-agenda.js, netlify/lib/financial-notifications.js, scripts/build-notification-engine.mjs, supabase-notificacoes-semanais.sql, testes notifications-1186 e notifications-cron-1186.

Alterados: netlify/functions/push-cron.js, netlify.toml, js/store.js (data opcional para recorrências), js/push.js (horário zero), js/views/you.js, js/views/calendar.js, js/views/loans.js, app.css, scripts/build.mjs, package.json/lock, metadados de versão e documentação. netlify/lib/notification-engine é gerado pelo build a partir dos módulos compartilhados; não editar manualmente.

Não há novas variáveis obrigatórias além das já usadas pelo Web Push. A única nova tabela é push_deliveries, acessível somente pelo servidor, com RLS e sem permissões para anon/authenticated. Não utiliza SECURITY DEFINER.

## Verificação e limitações

Consulte TESTES-NOTIFICACOES-11.86.md. Os testes de envio simulam os provedores externos. Não foram enviados avisos a usuários reais, executados SQLs em produção ou alterado o site publicado nesta entrega.
