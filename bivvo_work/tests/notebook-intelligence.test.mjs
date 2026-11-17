import assert from 'node:assert/strict';
globalThis.sessionStorage={getItem:()=>null,setItem(){},removeItem(){}};
const store=await import('../js/store.js');
const {applyNotebookBatch,undoNotebookBatch,notebookUndoReason,suggestNotebookRows,notebookRowIssues,splitNotebookLoan,notebookSummary,reconcileNotebookTotals,duplicateNotebookCandidates}=await import('../js/notebook-intelligence.js');
const F=await import('../js/finance.js');
const {mergePayload}=await import('../js/sync-merge.js');
const {buildScopedReset}=await import('../js/data-reset.js');
const clone=x=>JSON.parse(JSON.stringify(x));
const conf=Object.fromEntries(['description','value','date','type','category','status','method'].map(k=>[k,.99]));
const row=(extra={})=>({id:'row',include:true,description:'Aluguel',value:100,date:'2026-11-01',type:'expense',nature:'expense',natureConfirmed:true,category:'Moradia',status:'paid',method:'PIX',confidence:conf,reviewed:true,confirmed:[],...extra});
const categoriesFor=type=>type==='income'?['Salário','Outros']:['Moradia','Outros'];
const options={categoriesFor,environment:'personal',remember:true};
const initial=()=>store.migrate({...store.emptyState({onboarded:true,name:'Pessoa'}),schema:11,transactions:[{id:'salary',desc:'Salário',value:5000,date:'2026-11-01',type:'income',cat:'Salário',method:'PIX',status:'Pago'}]});
let s=initial(),before=clone(s);const batch=applyNotebookBatch(s,[row(),row({description:'Receita futura',type:'income',nature:'receivable',category:'Outros',status:'pending'})],options);
assert.equal(s.importBatches.length,1);assert.equal(s.transactions.length,3);assert.equal(F.computeFresh(()=>F.balance(s)),4900);assert.equal(batch.summary.receivable,100);
const learned=suggestNotebookRows([row({nature:'unknown',category:'Outros'})],s);assert.equal(learned[0].nature,'expense');assert.equal(learned[0].category,'Moradia');assert.equal(learned[0].bindingConfirmed,false);assert(learned[0].learnedSuggestion);
assert(!suggestNotebookRows([row({nature:'unknown'})],s,'company')[0].learnedSuggestion);
assert.equal(notebookUndoReason(store.migrate(s),batch),'');undoNotebookBatch(s,batch.id);assert.deepEqual(s.transactions,before.transactions);assert.equal(Object.keys(s.profile.notebookRules).length,0);
// Natureza pendente não pode ser transformada em dinheiro pago apenas marcando revisão.
assert(notebookRowIssues(row({nature:'payable',status:'paid'}),initial(),categoriesFor).some(x=>x.field==='status'));
assert(notebookRowIssues(row({nature:'expense',natureConfirmed:false}),initial(),categoriesFor).some(x=>x.field==='nature'));
assert(notebookRowIssues(row({nature:'unknown'}),initial(),categoriesFor).some(x=>x.blocking));
// Capital: principal e juros separados, sem receita fictícia de principal.
const withLoan=()=>store.migrate({...initial(),loans:[{id:'loan',person:'José',principal:1000,principalOriginal:1000,interestDue:100,interestFixed:100,interestMode:'fixed',periodicity:'single',due:'2026-11-01',status:'open'}],loanCycles:[{id:'created',loanId:'loan',type:'created',principal:1000,interest:100,date:'2026-10-01',due:'2026-11-01'}]});
s=withLoan();before=clone(s);const loanRow=row({description:'José',value:150,type:'income',nature:'loan_payment',loanId:'loan',bindingConfirmed:true,category:'Outros'});
assert.deepEqual(splitNotebookLoan(loanRow,s),{interest:100,principal:50});
const capitalBatch=applyNotebookBatch(s,[loanRow],options);assert.equal(s.loans[0].principal,950);assert.equal(s.loanPayments.length,1);assert.equal(s.loanPayments[0].amount,150);
assert.equal(F.computeFresh(()=>F.balance(s)),5100);assert.equal(s.transactions.find(t=>t.transactionRole==='loan_principal_return').value,50);
assert.equal(notebookUndoReason(store.migrate(s),capitalBatch),'');assert(duplicateNotebookCandidates(loanRow,s).some(x=>x.kind==='payment'));
assert(buildScopedReset(s,'finance').importBatches.some(b=>b.id===capitalBatch.id));assert.equal(buildScopedReset(s,'capital').importBatches.length,0);
undoNotebookBatch(s,capitalBatch.id);assert.deepEqual(s.loans,before.loans);assert.deepEqual(s.loanPayments,before.loanPayments);assert.deepEqual(s.transactions,before.transactions);
// Reversão bloqueia alterações posteriores e não toca no estado em caso de erro.
s=withLoan();const guarded=applyNotebookBatch(s,[loanRow],options);s.loanCycles.push({id:'later',loanId:'loan',type:'renewal',interest:20});const guardedBefore=clone(s);assert.throws(()=>undoNotebookBatch(s,guarded.id),/contrato/);assert.deepEqual(s,guardedBefore);
// Renovações mensais usam as mesmas regras do Capital e podem ser desfeitas junto.
s=withLoan();s.loans[0].periodicity='monthly';const monthly=applyNotebookBatch(s,[row({...loanRow,value:100,nature:'loan_interest'})],options);assert.equal(s.loans[0].due,'2026-12-01');assert.equal(s.loans[0].interestDue,100);assert(s.loanPayments[0].autoRenewed);undoNotebookBatch(s,monthly.id);assert.equal(s.loans[0].due,'2026-11-01');assert.equal(s.loanCycles.length,1);
// Lote atômico: uma linha inválida não deixa a primeira metade gravada.
s=withLoan();const atomicBefore=clone(s);assert.throws(()=>applyNotebookBatch(s,[row(),row({...loanRow,value:9999})],options),/excede/);assert.deepEqual(s,atomicBefore);
// Cartões: pagar fatura baixa compras; desfazer restaura os saldos e os registros originais.
s=initial();s.cards=[{id:'card',name:'Nubank',close:28,due:5,limit:2000}];s.transactions.push({id:'purchase',date:'2026-11-01',desc:'Compra',value:500,type:'expense',cat:'Outros',method:'Crédito',card:'Nubank',invoice:'2026-11',status:'Pendente'});store.normalizeLight(s);before=clone(s);
const invoice=row({description:'Cartão Nubank',value:200,nature:'card_invoice',cardName:'Nubank',invoice:'2026-11',bindingConfirmed:true});
const invoiceBatch=applyNotebookBatch(s,[invoice],options);assert.equal(s.transactions.find(t=>t.id==='purchase').cardPaidAmount,200);assert.equal(F.computeFresh(()=>F.balance(s)),4800);assert.equal(s.transactions.find(t=>t.transactionRole==='card_payment').allocations[0].value,200);
undoNotebookBatch(s,invoiceBatch.id);assert.deepEqual(s.transactions,before.transactions);
const purchaseBatch=applyNotebookBatch(s,[row({description:'TV',value:100,nature:'card_purchase',cardName:'Nubank',invoice:'2026-11',bindingConfirmed:true,status:'pending',installment:'7/10'})],options);
assert.equal(s.transactions.length,before.transactions.length+1);assert.equal(s.transactions.at(-1).installment,'7/10');assert.equal(s.transactions.at(-1).method,'Crédito');assert.equal(s.installments.length,0);undoNotebookBatch(s,purchaseBatch.id);
// Totais e duplicatas têm contexto da seção, não misturam colunas do papel.
const totals=reconcileNotebookTotals([row({section:'Casa'}),row({section:'Trabalho',value:50})],[{section:'Casa',kind:'expense',value:110}]);assert.equal(totals[0].calculated,100);assert.equal(totals[0].difference,-10);
assert.equal(notebookSummary([loanRow],withLoan()).interest,100);
s=initial();const one=applyNotebookBatch(s,[row()],options);const edited=s.transactions.find(t=>t.importBatch===one.id);edited.value=999;assert(notebookUndoReason(s,one));
// Histórico sobrevive à sincronização sem depender de arquivo local ou imagem.
const merged=mergePayload({...initial(),importBatches:[]},s,new Set(),initial());assert.equal(merged.importBatches[0].id,one.id);
console.log('Notebook intelligence: nature, learning, Capital, monthly renewal, cards, totals, atomicity, sync and guarded undo OK');
// Repetir a resposta/requisição de um lote já gravado não duplica dinheiro.
s=initial();const idempotent=applyNotebookBatch(s,[row()],{...options,batchId:'fixed-batch'});const once=clone(s);applyNotebookBatch(s,[row()],{...options,batchId:'fixed-batch'});assert.deepEqual(s,once);
// Parcelamento do Capital importa uma parcela conhecida, sem recriar as demais.
s=withLoan();s.loans[0].installmentPlan={principal:1000,total:1200,count:3,firstDue:'2026-11-01'};s.loans[0].interestDue=200;
const parcel=applyNotebookBatch(s,[row({...loanRow,value:400,installmentNumber:1})],options);assert.equal(s.loanPayments[0].installmentNumber,1);assert.equal(s.loanPayments[0].amount,400);assert.equal(s.loans[0].due,'2026-12-01');assert.equal(s.loans[0].installmentPlan.count,3);undoNotebookBatch(s,parcel.id);assert.equal(s.loanPayments.length,0);assert.equal(s.loans[0].principal,1000);
// Após desfazer um contrato legado, a linha-base pode ser regenerada sem reutilizar IDs apagados.
s=withLoan();s.loanCycles=[];const legacy=applyNotebookBatch(s,[loanRow],options);const createdIds=legacy.changes.filter(c=>!c.before).map(c=>c.id);undoNotebookBatch(s,legacy.id);s.deletedRecords=Object.fromEntries(createdIds.map(id=>[id,new Date().toISOString()]));const legacyAgain=applyNotebookBatch(s,[loanRow],options);assert(s.loanCycles.some(c=>c.type==='created'&&!s.deletedRecords[c.id]));assert.equal(s.loans[0].principal,950);
// A distribuição mostrada precisa ser a mesma que será gravada, mesmo após outra sessão alterar o contrato.
const {notebookBindingProof}=await import('../js/notebook-intelligence.js');
s=withLoan();const proof=notebookBindingProof(s,[loanRow]);s.loans[0].interestDue=80;const changed=clone(s);assert.throws(()=>applyNotebookBatch(s,[loanRow],{...options,bindingProof:proof}),/vínculos/);assert.deepEqual(s,changed);
// Totais transcritos não viram lançamentos; várias linhas sem vínculo são tratadas em lote com fluidez.
const many=Array.from({length:80},(_,i)=>row({id:'r'+i,description:'Despesa '+i,value:i+1}));s=initial();const started=performance.now();const big=applyNotebookBatch(s,many,{...options,remember:false});assert.equal(big.count,80);assert(performance.now()-started<2000);undoNotebookBatch(s,big.id);assert.equal(s.transactions.length,1);
