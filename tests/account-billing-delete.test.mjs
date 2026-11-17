import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {handler}=require('../netlify/functions/account-delete.js');
process.env.SUPABASE_SECRET_KEY='test-placeholder';
process.env.MERCADOPAGO_ACCESS_TOKEN='test-placeholder';
const now=Math.floor(Date.now()/1000);
const token='mock.'+Buffer.from(JSON.stringify({sub:'user',aal:'aal1',amr:[{method:'password',timestamp:now}]})).toString('base64url')+'.mock';
const event={httpMethod:'POST',headers:{authorization:'Bearer '+token}};
const saved=global.fetch;
let states, calls, fail, unconfirmed, pageCount;
function reset(values){states=new Map(values);calls=[];fail=null;unconfirmed=false;pageCount=0;}
global.fetch=async(url,options={})=>{
 const method=options.method||'GET';calls.push([url,method]);
 if(url.endsWith('/auth/v1/user'))return Response.json({id:'user'});
 if(url.includes('/rpc/bivvo_user_has_verified_mfa'))return Response.json(false);
 if(url.includes('/rest/v1/billing_subscriptions?')&&method==='GET'){
  pageCount++;
  const rows=[...states.keys()].map(id=>({id,mp_subscription_id:id}));
  return Response.json(pageCount===1?rows.slice(0,100):rows.slice(100));
 }
 if(url.includes('/preapproval/')){
  const id=url.split('/').at(-1);
  if(id===fail) return new Response('unavailable',{status:503});
  if(method==='PUT'&&!unconfirmed)states.set(id,'cancelled');
  return Response.json({id,status:states.get(id)});
 }
 if(url.includes('/rest/v1/billing_subscriptions?')&&method==='PATCH')return new Response(null,{status:204});
 if(method==='DELETE'){
  assert([...states.values()].every(s=>s==='cancelled'),'Conta excluída com cobrança ativa');
  return new Response(null,{status:204});
 }
 throw Error(url);
};
try{
 reset([['a','authorized'],['b','paused'],['c','pending'],['d','cancelled']]);
 assert.equal((await handler(event)).statusCode,200);
 assert.equal(calls.filter(([u,m])=>u.includes('/preapproval/')&&m==='PUT').length,3);
 reset([['a','authorized']]);fail='a';
 assert.equal((await handler(event)).statusCode,503);
 assert(!calls.some(([,m])=>m==='DELETE'));
 // Repetir após uma falha preserva a conta e permite concluir o cancelamento.
 fail=null;pageCount=0;assert.equal((await handler(event)).statusCode,200);
 reset([['a','authorized']]);unconfirmed=true;
 assert.equal((await handler(event)).statusCode,503);
 assert(!calls.some(([,m])=>m==='DELETE'));
 reset([]);assert.equal((await handler(event)).statusCode,200);
 reset(Array.from({length:101},(_,i)=>[String(i).padStart(3,'0'),'cancelled']));
 assert.equal((await handler(event)).statusCode,200);assert.equal(pageCount,2);
}finally{global.fetch=saved;}
console.log('Exclusão: todas as assinaturas, falha do provedor, confirmação, repetição e paginação.');
