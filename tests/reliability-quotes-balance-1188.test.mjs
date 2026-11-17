import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {performance} from 'node:perf_hooks';
import {emptyState} from '../js/store.js';
import {balance,computeFresh,adjustmentTx,balanceAdjustment} from '../js/finance.js';
import {reconcileBalance} from '../js/balance-reconciliation.js';
import {quoteFromResponse,quoteLabel,applyQuote,requestQuote,quoteTime} from '../js/market-quotes.js';
const require=createRequire(import.meta.url),server=require('../netlify/functions/quote.js');
let n=0;async function test(label,fn){await fn();n++;console.log('PASS '+label);}
await test('Cotação correta, horário real, segundos e milissegundos',()=>{
 const q=quoteFromResponse({symbol:'XPML11',price:97.5,currency:'BRL',source:'brapi',quotedAt:'2026-10-30T12:30:00Z',fetchedAt:'2026-10-30T12:45:00Z'},'xpml11.sa');
 assert.equal(q.symbol,'XPML11');assert.equal(q.price,97.5);assert.equal(q.quotedAt,'2026-10-30T12:30:00.000Z');
 assert.equal(quoteTime(1793363400),quoteTime(1793363400000));assert.equal(quoteTime('invalid'),null);
 assert.match(quoteLabel({marketPrice:q.price,quoteAt:q.quotedAt,quoteSource:q.source}),/30\/10\/2026/);
});
await test('Ativo errado, moeda estrangeira ou preço inválido não substituem valores',()=>{
 assert.throws(()=>quoteFromResponse({symbol:'KNCR11',price:1,currency:'BRL'},'XPML11'));
 for(const price of [0,-1,NaN,Infinity])assert.throws(()=>quoteFromResponse({symbol:'XPML11',price,currency:'BRL'},'XPML11'));
 assert.throws(()=>quoteFromResponse({symbol:'XPML11',price:97.5,currency:'USD'},'XPML11'));
 const x={name:'XPML11',marketPrice:105.8,costBasis:516.25,quantity:5};const before=JSON.stringify(x);
 assert.equal(applyQuote(x,{symbol:'KNCR11',price:1}),false);assert.equal(JSON.stringify(x),before);
});
await test('Sem horário conhecido não inventa atualização; manual é identificada',()=>{
 assert.match(quoteLabel({marketPrice:1,quoteAt:'2026-10-30'}),/horário.*desconhecido/);
 assert.match(quoteLabel({marketPrice:1,quoteFetchedAt:'2026-10-30T12:00Z'}),/horário.*desconhecido/);
 assert.match(quoteLabel({marketPrice:1,quoteSource:'manual',quoteFetchedAt:'2026-10-30T12:00Z'}),/manual/);
 assert.match(quoteLabel({}),/Sem cotação/);assert.match(quoteLabel({marketPrice:1,quoteError:'Falhou'}),/falhou/);
});
await test('Atualizar preço preserva quantidade, custo e data de compra',()=>{
 const x={name:'XPML11',quantity:5,purchasePrice:103.25,costBasis:516.25,purchaseDate:'2026-01-01'};
 const q=quoteFromResponse({symbol:'XPML11',price:97.5,currency:'BRL',source:'brapi',quotedAt:null},'XPML11');
 assert(applyQuote(x,q));assert.equal(x.quantity,5);assert.equal(x.costBasis,516.25);assert.equal(x.purchasePrice,103.25);assert.equal(x.quoteAt,null);
});
await test('Cliente rejeita falha e mantém o objeto original intacto',async()=>{
 let calls=0;
 await assert.rejects(()=>requestQuote('XPML11',{token:'test',fetcher:async(url,opts)=>{calls++;assert(opts.headers.Authorization==='Bearer test');assert(url.includes('XPML11'));return Response.json({error:'Falha temporária'},{status:503});}}),/Falha temporária/);
 assert.equal(calls,1);await assert.rejects(()=>requestQuote('https://bad',{fetcher:()=>{throw Error('Não deveria consultar');}}),/inválido/);
});
await test('Servidor: chave secreta nova, token legado e preço sem data fabricada',async()=>{
 const saved=global.fetch;const oldKey=process.env.SUPABASE_SECRET_KEY,oldLegacy=process.env.SUPABASE_SERVICE_ROLE_KEY,oldBrapi=process.env.BRAPI_API_KEY;
 let mode='ok',authenticated=true,allowed=true,headers;
 process.env.BRAPI_API_KEY='server-token';process.env.SUPABASE_SECRET_KEY='sb_secret_test';delete process.env.SUPABASE_SERVICE_ROLE_KEY;
 global.fetch=async(url,opts={})=>{
  if(url.includes('/auth/v1/user'))return authenticated?Response.json({id:'u'}):Response.json({}, {status:401});
  if(url.includes('/rpc/bivvo_rate_limit')){headers=opts.headers;return Response.json(allowed);}
  if(url.startsWith('https://brapi.dev/')){
   assert(opts.headers.Authorization==='Bearer server-token');
   if(mode==='outage')return Response.json({}, {status:503});
   if(mode==='limit')return Response.json({}, {status:429});
   return Response.json({results:[{symbol:mode==='wrong'?'KNCR11':'XPML11',requestedSymbol:'XPML11',data:{regularMarketPrice:97.5,currency:mode==='currency'?'USD':'BRL',...(mode==='timestamp'?{regularMarketTime:'2026-10-30T12:30:00Z'}:{})}}]});
  }
  throw Error('Unexpected request');
 };
 const run=()=>server.handler({httpMethod:'GET',headers:{authorization:'Bearer session'},queryStringParameters:{ticker:'XPML11'}});
 try{
  let result=await run();assert.equal(result.statusCode,200);const data=JSON.parse(result.body);assert.equal(data.quotedAt,null);assert(data.fetchedAt);assert.equal(headers.apikey,'sb_secret_test');assert(!headers.Authorization);
  process.env.SUPABASE_SECRET_KEY='eyJ_legacy_test';await run();assert.equal(headers.Authorization,'Bearer eyJ_legacy_test');
  mode='timestamp';result=await run();assert.equal(JSON.parse(result.body).quotedAt,'2026-10-30T12:30:00.000Z');
  mode='wrong';assert.equal((await run()).statusCode,422);mode='currency';assert.equal((await run()).statusCode,422);
  mode='outage';assert.equal((await run()).statusCode,502);mode='limit';assert.equal((await run()).statusCode,429);
  authenticated=false;assert.equal((await run()).statusCode,401);authenticated=true;allowed=false;assert.equal((await run()).statusCode,429);
 }finally{global.fetch=saved;for(const[k,v]of Object.entries({SUPABASE_SECRET_KEY:oldKey,SUPABASE_SERVICE_ROLE_KEY:oldLegacy,BRAPI_API_KEY:oldBrapi})){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
const tx=(id,value,type,extra={})=>({id,value,type,date:'2026-10-30',desc:id,status:'Pago',method:'PIX',...extra});
await test('Composição usa o motor real: cartão, principal, juros, aportes e pendências',()=>{
 const s=emptyState();s.transactions=[tx('opening',1000,'income',{kind:'opening'}),tx('salary',2000,'income'),tx('rent',700,'expense'),tx('purchase',300,'expense',{method:'Crédito',cardPaymentManaged:true}),tx('invoice',100,'expense',{transactionRole:'card_payment'}),tx('loan-out',500,'expense',{transactionRole:'loan_principal_out'}),tx('principal',500,'income',{transactionRole:'loan_principal_return'}),tx('interest',50,'income',{transactionRole:'loan_interest_income'}),tx('pending',50,'expense',{status:'Pendente'}),tx('future',30,'expense',{date:'2099-01-01'}),tx('investment',100,'expense',{kind:'save'})];
 const before=JSON.stringify(s),r=reconcileBalance(s,'2026-10-30');assert.equal(r.balance,2150);assert.equal(r.positive-r.negative,r.balance);assert.equal(r.balance,computeFresh(()=>balance(s,'2026-10-30')));assert.equal(r.excluded.length,5);assert.equal(JSON.stringify(s),before);
});
await test('Possíveis duplicados são sinalizados sem apagar ou corrigir automaticamente',()=>{
 const s=emptyState();s.transactions=[tx('a',20,'expense',{desc:'Mercado'}),tx('b',20,'expense',{desc:'Mercado'})];
 const before=JSON.stringify(s),r=reconcileBalance(s,'2026-10-30');assert.equal(r.duplicateGroups.length,1);assert.equal(r.balance,-40);assert.equal(JSON.stringify(s),before);
});
await test('Ajuste explícito pode ser negativo e não vira receita nem despesa de consumo',()=>{
 const s=emptyState();s.transactions=[tx('a',100,'income')];const diff=balanceAdjustment(-30,s);assert.equal(diff,-130);
 const t=adjustmentTx(diff,{id:'adjust',date:'2026-10-30'});assert.equal(t.kind,'opening');assert.equal(t.type,'expense');assert.equal(t.value,130);
 s.transactions.push(t);assert.equal(reconcileBalance(s,'2026-10-30').balance,-30);assert.equal(adjustmentTx(0),null);
});
await test('Composição de 10 mil registros sem alterar dados',()=>{
 const s=emptyState();s.transactions=Array.from({length:10000},(_,i)=>tx(String(i),i%100,i%2?'income':'expense'));
 const before=JSON.stringify(s),start=performance.now(),r=reconcileBalance(s,'2026-10-30'),elapsed=performance.now()-start;
 assert.equal(r.included.length+r.excluded.length,10000);assert.equal(JSON.stringify(s),before);assert(elapsed<2000);console.log('10 mil registros: '+elapsed.toFixed(1)+' ms');
});
console.log(`${n} cenários de cotações e conferência passaram.`);
