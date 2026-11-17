import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync,mkdirSync,cpSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const require=createRequire(import.meta.url),admin=require('../netlify/lib/supabase-admin.js'),webpush=require('../netlify/lib/webpush.js');
const sent=[],ledger=new Map(),requests=[];let paid=false;
const payload=()=>({profile:{notificationSchedule:{hour:8,timeZone:'America/Sao_Paulo'}},transactions:[{id:'salary',desc:'Salário',date:'2026-11-02',type:'income',value:2000,method:'PIX',status:paid?'Pago':'Pendente'}],loans:[{id:'loan',person:'Cliente',due:'2026-11-03',principal:1000,interestDue:100,status:'open'}]});
admin.adminKey=()=>true;
admin.rest=async(p,o={})=>{
 requests.push(p);
 if(p.startsWith('push_prefs'))return [{user_id:'u1',hour:20,show_values:true,tz_offset_min:-180,digest:{stage:'CRITICAL',priorityTitle:'Crise'}},{user_id:'u2',hour:20,show_values:true,tz_offset_min:-180}];
 if(p.startsWith('finance_data'))return p.includes('u1')?[{payload:payload()}]:[{payload:{transactions:[],profile:{notificationSchedule:{hour:8}}}}];
 if(p.startsWith('entitlements'))return [];
 if(p.startsWith('push_subscriptions'))return p.includes('u1')?[{endpoint:'https://push.example/device'}]:[];
 if(p.startsWith('push_deliveries')){
  if(o.method==='DELETE')return null;
  if(o.method==='POST'){if(ledger.has(o.body.id))return [];ledger.set(o.body.id,{...o.body});return [o.body];}
  const id=new URL('https://test/'+p).searchParams.get('id').slice(3),row=ledger.get(id);
  if(row?.state==='pending'&&o.body?.state==='sent'){row.state='sent';return null;}
  return [];
 }
 throw Error('Unexpected path: '+p);
};
webpush.vapidFromEnv=()=>({});webpush.sendPush=async(sub,msg)=>{sent.push({sub,msg});return {ok:true};};
const RealDate=Date;let now=RealDate.parse('2026-11-02T11:00Z');
globalThis.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}};
try{
 const {handler}=require('../netlify/functions/push-cron.js');
 assert.equal((await handler()).statusCode,200);assert.equal(sent.length,3);
 assert(sent.some(x=>x.msg.key.startsWith('weekly')));assert(sent.some(x=>x.msg.title.includes('Hoje')));assert(sent.some(x=>x.msg.title.includes('Amanhã')));
 assert(sent.every(x=>x.sub.endpoint==='https://push.example/device'));
 await handler();assert.equal(sent.length,3);
 // Outro dia: confirma na fonte os dados quitados; só o empréstimo continua pendente.
 paid=true;now=RealDate.parse('2026-11-03T11:00Z');await handler();assert.equal(sent.length,4);assert(sent.at(-1).msg.key.includes('loan:loan'));assert(sent.at(-1).msg.title.includes('Hoje'));
 assert(requests.some(x=>x.startsWith('finance_data?user_id=eq.u1')));assert(requests.some(x=>x.startsWith('finance_data?user_id=eq.u2')));
 console.log('Cron integrado: resumo + todos os vencimentos, isolamento de conta, fonte atual e nova data sem duplicar.');
}finally{globalThis.Date=RealDate;}
// Replica a disposição functions/ e lib/ do pacote Netlify, sem acesso a js/ no projeto.
const out=mkdtempSync(path.join(tmpdir(),'bivvo-push-package-'));
try {
 mkdirSync(path.join(out,'functions'));cpSync('netlify/functions/push-cron.js',path.join(out,'functions/push-cron.js'));
 cpSync('netlify/lib',path.join(out,'lib'),{recursive:true});
 const run=spawnSync(process.execPath,['--input-type=module','-e',"import {createRequire} from 'node:module';const r=createRequire(import.meta.url);const {financialMessages}=r('./lib/financial-notifications.js');const msgs=await financialMessages({profile:{},transactions:[]},{},'2026-11-02',8);if(msgs.length!==1)throw Error('Pacote incompleto');"],{cwd:out,encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);
 console.log('Empacotamento isolado: motor ESM e dependências carregam sem diretório js/ externo.');
}finally{rmSync(out,{recursive:true,force:true});}
const sql=readFileSync('supabase-notificacoes-semanais.sql','utf8');assert(!sql.includes('drop table'));assert(!sql.includes('truncate'));
