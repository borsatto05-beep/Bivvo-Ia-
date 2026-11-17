import assert from 'node:assert/strict';
globalThis.sessionStorage={getItem:()=>null,setItem(){},removeItem(){}};
const store=await import('../js/store.js');
const {setRecurringMonthValue,recurringMonthValue,cleanMonthValues}=await import('../js/recurring-values.js');
const {mergePayload}=await import('../js/sync-merge.js');
const clone=x=>JSON.parse(JSON.stringify(x));
const initial=()=>store.migrate({...store.emptyState({onboarded:true}),schema:11,fixed:[{id:'light',name:'Luz',value:300,due:10,cat:'Energia',type:'expense',rec:'Mensal',startYM:'2026-10'}],transactions:[{id:'oct',fixedId:'light',date:'2026-10-10',value:300,desc:'Luz',type:'expense',status:'Pago'},{id:'nov',fixedId:'light',date:'2026-11-10',value:300,desc:'Luz',type:'expense',status:'Pendente'},{id:'dec',fixedId:'light',date:'2026-12-10',value:300,desc:'Luz',type:'expense',status:'Pendente'}]});
let s=initial();setRecurringMonthValue(s,'light','2026-11',400);
assert.equal(s.fixed[0].value,300);assert.equal(s.transactions.find(t=>t.id==='nov').value,400);assert.equal(s.transactions.find(t=>t.id==='oct').value,300);assert.equal(s.transactions.find(t=>t.id==='oct').status,'Pago');assert.equal(s.transactions.find(t=>t.id==='dec').value,300);
assert.equal(recurringMonthValue(s.fixed[0],'2026-11'),400);assert.equal(recurringMonthValue(s.fixed[0],'2027-01'),300);
s=store.migrate(s);assert.equal(s.fixed[0].monthValues['2026-11'],400);
setRecurringMonthValue(s,'light','2026-11',300,{restoreDefault:true});assert.equal(s.transactions.find(t=>t.id==='nov').value,300);assert(!Object.hasOwn(s.fixed[0].monthValues,'2026-11'));
// Valor excepcional também é respeitado quando a ocorrência ainda não foi gerada.
s=initial();s.transactions=s.transactions.filter(t=>t.id!=='nov');s.fixed[0].monthValues={'2026-11':400};store.generateRecurring(s,'2026-11-01');assert.equal(s.transactions.find(t=>t.fixedId==='light'&&t.date.startsWith('2026-11')).value,400);assert.equal(s.transactions.filter(t=>t.date.startsWith('2026-11')).length,1);
// Nunca muda a situação de pagamento nem outros meses ao corrigir o histórico.
setRecurringMonthValue(s,'light','2026-10',350);assert.equal(s.transactions.find(t=>t.id==='oct').status,'Pago');assert.equal(s.transactions.find(t=>t.id==='oct').value,350);assert.equal(s.fixed[0].value,300);
const before=clone(s);assert.throws(()=>setRecurringMonthValue(s,'light','2026-13',1),/mês/);assert.throws(()=>setRecurringMonthValue(s,'light','2026-11',-1),/valor/);assert.deepEqual(s,before);
const duplicated=initial();duplicated.transactions.push({...duplicated.transactions[1],id:'dup'});assert.throws(()=>setRecurringMonthValue(duplicated,'light','2026-11',400),/mais de uma/);
const deleted=initial();deleted.transactions=deleted.transactions.filter(t=>t.id!=='nov');deleted.generatedRecurring=['fixed|light|2026-11'];assert.throws(()=>setRecurringMonthValue(deleted,'light','2026-11',400),/excluída/);
// Meses diferentes alterados por aparelhos diferentes preservam as duas exceções.
const base=initial(),remote=clone(base),local=clone(base);setRecurringMonthValue(remote,'light','2026-11',400);setRecurringMonthValue(local,'light','2026-12',450);const merged=mergePayload(remote,local,new Set(),base);assert.equal(merged.fixed[0].monthValues['2026-11'],400);assert.equal(merged.fixed[0].monthValues['2026-12'],450);
assert.deepEqual(cleanMonthValues({'2026-11':400,'2026-99':100,'2026-12':Infinity}),{'2026-11':400});
console.log('Monthly fixed values: history, next months, generation, restore, duplicates and merge OK');
