import assert from 'node:assert/strict';
import {addDebtMovement,voidDebtMovement,debtSummary,canManageDebt,normalizeDebts} from '../js/debt-ledger.js';
import * as store from '../js/store.js';
import * as F from '../js/finance.js';
import {mergePayload} from '../js/sync-merge.js';
import {today,ymOf} from '../js/util.js';
globalThis.sessionStorage={getItem(){return null},setItem(){},removeItem(){}};
const date=today(),month=ymOf(date);
const initial=()=>store.migrate({transactions:[{id:'cash',type:'income',value:2000,kind:'opening',date,status:'Pago',desc:'Saldo',cat:'Saldo inicial',method:'PIX'},
 {id:'debt',type:'expense',value:800,date,status:'Pendente',desc:'Dívida normal',cat:'Outros',method:'Boleto'}]});
const debt=s=>s.transactions.find(t=>t.id==='debt');
const fresh=(fn,s)=>F.computeFresh(()=>fn(s));
let s=initial();
const onlyIncrease=initial();addDebtMovement(onlyIncrease,'debt',{kind:'increase',amount:100,date});assert.equal(debt(onlyIncrease).value,900);assert.equal(debt(onlyIncrease).status,'Pendente');assert.equal(fresh(F.balance,onlyIncrease),2000);
const pay=addDebtMovement(s,'debt',{kind:'payment',amount:100,date,note:'Primeiro pagamento'});
assert.equal(s.transactions.length,2);assert.equal(debt(s).value,700);assert.equal(debt(s).status,'Pendente');assert.equal(s.transactions.length,2);assert(!s.transactions.some(t=>t.debtParentId));
assert.equal(fresh(F.balance,s),1900);assert.equal(fresh(F.spendable,s).billsTotal,700);
assert.equal(F.computeFresh(()=>F.monthCommittedExpenses(month,s)).total,800);
assert.equal(F.computeFresh(()=>F.monthCommittedExpenses(month,s)).paid,100);
assert.equal(F.computeFresh(()=>F.monthCommittedExpenses(month,s)).pending,700);
const increase=addDebtMovement(s,'debt',{kind:'increase',amount:100,date});
assert.equal(debt(s).value,800);assert.equal(fresh(F.balance,s),1900);
const borrowed=addDebtMovement(s,'debt',{kind:'increase',amount:100,date,cashReceived:true});
assert.equal(debt(s).value,900);assert.equal(fresh(F.balance,s),2000);
assert.equal(F.computeFresh(()=>F.monthSummary(month,s)).income,0,'dinheiro emprestado não é renda');
assert.equal(debtSummary(debt(s)).history.length,3);
assert.throws(()=>addDebtMovement(s,'debt',{kind:'payment',amount:901,date}),/ultrapassar/);
for(const amount of [0,-1,Infinity,NaN,.001])assert.throws(()=>addDebtMovement(s,'debt',{kind:'payment',amount,date}));
assert.throws(()=>addDebtMovement(s,'debt',{kind:'payment',amount:1,date:'2026-02-30'}));
assert.throws(()=>addDebtMovement(s,'debt',{kind:'payment',amount:1,date:'2999-01-01'}));
addDebtMovement(s,'debt',{kind:'payment',amount:900,date});
assert.equal(debt(s).value,0);assert.equal(debt(s).status,'Pago');assert.equal(fresh(F.balance,s),1100);
assert.throws(()=>voidDebtMovement(s,'debt',increase),/excedentes/);
voidDebtMovement(s,'debt',pay);assert.equal(debt(s).value,100);assert.equal(debt(s).status,'Pendente');assert.equal(fresh(F.balance,s),1200);
const stored=store.migrate(JSON.parse(JSON.stringify(s)));
assert.equal(debtSummary(debt(stored)).history.find(m=>m.id===pay).voided,true);
assert.equal(fresh(F.balance,stored),1200);
addDebtMovement(s,'debt',{kind:'increase',amount:100,date});assert.equal(debt(s).value,200);
const base=initial(),remote=structuredClone(base),local=structuredClone(base);
addDebtMovement(remote,'debt',{kind:'payment',amount:100,date});
addDebtMovement(local,'debt',{kind:'increase',amount:100,date});
let merged=store.migrate(mergePayload(remote,local,new Set(),base));
assert.equal(debt(merged).value,800);assert.equal(debtSummary(debt(merged)).history.length,2);
assert.equal(merged.transactions.filter(t=>t.debtParentId).length,0);assert.equal(merged.transactions.length,2);
merged=store.migrate(mergePayload(merged,local,new Set(),base));assert.equal(debt(merged).value,800);
// Dois aparelhos podem pagar a mesma obrigação antes de sincronizar: preservar ambos e mostrar crédito.
const a=structuredClone(base),b=structuredClone(base);
addDebtMovement(a,'debt',{kind:'payment',amount:500,date});addDebtMovement(b,'debt',{kind:'payment',amount:500,date});
const over=store.migrate(mergePayload(a,b,new Set(),base));assert.equal(debtSummary(debt(over)).credit,200);assert.equal(fresh(F.balance,over),1000);
assert.equal(canManageDebt({...debt(base),method:'Crédito'}),false);
assert.equal(canManageDebt({...debt(base),status:'Pago'}),false);
assert.equal(canManageDebt({...debt(base),loanPaymentId:'loan'}),false);
// Centavos: a última parcela quita sem saldo fantasma.
s=initial();debt(s).value=.3;addDebtMovement(s,'debt',{kind:'payment',amount:.1,date});addDebtMovement(s,'debt',{kind:'payment',amount:.2,date});assert.equal(debt(s).status,'Pago');
addDebtMovement(s,'debt',{kind:'increase',amount:100,date});assert.equal(debt(s).value,100);assert.equal(debt(s).status,'Pendente');
// Dívida excluída: nenhuma saída derivada fica órfã.
s.transactions=s.transactions.filter(t=>t.id!=='debt');normalizeDebts(s);assert(!s.transactions.some(t=>t.debtParentId));
console.log('Dívida normal: pagamentos, acréscimos, caixa, totais, quitação, estorno, persistência e mesclagem concorrente.');

// A versão anterior salvava lançamentos derivados: remover só esses ids e manter o histórico.
const legacy=initial();
const event=addDebtMovement(legacy,'debt',{kind:'payment',amount:100,date});
legacy.transactions.push({id:`debt:debt:${event}`,debtParentId:'debt',debtMovementId:event,type:'expense',value:100,date,status:'Pago',desc:'Abatimento: Dívida normal',cat:'Outros',method:'PIX'});
legacy.transactions.push({id:'unrelated',type:'expense',value:50,date,status:'Pago',desc:'Abatimento: outro gasto manual',cat:'Outros',method:'PIX'});
const migrated=store.migrate(legacy);
assert.equal(migrated.transactions.length,3);assert.equal(debt(migrated).value,700);assert.equal(debtSummary(debt(migrated)).history.length,1);
assert(migrated.deletedRecords[`debt:debt:${event}`]);assert.equal(fresh(F.balance,migrated),1850);
const stale=store.migrate(mergePayload(legacy,migrated,new Set(),legacy));
assert.equal(stale.transactions.length,3);assert.equal(debtSummary(debt(stale)).history.length,1);assert.equal(fresh(F.balance,stale),1850);
assert.equal(F.computeFresh(()=>F.budgetConsumption(month,initial())).total,800);
assert.equal(F.computeFresh(()=>F.budgetConsumption(month,migrated)).total,850);
// Pagamento de hoje em dívida vencida em outro mês: contabilizar pela data do histórico.
const previousMonth=initial();debt(previousMonth).date='2026-01-01';
addDebtMovement(previousMonth,'debt',{kind:'payment',amount:100,date});
assert.equal(F.computeFresh(()=>F.monthCommittedExpenses(month,previousMonth)).paid,100);
assert.equal(F.computeFresh(()=>F.monthSummary(month,previousMonth)).spendPaid,100);
assert.equal(F.computeFresh(()=>F.monthCommittedExpenseItems(month,previousMonth)).length,1);
console.log('Histórico embutido: sem novos lançamentos, migração idempotente, mesclagem de dados antigos e totais por data do pagamento.');
