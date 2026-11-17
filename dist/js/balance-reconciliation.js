/* Conferência somente de leitura. A composição usa a mesma função do saldo. */
import {balanceImpact,balance,computeFresh,isCredit,isLoanPrincipalOut,isLoanPrincipalReturn,isOpening,capitalBalance} from './finance.js';
import {today,round2} from './util.js';
export function reconcileBalance(s,asOf=today()) {
  const rows=(s.transactions||[]).map(t=>({transaction:t,impact:balanceImpact(t,asOf)}));
  const included=rows.filter(x=>x.impact!==0),excluded=rows.filter(x=>x.impact===0).map(x=>{
    const t=x.transaction;
    const reason=t.status!=='Pago'?'Pendente: ainda não entra no saldo':(t.paidAt||t.date)>asOf?'Data de pagamento futura':isLoanPrincipalOut(t)||isLoanPrincipalReturn(t)?'Principal do Capital: controle separado':isCredit(t)&&t.cardPaymentManaged?'Compra no cartão: saída registrada pelo pagamento da fatura':'Sem impacto no saldo geral';
    return {...x,reason};
  });
  const positive=round2(included.filter(x=>x.impact>0).reduce((n,x)=>n+x.impact,0));
  const negative=round2(-included.filter(x=>x.impact<0).reduce((n,x)=>n+x.impact,0));
  const groups=new Map();
  for(const t of s.transactions||[]){
    if(isOpening(t)||t.loanId||isCredit(t)||t.transactionRole==='card_payment')continue;
    const key=JSON.stringify([t.date,t.type,round2(t.value),String(t.desc||'').trim().toLowerCase(),t.method]);
    if(!groups.has(key))groups.set(key,[]);groups.get(key).push(t);
  }
  return {date:asOf,balance:computeFresh(()=>balance(s,asOf)),positive,negative,included,excluded,
    duplicateGroups:[...groups.values()].filter(x=>x.length>1),capital:computeFresh(()=>capitalBalance(s)),
    opening:included.filter(x=>isOpening(x.transaction))};
}
