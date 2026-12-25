import assert from 'node:assert/strict';
globalThis.sessionStorage={getItem(){return null},setItem(){},removeItem(){}};
globalThis.localStorage=globalThis.sessionStorage;
const F=await import('../js/finance.js');
const s={cards:[{id:'c1',name:'Nubank',close:25,due:5}],investments:[],transactions:[
{id:'a',type:'expense',date:'2026-12-02',cat:'Moradia',value:900,status:'Pendente',method:'Boleto'},
{id:'b',type:'expense',date:'2026-12-08',cat:'Mercado',value:300,status:'Pago',method:'PIX'},
{id:'c',type:'expense',date:'2026-11-20',cat:'Compras',value:200,status:'Pendente',method:'Crédito',card:'Nubank',invoice:'2026-11'},
{id:'d',type:'expense',date:'2026-12-20',cat:'Compras',value:150,status:'Parcelado',method:'Crédito',card:'Nubank',invoice:'2026-12'},
{id:'e',type:'expense',date:'2026-12-05',cat:'Cartão de crédito',value:200,status:'Pago',method:'PIX',transactionRole:'card_payment'},
{id:'f',type:'expense',date:'2026-12-28',cat:'Investimentos',kind:'save',value:50,status:'Pago',method:'PIX'}
]};
const dec=F.monthCommittedExpenses('2026-12',s);
assert.equal(dec.total,1400);
assert.equal(dec.credit,200);
assert.equal(dec.direct,1200);
assert.equal(dec.pending,1100);
assert.equal(dec.paid,300);
assert.equal(dec.cats.reduce((sum,c)=>sum+c.value,0),dec.total);
assert.equal(F.monthCommittedExpenses('2027-01',s).total,150);
console.log('Month total: expenses, pending, paid, card invoice and installments without double counting.');
