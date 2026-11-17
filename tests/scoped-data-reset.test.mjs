import assert from 'node:assert/strict';
globalThis.sessionStorage={getItem:()=>null,setItem(){},removeItem(){}};
const {buildScopedReset}=await import('../js/data-reset.js');
const store=await import('../js/store.js');
const {setPaidAccess}=await import('../js/paid-access.js');
const {mergePayload}=await import('../js/sync-merge.js');
const now='2026-11-06T16:00:00.000Z';
const tx=(id,extra={})=>({id,type:'income',value:100,date:'2026-11-01',status:'Pago',cat:'Salário',desc:id,...extra});
const environment={...store.emptyState(),transactions:[tx('salary'),tx('interest',{loanId:'loan',transactionRole:'loan_interest_income'}),tx('principal',{loanPaymentId:'payment',transactionRole:'loan_principal_return'}),tx('transfer',{transactionRole:'capital_transfer_in',type:'expense'}),tx('legacy',{isLoan:true})],loans:[{id:'loan',person:'Cliente',principal:200,interestDue:10}],loanPayments:[{id:'payment',loanId:'loan',principal:50,interest:10}],loanCycles:[{id:'cycle',loanId:'loan',type:'created'}],cards:[{id:'card',name:'Teste',limit:1000}],goals:[{id:'goal',name:'Meta',target:1000,saved:50}],companyProducts:[{id:'product'}],budget_limits:{Mercado:200},deletedRecords:{'old':'2026-10-01T00:00:00Z'}};
const input={...structuredClone(environment),profile:{onboarded:true,name:'Pessoa',activeFinanceProfile:'company',incomeDay:5,modules:{loans:true}},financialProfiles:{company:structuredClone(environment)}};
const before=JSON.stringify(input);
const finance=buildScopedReset(input,'finance',now);
assert.equal(JSON.stringify(input),before,'A prévia não altera os dados originais');
for(const data of [finance,finance.financialProfiles.company]){
 assert.deepEqual(data.transactions.map(x=>x.id),['interest','principal','transfer','legacy']);
 for(const key of ['loans','loanPayments','loanCycles']) assert.deepEqual(data[key],environment[key]);
 for(const key of ['cards','goals','companyProducts']) assert.deepEqual(data[key],[]);
 assert.deepEqual(data.budget_limits,{});assert.equal(data.deletedRecords.salary,now);assert(data.deletedRecords.old);
}
assert.equal(finance.profile.name,'Pessoa');assert.equal(finance.profile.incomeDay,undefined);
const capital=buildScopedReset(input,'capital',now);
for(const data of [capital,capital.financialProfiles.company]){
 assert.deepEqual(data.transactions,[tx('salary')]);
 for(const key of ['loans','loanPayments','loanCycles']) assert.deepEqual(data[key],[]);
 for(const key of ['cards','goals','companyProducts','budget_limits']) assert.deepEqual(data[key],environment[key]);
 for(const id of ['interest','principal','transfer','legacy','loan','payment','cycle']) assert.equal(data.deletedRecords[id],now);
}
assert.deepEqual(capital.profile,input.profile);
// A leitura no ambiente Empresa e a volta ao Pessoal preservam exatamente a área escolhida.
setPaidAccess('family');store.load(finance,{demo:true});
assert.equal(store.activeFinanceProfile(),'company');assert.equal(store.getState().loans[0].id,'loan');assert.equal(store.getState().cards.length,0);
store.switchFinanceProfile('personal');assert.equal(store.getState().loans[0].id,'loan');assert.equal(store.getState().transactions.length,4);
// Mesmo uma mesclagem de snapshot antigo respeita os tombstones da limpeza.
const merged=mergePayload(input,capital,new Set(),input);
assert.deepEqual(merged.transactions.map(x=>x.id),['salary']);assert.equal(merged.loans.length,0);assert.equal(merged.financialProfiles.company.loans.length,0);
assert.throws(()=>buildScopedReset(input,'invalid'),/Escolha/);
const many={...environment,transactions:Array.from({length:20000},(_,i)=>tx('t'+i,i%2?{loanId:'loan'}:{}))};
const start=performance.now();const big=buildScopedReset(many,'finance',now);assert.equal(big.transactions.length,10000);assert(performance.now()-start<2000,'Limpeza de 20 mil lançamentos deve ser fluida');
console.log('Limpeza seletiva: isolamento, Capital legado, Empresa, migração, tombstones e volume OK');
