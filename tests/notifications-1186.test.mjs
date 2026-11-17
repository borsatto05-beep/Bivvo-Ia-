import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {performance} from 'node:perf_hooks';
import {readFileSync} from 'node:fs';
import {financialEvents,weeklyAgenda,weekBounds,notificationSchedule} from '../js/notification-events.js';
import {emptyState} from '../js/store.js';
const require=createRequire(import.meta.url);
const {financialMessages,localClock,deliverOnce}=require('../netlify/lib/financial-notifications.js');
let checks=0;const test=async(name,fn)=>{await fn();checks++;console.log('PASS '+name);};
const base=()=>emptyState({notificationSchedule:{hour:8,timeZone:'America/Sao_Paulo'}});
const tx=(id,type,date,value=100,extra={})=>({id,type,date,value,status:'Pendente',desc:id,method:'PIX',...extra});
await test('Segunda a domingo, cruzando mês e ano',()=>{
 assert.deepEqual(weekBounds('2026-11-01'),{start:'2026-10-26',end:'2026-11-01'});
 assert.deepEqual(weekBounds('2027-01-01'),{start:'2026-12-28',end:'2027-01-03'});
 assert.throws(()=>weekBounds('2026-02-31'));
});
const s=base();s.transactions=[tx('Luz','expense','2026-11-02',89.91),tx('Salário','income','2026-11-03',2000),
 tx('Quitada','expense','2026-11-03',100,{status:'Pago'}),tx('Recebida','income','2026-11-03',100,{status:'Pago'}),
 tx('Apagada','income','2026-11-03',100),tx('Crédito','expense','2026-10-15',300,{method:'Crédito',card:'Nubank',invoice:'2026-10'}),
 tx('Fora','income','2026-11-09'),tx('Inválida','expense','2026-11-40')];
s.deletedRecords.Apagada='2026-11-01';s.cards=[{id:'c',name:'Nubank',close:20,due:3}];
s.loans=[{id:'l',person:'João',principal:1000,principalOriginal:1000,interestDue:50,due:'2026-11-04',status:'open'},
 {id:'paid',person:'Quitado',principal:1000,interestDue:50,due:'2026-11-04',status:'paid'},
 {id:'p',person:'Ana',principalOriginal:300,principal:300,interestDue:30,status:'open',installmentPlan:{principal:300,total:330,count:3,firstDue:'2026-11-05'}}];
s.loanPayments=[{id:'payment',loanId:'p',installmentNumber:1,amount:30,principal:25,interest:5}];
await test('Entradas, despesas, fatura e empréstimos sem duplicar compras nem quitados',()=>{
 const initial=JSON.stringify(s),a=weeklyAgenda(s,'2026-11-02');assert.equal(a.events.length,5);assert.equal(a.income,3130);assert.equal(a.expense,389.91);assert.equal(a.loans,1130);
 assert.equal(a.events.find(e=>e.id==='loan:p:1').value,80);assert.equal(JSON.stringify(s),initial);
});
await test('Cada parcela no seu mês, inclusive futura com app fechado',()=>{
 const events=financialEvents(s,'2026-12-01','2026-12-07');assert.equal(events.find(e=>e.id==='loan:p:2').value,110);
 const copy=structuredClone(s);copy.loanPayments.push({loanId:'p',installmentNumber:1,amount:80});
 assert(!financialEvents(copy,'2026-11-02','2026-11-08').some(e=>e.id==='loan:p:1'));
 copy.loans[0].due='2026-12-04';assert(!weeklyAgenda(copy,'2026-11-02').events.some(e=>e.id==='loan:l'));
});
await test('Recorrências futuras, pausa e exclusão sem recriar ocorrência',()=>{
 const p=base();p.fixed=[{id:'f',name:'Aluguel',type:'expense',value:700,due:2,startYM:'2026-01'},
 {id:'sal',name:'Renda',type:'income',value:2000,due:3,startYM:'2026-01'},
 {id:'paused',name:'Pausada',type:'expense',value:999,due:4,paused:true}];
 const events=financialEvents(p,'2027-02-01','2027-02-07');assert.equal(events.length,2);
 const again=financialEvents(p,'2027-02-01','2027-02-07');assert.deepEqual(events.map(e=>e.id),again.map(e=>e.id));
 p.generatedRecurring=['fixed|f|2027-02'];assert.equal(financialEvents(p,'2027-02-01','2027-02-07').length,1);
 p.generatedRecurring=[];p.fixed[0].paidThroughYM='2027-02';assert.equal(financialEvents(p,'2027-02-01','2027-02-07').length,1);
});
await test('Todos os eventos hoje e amanhã, resumo separado e sem bloqueio por plano',async()=>{
 const p=base();p.transactions=Array.from({length:12},(_,i)=>tx(String(i),'expense',i%2?'2026-11-03':'2026-11-02',100+i));
 let messages=await financialMessages(p,{show_values:true},'2026-11-02',8);assert.equal(messages.length,13);
 assert.equal(new Set(messages.map(m=>m.key)).size,13);assert(messages.some(m=>m.key.startsWith('weekly')));
 assert(messages.some(m=>m.title.includes('Hoje')));assert(messages.some(m=>m.title.includes('Amanhã')));
 assert(messages.every(m=>Buffer.byteLength(JSON.stringify(m))<3500));
 assert.equal((await financialMessages(p,{},'2026-11-02',7)).length,0);
 assert.equal((await financialMessages(p,{},'2026-11-02',12)).length,13);
 assert.equal((await financialMessages(p,{},'2026-11-03',8)).length,6);
});
await test('Privacidade: ocultar valores e nomes; preferências de empréstimos e lembretes',async()=>{
 let msgs=await financialMessages(s,{show_values:false},'2026-11-02',8);
 assert(msgs.every(m=>!JSON.stringify(m).includes('R$')&&!m.body.includes('João')&&!m.body.includes('Luz')));
 const copy=structuredClone(s);copy.profile.notificationSchedule={hour:0,due:false,weekly:false};assert.equal(notificationSchedule(copy).hour,0);
 assert.equal((await financialMessages(copy,{},'2026-11-02',0)).length,0);
 copy.profile.notificationSchedule={hour:8,loans:false};msgs=await financialMessages(copy,{},'2026-11-04',8);
 assert(!msgs.some(m=>m.url.includes('emprestimos')));
});
await test('Fuso IANA, UTC zero, virada do dia e horário de verão',()=>{
 assert.deepEqual(localClock(Date.parse('2026-11-02T02:00Z'),{tz_offset_min:-180}),{date:'2026-11-01',hour:23});
 assert.deepEqual(localClock(Date.parse('2026-11-02T00:00Z'),{tz_offset_min:0}),{date:'2026-11-02',hour:0});
 assert.equal(localClock(Date.parse('2026-07-01T12:00Z'),{},'America/New_York').hour,8);
 assert.equal(localClock(Date.parse('2026-12-01T12:00Z'),{},'America/New_York').hour,7);
});
function fakeDb(){
 const rows=new Map(),requests=[];
 const rest=async(path,opts={})=>{
  requests.push({path,...opts});if(path.startsWith('push_subscriptions'))return [];
  const url=new URL('https://test/'+path),id=url.searchParams.get('id')?.slice(3);
  if(opts.method==='POST'){
   if(rows.has(opts.body.id))return [];rows.set(opts.body.id,{...opts.body});return [opts.body];
  }
  const row=rows.get(id);if(!row||row.state!=='pending')return [];
  const claim=url.searchParams.get('claimed_at');
  if(claim?.startsWith('lt.')&&row.claimed_at>=claim.slice(3))return [];
  if(claim?.startsWith('eq.')&&row.claimed_at!==claim.slice(3))return [];
  if(opts.method==='PATCH'){Object.assign(row,opts.body);return [row];}
  if(opts.method==='DELETE'){rows.delete(id);return null;}
  throw Error('Unexpected '+path);
 };return {rows,rest,requests};
}
await test('Deduplicação persistente por conta, aparelho, evento e dia; concorrência',async()=>{
 const db=fakeDb();let sends=0;const args={rest:db.rest,sendPush:async()=>{sends++;return {ok:true};},vapid:{},userId:'u',sub:{endpoint:'https://push.example/a'},message:{key:'due:today:event'},now:Date.parse('2026-11-02T11:00Z')};
 await Promise.all(Array.from({length:8},()=>deliverOnce(args)));assert.equal(sends,1);
 await deliverOnce(args);assert.equal(sends,1);
 await deliverOnce({...args,userId:'another'});await deliverOnce({...args,sub:{endpoint:'https://push.example/b'}});await deliverOnce({...args,message:{key:'due:tomorrow:event'}});assert.equal(sends,4);
});
await test('Falha do provedor pode tentar de novo; assinatura expirada é removida',async()=>{
 const db=fakeDb();let ok=false;const args={rest:db.rest,sendPush:async()=>({ok,gone:!ok}),vapid:{},userId:'u',sub:{endpoint:'https://push.example/a'},message:{key:'event'},now:Date.now()};
 assert.equal(await deliverOnce(args),false);assert.equal(db.rows.size,0);assert(db.requests.some(r=>r.path.startsWith('push_subscriptions')&&r.method==='DELETE'));
 ok=true;assert.equal(await deliverOnce(args),true);
});
await test('Reserva abandonada é recuperada após 15 minutos',async()=>{
 const db=fakeDb(),now=Date.now();let sends=0;const args={rest:db.rest,sendPush:async()=>{sends++;return {ok:true};},vapid:{},userId:'u',sub:{endpoint:'https://push.example/a'},message:{key:'event'},now};
 await deliverOnce(args);const row=[...db.rows.values()][0];row.state='pending';row.claimed_at=new Date(now-16*60000).toISOString();await deliverOnce(args);assert.equal(sends,2);
});
await test('Falha de deduplicação impede envio; RLS não expõe histórico nem segredos',async()=>{
 let sends=0;await assert.rejects(()=>deliverOnce({rest:async()=>{throw Error('DB unavailable');},sendPush:async()=>{sends++;},userId:'u',sub:{endpoint:'https://push.example/a'},message:{key:'event'}}));assert.equal(sends,0);
 const sql=readFileSync('supabase-notificacoes-semanais.sql','utf8');assert.match(sql,/enable row level security/i);assert.match(sql,/revoke all .* from public, anon, authenticated/i);assert(!/security definer/i.test(sql));
 const client=readFileSync('js/notification-events.js','utf8')+readFileSync('js/views/weekly-agenda.js','utf8');assert(!/SUPABASE_SECRET_KEY|VAPID_PRIVATE_KEY/.test(client));
});
await test('Fluidez: 10 mil lançamentos e 100 contratos sem mutar estado',()=>{
 const p=base();p.transactions=Array.from({length:10000},(_,i)=>tx(String(i),i%2?'income':'expense','2026-11-'+String(1+i%28).padStart(2,'0'),i+.01));
 p.loans=Array.from({length:100},(_,i)=>({id:'l'+i,principalOriginal:100,principal:100,installmentPlan:{total:120,count:12,firstDue:'2026-11-02'}}));
 const before=JSON.stringify(p),start=performance.now();const agenda=weeklyAgenda(p,'2026-11-02'),elapsed=performance.now()-start;
 assert(agenda.events.length>2000);assert.equal(JSON.stringify(p),before);assert(elapsed<2000);console.log('10 mil lançamentos: '+elapsed.toFixed(1)+' ms');
});
console.log(`${checks} cenários de notificações passaram.`);
