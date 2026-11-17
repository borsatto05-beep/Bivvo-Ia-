/* Missão do dia: escolha determinística sobre dados atuais, sem IA externa ou gravação financeira. */
import {emptyState} from './store.js';
import {isSpend,isOpening,isCapitalTransfer,investmentValue,hasBalanceBase,computeFresh,dailyForecast} from './finance.js';
import {financialEvents,notificationSchedule,validDate,weekBounds} from './notification-events.js';
import {addDays,round2} from './util.js';
const money=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const safeLabel=v=>String(v||'Sua meta').replace(/[\r\n\t]/g,' ').slice(0,35);
export function dailyMission(payload,date,{showValues=false}={}) {
  if(!validDate(date))return null;
  const options=notificationSchedule(payload);
  if(!options.daily)return null;
  const weekday=new Date(date+'T12:00:00Z').getUTCDay();
  if(weekday===1&&options.weekly)return null; // O resumo semanal já é a missão de segunda.
  const s={...emptyState(),...payload},deleted=s.deletedRecords||{};
  for(const key of ['transactions','cards','goals','investments','loans','loanPayments','fixed'])s[key]=(Array.isArray(s[key])?s[key]:[]).filter(x=>x&&!deleted[x.id]);
  const company=s.profile?.activeFinanceProfile==='company';
  const week=weekBounds(date),variant=Math.floor(Date.parse(date+'T12:00:00Z')/86400000)%3;
  const mission=(id,title,body,action,url)=>({id,title,body:`${body} ${action}.`,action,url,tag:`bivvo-mission-${date}`,key:`daily:${date}`,deliveryKey:`daily:${date}`,urgency:'low',badge:1});
  const capture=()=>mission('capture','📝 Missão do dia: atualizar registros',
    ['Faltou anotar algum gasto?','Seu próximo registro ajuda a manter a previsão atualizada.','Reserve um instante para registrar o que entrou ou saiu.'][variant],
    'Registrar movimentação','./#/inicio?capture=1');
  const genuine=s.transactions.filter(t=>!t.fixedId&&!t.recurringKey&&!t.loanId&&!t.loanPaymentId&&!isOpening(t)&&!isCapitalTransfer(t));
  const recordedToday=genuine.some(t=>validDate(t.date)&&t.date===date);
  if(!s.transactions.length&&!s.cards.length&&!s.loans.length)return capture();
  // Somente pendências reais; nunca transforma projeção em certeza de dívida.
  const overdue=s.transactions.filter(t=>t.type==='expense'&&t.method!=='Crédito'&&t.status!=='Pago'&&validDate(t.date)&&t.date<date);
  const oldInvoices=financialEvents(s,addDays(date,-90),addDays(date,-1)).filter(e=>e.kind==='card_due');
  if(overdue.length||oldInvoices.length)return mission('review-due','🧾 Missão do dia: revisar pendências',
    ['Há pagamentos pendentes no seu cadastro. Confira o que já foi pago antes de organizar os próximos.','Veja quais contas continuam pendentes e escolha o próximo passo.','Revise suas pendências e mantenha sua previsão atualizada.'][variant],
    'Conferir previsão','./#/previsao');
  if(hasBalanceBase(s)) {
    const forecast=computeFresh(()=>dailyForecast(7,s,date));
    if(forecast.risk) return mission('forecast-risk','🔎 Missão do dia: ajustar o plano',
      ['A projeção dos próximos dias indica risco de faltar dinheiro. Revise os compromissos antes de decidir novos gastos.','Confira a previsão e escolha o que pode ajustar nos próximos dias.','Antes de uma nova compra, revise as contas previstas no seu planejamento.'][variant],
      'Revisar previsão','./#/previsao');
  }
  // Um cadastro antigo justifica retomar registros, não afirmar que a pessoa ficou sem abrir o app.
  const latest=genuine.filter(t=>validDate(t.date)&&t.date<=date).map(t=>t.date).sort().at(-1);
  if(latest&&latest<addDays(date,-6)&&!recordedToday)return mission('catch-up','👋 Vamos atualizar seu Bivvo?',
    ['Confira o que mudou nas suas contas e atualize os registros.','Um registro de cada vez: retome sua organização financeira.','Seus registros podem estar precisando de uma revisão.'][variant],
    'Atualizar movimentações','./#/inicio?capture=1');
  const pendingGoals=s.goals.filter(g=>Number(g.target)>0).map(g=>{
    const invested=s.investments.filter(x=>x.goalId===g.id).reduce((n,x)=>n+investmentValue(x,s,date),0);
    return {...g,progress:round2(Number(g.saved||0)+invested)};
  }).filter(g=>g.progress<Number(g.target));
  const near=pendingGoals.filter(g=>g.progress/Number(g.target)>=.8).sort((a,b)=>b.progress/Number(b.target)-a.progress/Number(a.target))[0];
  if(!company&&(weekday===4||weekday===0)&&near)return mission('goal-progress','🎯 Sua meta está avançando',
    showValues?`${safeLabel(near.name)} está em ${Math.round(near.progress/near.target*100)}%. Faltam ${money(near.target-near.progress)} para o objetivo.`:'Confira o avanço da sua meta e planeje o próximo passo, dentro do seu orçamento.',
    'Ver metas','./#/planos?tab=metas');
  const loans=options.loans?financialEvents(s,date,addDays(date,6)).filter(e=>e.loan):[];
  if((weekday===2||weekday===3)&&loans.length)return mission('loans','💰 Missão do dia: conferir recebimentos',
    showValues?`${loans.length} parcela(s) de empréstimos, com ${money(loans.reduce((n,e)=>n+e.value,0))} previstos nos próximos 7 dias. Inclui principal e juros.`:'Confira os próximos recebimentos dos empréstimos e registre apenas os pagamentos que já chegaram.',
    'Conferir empréstimos','./#/emprestimos');
  if(weekday===1)return mission('week','📅 Missão do dia: planejar a semana','Confira as entradas e saídas pendentes de segunda a domingo.',
    'Organizar semana',`./#/calendario?week=${week.start}`);
  if(weekday===2&&!recordedToday)return capture();
  if(weekday===3&&s.cards.length)return mission('cards','💳 Missão do dia: revisar o cartão',
    'Confira as próximas faturas e quanto do limite está comprometido antes de uma nova compra.',
    'Revisar cartões','./#/cartoes');
  if(weekday===4&&company)return mission('company-costs','📋 Missão do dia: revisar os custos','Confira os custos registrados antes de planejar as próximas vendas.','Revisar custos','./#/planos?tab=custos');
  if(weekday===4)return mission('goals','🎯 Missão do dia: cuidar de uma meta',
    pendingGoals.length?'Confira seu progresso e planeje um valor que caiba no orçamento.':'Escolha um objetivo e defina uma meta possível para você.',
    'Ver metas','./#/planos?tab=metas');
  if(weekday===5)return mission('weekend','👀 Antes do fim de semana',
    'Veja os compromissos previstos e confira quanto pode gastar com tranquilidade.',
    'Conferir previsão','./#/previsao');
  if(weekday===6&&company)return mission('company-simulate','📊 Simule antes de decidir','Compare cenários de preço e custos antes de mudar seu planejamento.','Abrir simuladores','./#/planos?tab=simuladores');
  if(weekday===6)return mission('simulate','🛒 Pensando em uma compra?',
    'Simule o impacto no seu dinheiro antes de decidir. Você não precisa comprar para usar o simulador.',
    'Simular compra','./#/inicio?simular=1');
  if(weekday===0){
    const rows=s.transactions.filter(t=>validDate(t.date)&&t.date>=week.start&&t.date<=date&&isSpend(t));
    const value=round2(rows.reduce((n,t)=>n+Math.max(0,Number(t.value)||0),0));
    return mission('review-week','📊 Sua semana merece uma olhada',
      showValues&&rows.length?`${money(value)} em despesas registradas na semana. Confira as categorias e o que pode ajustar.`:'Veja os registros da semana e escolha um pequeno ajuste para os próximos dias.',
      'Conferir movimentações',`./#/extrato?ym=${date.slice(0,7)}`);
  }
  // Se a tarefa de registrar já foi feita, promove análise em vez de pedir outro gasto.
  if(recordedToday)return mission('review','✅ Seus registros já avançaram hoje',
    ['Agora confira para onde seu dinheiro está indo.','Use seus registros para planejar o próximo passo.','Confira a previsão depois das últimas movimentações.'][variant],
    'Conferir previsão','./#/previsao');
  return capture();
}
