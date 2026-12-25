import { installmentSchedule } from './loan-installments.js';
import { today } from './util.js';
// Contratos parcelados seguem o próximo vencimento em aberto, não parcelas antigas.
export function loanCurrentDue(loan, payments = []) {
  if (!loan.installmentPlan) return loan.due || '';
  const rows = installmentSchedule(loan, payments);
  if (loan.status === 'paid') return loan.due || rows.at(-1)?.due || '';
  return rows.find(row => !row.paid)?.due || loan.due || '';
}
export function loanDueInMonth(loan, month, payments = []) {
  return /^\d{4}-\d{2}$/.test(String(month)) && loanCurrentDue(loan, payments).slice(0, 7) === month;
}

// Somente a competência escolhida. Não altera o saldo integral do contrato.
export function loanMonthAmounts(loan,month,payments=[],asOf=today()){
 const round=n=>Math.round((Number(n)||0)*100)/100;
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month))||loan.status==='paid')return {principal:0,interest:0,total:0,overdue:0};
 if(!loan.installmentPlan){
  if(String(loan.due||'').slice(0,7)!==month)return {principal:0,interest:0,total:0,overdue:0};
  const principal=Math.max(0,round(loan.principal)),interest=Math.max(0,round(loan.interestDue??(loan.interestMode==='fixed'?loan.interestFixed:Number(loan.principal)*Number(loan.interestRate||0)/100))),total=round(principal+interest);
  return {principal,interest,total,overdue:loan.due<asOf?total:0};
 }
 let principal=0,interest=0,overdue=0;
 for(const row of installmentSchedule(loan,payments).filter(x=>x.due.slice(0,7)===month&&!x.paid)){
  const paid=payments.filter(p=>p.loanId===loan.id&&Number(p.installmentNumber)===row.number);
  const knownPrincipal=paid.reduce((n,p)=>n+(Number(p.principal)||0),0),knownInterest=paid.reduce((n,p)=>n+(Number(p.interest)||0),0);
  const unsplit=paid.reduce((n,p)=>n+Math.max(0,(Number(p.amount)||0)-(Number(p.principal)||0)-(Number(p.interest)||0)),0);
  let p=Math.max(0,round(row.principal-knownPrincipal-unsplit*row.principal/row.amount));
  let i=Math.max(0,round(row.interest-knownInterest-unsplit*row.interest/row.amount));
  const remaining=round(row.remaining);
  if(Math.abs(p+i-remaining)>.009){const weight=p+i?p/(p+i):row.principal/row.amount;p=round(remaining*weight);i=round(remaining-p);}
  principal+=p;interest+=i;if(row.due<asOf)overdue+=remaining;
 }
 principal=round(principal);interest=round(interest);
 return {principal,interest,total:round(principal+interest),overdue:round(overdue)};
}

// Navegar entre meses considera cada parcela agendada, inclusive quando há outra mais antiga em atraso.
export function loanScheduledInMonth(loan,month,payments=[]){
 return loan.installmentPlan?installmentSchedule(loan,payments).some(row=>row.due.slice(0,7)===month):loanDueInMonth(loan,month,payments);
}
