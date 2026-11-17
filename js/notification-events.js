/* Agenda única para o resumo no app e o envio no servidor. Nunca altera o estado salvo. */
import { emptyState, generateRecurring } from './store.js';
import { cardInvoices, computeFresh, isOpening } from './finance.js';
import { installmentSchedule } from './loan-installments.js';
import { addDays, round2 } from './util.js';
export const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) &&
  !Number.isNaN(Date.parse(value + 'T12:00:00Z')) && new Date(value + 'T12:00:00Z').toISOString().slice(0,10) === value;
export function weekBounds(date) {
  if (!validDate(date)) throw Error('Data inválida para o resumo semanal.');
  const day = new Date(date + 'T12:00:00Z').getUTCDay();
  const start = addDays(date, -((day + 6) % 7));
  return { start, end: addDays(start, 6) };
}
const positive = v => Number.isFinite(Number(v)) ? Math.max(0, round2(v)) : 0;
const label = v => String(v || 'Compromisso').replace(/[\r\n\t]/g, ' ').slice(0,100);
export function financialEvents(payload, from, until) {
  if (!validDate(from) || !validDate(until) || until < from) return [];
  const source = payload || {}, s = { ...emptyState(), ...source };
  for (const key of ['transactions','fixed','cards','loans','loanPayments','loanCycles','generatedRecurring']) s[key] = Array.isArray(source[key]) ? source[key].filter(x=>!source.deletedRecords?.[x?.id]).map(x => typeof x === 'object' ? {...x} : x) : [];
  // Mesmo gerador do app: respeita pausa, quitação antecipada e ocorrências excluídas.
  generateRecurring(s, from);
  const events = new Map();
  const put = e => {
    if (validDate(e.date) && e.date >= from && e.date <= until && e.value > .004 && !source.deletedRecords?.[e.sourceId]) events.set(e.id, e);
  };
  for (const t of s.transactions) {
    if (t.status === 'Pago' || isOpening(t) || !['income','expense'].includes(t.type)) continue;
    if (t.loanId && s.loans.some(l=>l.id===t.loanId) && ['loan_principal_return','loan_interest_income'].includes(t.transactionRole)) continue;
    if (t.method === 'Crédito' && t.type === 'expense') continue; // A fatura representa a saída do saldo.
    const sourceId = t.recurringKey || t.id;
    if (!sourceId) continue;
    put({id:`tx:${sourceId}`,sourceId:t.id,date:t.date,text:label(t.desc),value:positive(t.value),direction:t.type,
      kind:t.type === 'income'?'income_due':'bill_due',url:`./#/calendario?week=${weekBounds(validDate(t.date)?t.date:from).start}`});
  }
  for (const c of s.cards) {
    for (const inv of computeFresh(() => cardInvoices(c,s))) put({id:`card:${c.id}:${inv.ym}`,sourceId:c.id,date:inv.dueDate,
      text:`Fatura ${label(c.name)}`,value:positive(inv.unpaid),direction:'expense',kind:'card_due',url:'./#/cartoes'});
  }
  for (const l of s.loans) {
    if (l.status === 'paid' || source.deletedRecords?.[l.id]) continue;
    if (l.installmentPlan) {
      for (const row of installmentSchedule(l,s.loanPayments)) if (!row.paid) put({id:`loan:${l.id}:${row.number}`,sourceId:l.id,date:row.due,
        text:`${label(l.person)} · parcela ${row.number}/${l.installmentPlan.count}`,value:positive(row.remaining),
        direction:'income',kind:'loan_due',url:'./#/emprestimos',loan:true});
    } else {
      const principal=positive(l.principal), interest=positive(l.interestDue ?? (l.interestMode==='fixed'?l.interestFixed:principal*Number(l.interestRate||0)/100));
      const direct=String(l.due||'').slice(0,10);
      const fallback=[...s.loanCycles].filter(x=>x.loanId===l.id&&validDate(x.due)).sort((a,b)=>Number(b.createdAt||0)-Number(a.createdAt||0))[0]?.due;
      put({id:`loan:${l.id}`,sourceId:l.id,date:validDate(direct)?direct:fallback,text:`Empréstimo · ${label(l.person)}`,
        value:round2(principal+interest),direction:'income',kind:'loan_due',url:'./#/emprestimos',loan:true});
    }
  }
  return [...events.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
}
export function weeklyAgenda(payload,date) {
  const {start,end}=weekBounds(date), events=financialEvents(payload,start,end);
  const total=direction=>round2(events.filter(e=>e.direction===direction).reduce((n,e)=>n+e.value,0));
  return {start,end,events,income:total('income'),expense:total('expense'),loans:round2(events.filter(e=>e.loan).reduce((n,e)=>n+e.value,0))};
}
export function notificationSchedule(payload) {
  const p=payload?.profile?.notificationSchedule || {};
  return {weekly:p.weekly!==false,due:p.due!==false,loans:p.loans!==false,daily:p.daily!==false,
    hour:Number.isInteger(p.hour)&&p.hour>=0&&p.hour<=23?p.hour:8,
    timeZone:typeof p.timeZone==='string'?p.timeZone:null};
}
