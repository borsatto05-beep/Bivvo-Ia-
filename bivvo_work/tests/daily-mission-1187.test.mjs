import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {performance} from 'node:perf_hooks';
import {dailyMission} from '../js/daily-mission.js';
import {emptyState} from '../js/store.js';
const require=createRequire(import.meta.url),{dailyMissionMessage,financialMessages,deliverOnce}=require('../netlify/lib/financial-notifications.js');
const state=()=>{const s=emptyState({notificationSchedule:{weekly:true,daily:true}});s.transactions=[{id:'seed',desc:'Mercado',date:'2026-11-02',type:'expense',value:45,status:'Pago',method:'PIX'}];return s;};
let n=0;async function test(name,fn){await fn();n++;console.log('PASS '+name);}
await test('Calendário semanal e destinos reais',()=>{
 const s=state();assert.equal(dailyMission(s,'2026-11-02'),null);
 assert.equal(dailyMission(s,'2026-11-03').id,'capture');
 s.cards=[{id:'c',name:'Cartão',close:20,due:5}];assert.equal(dailyMission(s,'2026-11-04').id,'cards');
 assert.equal(dailyMission(s,'2026-11-05').id,'goals');assert.equal(dailyMission(s,'2026-11-06').id,'weekend');
 assert.equal(dailyMission(s,'2026-11-07').url,'./#/inicio?simular=1');assert.equal(dailyMission(s,'2026-11-08').id,'review-week');
 const bodies=new Set(['03','04','05','06','07','08'].map(day=>dailyMission(s,'2026-11-'+day).body));assert.equal(bodies.size,6);
});
await test('Resumo desativado libera a missão de segunda; missão pode ser desligada separadamente',()=>{
 const s=state();s.profile.notificationSchedule.weekly=false;assert.equal(dailyMission(s,'2026-11-02').id,'week');
 s.profile.notificationSchedule.daily=false;assert.equal(dailyMission(s,'2026-11-03'),null);
});
await test('Quem registrou hoje recebe análise em vez de outro pedido de registro',()=>{
 const s=state();s.transactions.push({...s.transactions[0],id:'today',date:'2026-11-03'});assert.equal(dailyMission(s,'2026-11-03').id,'review');
});
await test('Cadastro vazio e retorno sem inventar acessos ou progresso',()=>{
 const s=emptyState();const m=dailyMission(s,'2026-11-03',{showValues:true});assert.equal(m.id,'capture');assert(!/R\$|%/.test(m.body));
 const old=state();old.transactions[0].date='2026-10-01';assert.equal(dailyMission(old,'2026-11-03').id,'catch-up');assert(!/sem entrar|sem abrir|dias/.test(dailyMission(old,'2026-11-03').body));
});
await test('Pendências reais têm prioridade e são atualizadas após a baixa',()=>{
 const s=state();s.transactions.push({id:'due',date:'2026-11-01',value:90,type:'expense',status:'Pendente',method:'PIX'});
 const before=JSON.stringify(s);const a=dailyMission(s,'2026-11-03');assert.equal(a.id,'review-due');assert.equal(JSON.stringify(s),before);
 assert.notEqual(dailyMission(s,'2026-11-04').body,a.body);
 s.transactions[1].status='Pago';assert.notEqual(dailyMission(s,'2026-11-03').id,'review-due');
 s.transactions[1].status='Pendente';s.deletedRecords.due='2026-11-02';assert.notEqual(dailyMission(s,'2026-11-03').id,'review-due');
});
await test('Fatura em atraso também gera revisão de pendências',()=>{
 const s=state();s.cards=[{id:'c',name:'Nubank',close:20,due:1}];s.transactions.push({id:'credit',type:'expense',value:100,date:'2026-10-10',method:'Crédito',card:'Nubank',invoice:'2026-10',status:'Pendente'});
 assert.equal(dailyMission(s,'2026-11-03').id,'review-due');s.transactions[1].status='Pago';assert.notEqual(dailyMission(s,'2026-11-03').id,'review-due');
});
await test('Progresso de meta real, com privacidade e sem incentivar aporte obrigatório',()=>{
 const s=state();s.goals=[{id:'g',name:'Reserva particular',target:1000,saved:850}];
 const show=dailyMission(s,'2026-11-05',{showValues:true});assert.equal(show.id,'goal-progress');assert.match(show.body,/85%/);assert.match(show.body,/150,00/);
 const hidden=dailyMission(s,'2026-11-05');assert(!/85|150|R\$|Reserva particular/.test(hidden.body));
 s.goals[0].saved=1000;assert.equal(dailyMission(s,'2026-11-05').id,'goals');
});
await test('Empréstimos consultam parcelas pendentes e respeitam opção de ocultar',()=>{
 const s=state();s.loans=[{id:'l',person:'Pessoa privada',principalOriginal:100,principal:100,status:'open',installmentPlan:{total:120,count:2,firstDue:'2026-11-04'}}];
 assert.equal(dailyMission(s,'2026-11-03').id,'loans');assert(!dailyMission(s,'2026-11-03').body.includes('Pessoa privada'));
 s.loanPayments=[{loanId:'l',installmentNumber:1,amount:60}];assert.notEqual(dailyMission(s,'2026-11-03').id,'loans');
 s.loanPayments=[];s.profile.notificationSchedule.loans=false;assert.notEqual(dailyMission(s,'2026-11-03').id,'loans');
});
await test('Percentuais e gastos só usam dados existentes; exclusões não entram',()=>{
 const s=state();s.transactions.push({id:'q',type:'expense',value:100,date:'2026-11-03',method:'PIX',status:'Pago'});s.deletedRecords.q='2026-11-04';
 const m=dailyMission(s,'2026-11-08',{showValues:true});assert.match(m.body,/45,00/);assert(!m.body.includes('145'));
});
await test('Horário diário próprio, meia-noite e tentativas posteriores',async()=>{
 const s=state();assert.equal(await dailyMissionMessage(s,{hour:20},'2026-11-03',19),null);
 assert(await dailyMissionMessage(s,{hour:20},'2026-11-03',20));assert(await dailyMissionMessage(s,{hour:20},'2026-11-03',23));
 assert(await dailyMissionMessage(s,{hour:0},'2026-11-03',0));assert.equal(await dailyMissionMessage(s,{hour:0,last_sent_on:'2026-11-03'},'2026-11-03',0),null);
});
await test('Segunda só tem um convite mesmo com horários diferentes e mudança de preferência',async()=>{
 const s=state(),p={hour:20};const weekly=(await financialMessages(s,p,'2026-11-02',8)).find(m=>m.key.startsWith('weekly'));
 assert(weekly);assert.equal(await dailyMissionMessage(s,p,'2026-11-02',20),null);
 s.profile.notificationSchedule.weekly=false;const daily=await dailyMissionMessage(s,p,'2026-11-02',20);assert.equal(weekly.deliveryKey,daily.deliveryKey);
 const rows=new Map();let sent=0;const args={rest:async(path,o)=>{if(o.method==='POST'){if(rows.has(o.body.id))return [];rows.set(o.body.id,o.body);return [o.body];}return [];},sendPush:async()=>{sent++;return{ok:true};},vapid:{},userId:'u',sub:{endpoint:'https://push.example/device'}};
 await deliverOnce({...args,message:weekly});await deliverOnce({...args,message:daily});assert.equal(sent,1);
});
await test('Espaço Empresa usa dados próprios e destinos empresariais',async()=>{
 const personal=state(),company=state();company.transactions[0].value=777;
 personal.profile.activeFinanceProfile='company';personal.financialProfiles={company};
 const m=await dailyMissionMessage(personal,{hour:8,show_values:true},'2026-11-08',8);assert.match(m.body,/777,00/);assert(!m.body.includes('45,00'));
 assert.equal((await dailyMissionMessage(personal,{hour:8},'2026-11-05',8)).url,'./#/planos?tab=custos');
 assert.equal((await dailyMissionMessage(personal,{hour:8},'2026-11-07',8)).url,'./#/planos?tab=simuladores');
});
await test('Payload curto, texto seguro, sem chaves privadas nem gravação de finanças',()=>{
 const s=state();s.goals=[{id:'g',name:'<script>alert(1)</script>'.repeat(20),target:1000,saved:900}];
 const m=dailyMission(s,'2026-11-05',{showValues:true});assert(Buffer.byteLength(JSON.stringify(m))<3500);assert(m.url.startsWith('./#/'));
 const source=readFileSync('js/daily-mission.js','utf8');assert(!/fetch\(|localStorage|service_role|VAPID_PRIVATE_KEY|\.commit\(/.test(source));assert.equal(dailyMission(s,'2026-02-31'),null);
});
await test('Risco financeiro usa projeção atual, fuso local e mantém o motor existente',()=>{
 const s=state();s.transactions.push({id:'income',date:'2026-11-03',type:'income',value:100,status:'Pago'}, {id:'future',date:'2026-11-04',type:'expense',value:200,status:'Pendente',method:'PIX'});
 assert.equal(dailyMission(s,'2026-11-03').id,'forecast-risk');
 // Uma entrada posterior ao dia local não pode criar saldo disponível hoje.
 s.transactions.push({id:'future-paid',date:'2026-11-04',type:'income',value:10000,status:'Pago'});
 assert.equal(dailyMission(s,'2026-11-03').id,'forecast-risk');
 s.transactions[1].value=1000;assert.notEqual(dailyMission(s,'2026-11-03').id,'forecast-risk');
});
await test('Desempenho com 10 mil registros',()=>{
 const s=state();s.transactions=Array.from({length:10000},(_,i)=>({...s.transactions[0],id:String(i)}));const before=JSON.stringify(s),start=performance.now();const m=dailyMission(s,'2026-11-08',{showValues:true});const elapsed=performance.now()-start;
 assert(m);assert.equal(JSON.stringify(s),before);assert(elapsed<2000);console.log('Missão com 10 mil registros: '+elapsed.toFixed(1)+' ms');
});
console.log(`${n} cenários de Missão do dia passaram.`);
