> Atualização 11.87: o lembrete inteligente diário agora é a Missão do dia. Leia MISSAO-DO-DIA-11.87.md. Na segunda-feira, o resumo semanal substitui esse convite.

# Ativar os avisos do Bivvo (Web Push)

O app funciona normalmente sem isto. Os avisos só passam a funcionar depois destes passos.

## 1. Banco de dados
No Supabase → SQL Editor, rode o arquivo `supabase-push.sql` uma vez e depois `supabase-notificacoes-semanais.sql`.

## 2. Chaves
Depois do deploy, abra `https://SEU-SITE/ferramentas/chaves-push.html` e toque em **Gerar chaves**.
As chaves são criadas no seu navegador e não são enviadas a lugar nenhum.

## 3. Variáveis no Netlify
Site configuration → Environment variables:

| Nome | Valor |
|---|---|
| `VAPID_PUBLIC_KEY` | a chave pública gerada |
| `VAPID_PRIVATE_KEY` | a chave privada gerada (secreta) |
| `VAPID_SUBJECT` | `mailto:seu-email@exemplo.com` |
| `SUPABASE_SECRET_KEY` | já existe (usada na exclusão de conta) |

Faça um novo deploy depois de criar as variáveis. **Não troque as chaves depois**: quem já ativou precisaria ativar de novo.

## 4. Forma de deploy
A função `push-cron` é agendada (roda a cada 15 minutos). Funções agendadas exigem deploy por **Git** ou pela **Netlify CLI** (`netlify deploy --prod`). O deploy de arrastar e soltar a pasta não publica funções.

## 5. Testar
No celular, com o Bivvo instalado: Você → Avisos e lembretes → **Ativar avisos neste aparelho** → **Enviar teste**.
- iPhone: só com o Bivvo instalado na Tela de Início, iOS 16.4 ou mais novo.
- Android: Chrome, instalado ou não.

## Como funciona (11.86)
- Segunda-feira às 8h, por padrão: resumo de segunda a domingo, com total a receber e a pagar. Ao tocar, abre a lista completa no Calendário.
- Todos os dias a partir das 8h: um aviso por entrada, despesa, fatura ou parcela pendente que vence hoje ou amanhã. O horário é ajustável.
- Empréstimos incluem principal e juros pendentes. Parcelas já quitadas não voltam a avisar; pagamentos parciais reduzem o valor.
- A aba Empréstimos também mostra uma agenda semanal própria.
- O servidor consulta finance_data a cada envio, inclusive com app fechado. Mudanças precisam estar sincronizadas na conta.
- Respeita o espaço Pessoal ou Empresa selecionado. Empréstimos do Capital pertencem ao espaço onde foram cadastrados; o resumo não mistura saldos entre espaços.
- A Missão do dia substitui o lembrete inteligente diário, no seu horário próprio (20h por padrão). Na segunda-feira, somente o resumo semanal faz esse convite.
- Cada envio é reservado e registrado por conta, aparelho, evento e dia. Falhas são tentadas novamente; assinaturas expiradas são removidas.
- O histórico técnico de envios não contém nomes, valores ou textos financeiros e é removido após 35 dias.
- Valores e nomes só aparecem na notificação se você ativar “Mostrar valores nos avisos”. Sem isso, são avisos discretos.
- Semana vazia também recebe resumo indicando que não há compromissos pendentes.
- Confira NOTIFICACOES-11.86.md para implantação e testes.
