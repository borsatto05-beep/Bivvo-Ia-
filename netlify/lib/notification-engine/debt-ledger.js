/* Dívidas em despesas normais. O histórico fica no próprio lançamento; o caixa é calculado sem criar transações.
   Movimentos por id permitem mesclar lançamentos feitos em aparelhos diferentes. */
import {round2, today, uid} from './util.js';

const cents = value => Math.round(Number(value) * 100);
const dateOK = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value)) && !Number.isNaN(Date.parse(value)) && new Date(value+'T12:00:00').toISOString().slice(0,10)===value;
export const hasDebtHistory = tx => !!tx?.debtLedger;
export const canManageDebt = tx => tx?.type==='expense' && tx.method!=='Crédito' && !tx.debtParentId && !tx.transactionRole && !tx.isLoan && !tx.loanPaymentId && !tx.locked && !tx.immutable && !tx.kind && !tx.goalId && !tx.investmentId && !['Investimentos','Reserva de Emergência','Guardado'].includes(tx.cat) && (tx.status!=='Pago'||hasDebtHistory(tx));
export function debtSummary(tx) {
  const ledger=tx.debtLedger;
  const opening=cents(ledger?.opening ?? tx.value);
  const history=Object.entries(ledger?.movements||{}).map(([id,m])=>({...m,id})).sort((a,b)=>a.date.localeCompare(b.date)||a.createdAt-b.createdAt||a.id.localeCompare(b.id));
  let added=0,paid=0;
  for(const m of history) if(!m.voided) {if(m.kind==='payment')paid+=cents(m.amount);else if(m.kind==='increase')added+=cents(m.amount);}
  const total=opening+added;
  return {opening:opening/100,added:added/100,total:total/100,paid:paid/100,remaining:Math.max(0,total-paid)/100,credit:Math.max(0,paid-total)/100,history};
}
export function addDebtMovement(s,id,{kind,amount,date=today(),note='',method='PIX',cashReceived=false}) {
  const tx=s.transactions.find(t=>t.id===id);
  if(!canManageDebt(tx))throw Error('Este lançamento não permite movimentações de dívida.');
  if(!['payment','increase'].includes(kind))throw Error('Escolha abater ou acrescentar.');
  const n=cents(amount);
  if(!Number.isFinite(Number(amount))||!Number.isSafeInteger(n)||n<1||n>99999999999)throw Error('Informe um valor válido maior que zero.');
  if(!dateOK(date)||date>today())throw Error('Informe uma data válida até hoje.');
  if(kind==='payment'&&n>cents(debtSummary(tx).remaining))throw Error('O abatimento não pode ultrapassar o saldo da dívida.');
  if(!['PIX','Débito','Dinheiro','Boleto','Transferência','Outro'].includes(method))throw Error('Escolha uma forma de pagamento válida.');
  const ledger=tx.debtLedger || {opening:tx.value,openingDate:tx.date,createdAt:Date.now(),movements:{}};
  const eventId=uid();
  tx.debtLedger={...ledger,movements:{...ledger.movements,[eventId]:{kind,amount:n/100,date,note:String(note).trim().slice(0,300),method,cashReceived:kind==='increase'&&!!cashReceived,createdAt:Date.now()}}};
  normalizeDebts(s);
  return eventId;
}
export function voidDebtMovement(s,id,eventId) {
  const tx=s.transactions.find(t=>t.id===id),m=tx?.debtLedger?.movements?.[eventId];
  if(!canManageDebt(tx)||!m||m.voided)throw Error('Movimentação indisponível.');
  const sum=debtSummary(tx);
  if(m.kind==='increase'&&cents(sum.total)-cents(m.amount)<cents(sum.paid))throw Error('Estorne os pagamentos excedentes antes de estornar este acréscimo.');
  tx.debtLedger={...tx.debtLedger,movements:{...tx.debtLedger.movements,[eventId]:{...m,voided:true,voidedAt:Date.now()}}};
  normalizeDebts(s);
}
export function debtPaidInPeriod(tx,from,to) {
  return round2(debtSummary(tx).history.filter(m=>!m.voided&&m.kind==='payment'&&m.date>=from&&m.date<=to).reduce((sum,m)=>sum+cents(m.amount),0)/100);
}
export function debtCashImpact(tx,asOf=today()) {
  return round2(debtSummary(tx).history.filter(m=>!m.voided&&m.date<=asOf).reduce((sum,m)=>sum+(m.kind==='payment'?-cents(m.amount):m.cashReceived?cents(m.amount):0),0)/100);
}
export function normalizeDebts(s) {
  // Migra a versão que criava linhas derivadas. O histórico permanece no pai;
  // tombstones impedem que as linhas antigas voltem na próxima mesclagem.
  s.deletedRecords ||= {};
  for(const tx of s.transactions)if(tx.debtParentId)s.deletedRecords[tx.id] ||= new Date().toISOString();
  s.transactions=s.transactions.filter(t=>!t.debtParentId);
  for(const tx of s.transactions) {
    if(!hasDebtHistory(tx))continue;
    const sum=debtSummary(tx);
    tx.value=round2(sum.remaining);
    tx.status=sum.remaining>0?'Pendente':'Pago';
    delete tx.paidAt;
  }
}
