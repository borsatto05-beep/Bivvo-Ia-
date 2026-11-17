import {h,money,today,shortDate,addDays} from '../util.js';
import {weeklyAgenda,weekBounds,validDate} from '../notification-events.js';
import {ctx,go} from '../nav.js';
export function weeklyAgendaCard(state,{loansOnly=false}={}) {
  const requested=validDate(ctx.params.week)?ctx.params.week:today();
  const agenda=weeklyAgenda(state,requested),events=agenda.events.filter(e=>!loansOnly||e.loan);
  const total=dir=>events.filter(e=>e.direction===dir).reduce((n,e)=>n+e.value,0);
  const navigate=n=>go(loansOnly?'emprestimos':'calendario',{week:weekBounds(addDays(agenda.start,n*7)).start});
  const rows=events.map(e=>h('div.tx-row',h('span.tx-ico',{'aria-hidden':'true'},e.loan?'💰':e.direction==='income'?'↗':'↘'),
    h('div.tx-main',h('b',e.text),h('small',`${shortDate(e.date)} · ${e.direction==='income'?'A receber':'A pagar'}${e.loan?' · inclui principal e juros pendentes':''}`)),
    h('div.tx-value',h('strong',money(e.value)))));
  return h('section.card.weekly-agenda',
    h('div.section-head',h('div',h('span.eyebrow','Agenda semanal'),h('h3',loansOnly?'Empréstimos da semana':'Entradas e saídas da semana'),
      h('p',`${shortDate(agenda.start)} a ${shortDate(agenda.end)} · apenas valores pendentes`)),
      h('div.btn-row',h('button.btn.icon',{type:'button','aria-label':'Semana anterior',onclick:()=>navigate(-1)},'‹'),
        h('button.btn',{type:'button',onclick:()=>go(loansOnly?'emprestimos':'calendario',{week:weekBounds(today()).start})},'Esta semana'),
        h('button.btn.icon',{type:'button','aria-label':'Próxima semana',onclick:()=>navigate(1)},'›'))),
    h('div.cal-kpis',h('div',h('small','A receber'),h('b',money(total('income')))),h('div',h('small','A pagar'),h('b',money(total('expense')))),
      h('div',h('small','Diferença prevista'),h('b',money(total('income')-total('expense'))))),
    h('p.muted.sm','Previsão, não saldo disponível. Recebimentos de empréstimos incluem devolução do principal e não representam renda nova.'),
    events.length?h('div.tx-list',rows):h('p.empty','Nenhum compromisso pendente nesta semana.'));
}
