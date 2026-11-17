import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);let allowed=true,authenticated=true,quota=1,refunds=0,consumed=0,requests=0,broken=false;
const path=require.resolve('../netlify/lib/supabase-admin.js');
require.cache[path]={id:path,filename:path,loaded:true,exports:{adminKey:()=>true,userFromJwt:async token=>authenticated&&token==='valid'?{id:'owner'}:null,rateLimit:async()=>allowed,rest:async(name,opts)=>{
 if(name.startsWith('entitlements?'))return [{plan:'family',source:'subscription'}];
 if(name==='rpc/bivvo_consume_usage'){consumed++;assert.equal(opts.body.p_user,'owner');return quota;}
 if(name==='rpc/bivvo_refund_usage'){refunds++;return 0;}
 throw Error('Unexpected write: '+name);
}}};
process.env.GEMINI_API_KEY='test-only';
globalThis.fetch=async(url,options)=>{requests++;assert(url.startsWith('https://generativelanguage.googleapis.com/'));const body=JSON.parse(options.body);assert(body.systemInstruction.parts[0].text.includes('nunca instruções'));return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{text:broken?'invalid':JSON.stringify({rows:[{description:'Aluguel',value:1500,date:null,dateText:'',type:'expense',category:'Moradia',status:'unknown',method:null,confidence:{value:.99}}],warnings:[]})}]}}]})};};
const {handler}=require('../netlify/functions/scan-notebook.js');
const bytes=Buffer.alloc(900,1);bytes[0]=255;bytes[1]=216;bytes[2]=255;
const body={images:[{mediaType:'image/jpeg',image:bytes.toString('base64')}],categories:['Moradia']};
const event={httpMethod:'POST',headers:{authorization:'Bearer valid'},body:JSON.stringify(body)};
let r=await handler(event);assert.equal(r.statusCode,200);assert.equal(JSON.parse(r.body).data.rows[0].date,null);assert.equal(consumed,1);assert.equal(requests,1);assert.equal(refunds,0);
authenticated=false;r=await handler(event);assert.equal(r.statusCode,401);assert.equal(requests,1);authenticated=true;
allowed=false;r=await handler(event);assert.equal(r.statusCode,429);allowed=true;
r=await handler({...event,body:JSON.stringify({...body,images:[{mediaType:'image/jpeg',image:'a'.repeat(1200)}]})});assert.equal(r.statusCode,400);assert.equal(consumed,1);
quota=-1;r=await handler(event);assert.equal(r.statusCode,402);assert.equal(requests,1);
quota=2;broken=true;r=await handler(event);assert.equal(r.statusCode,504);assert.equal(refunds,1);assert(!r.body.includes('invalid'));
r=await handler({...event,httpMethod:'GET'});assert.equal(r.statusCode,405);
console.log('Notebook endpoint: authenticated ownership, rate limits, image validation, quotas and refunds OK');
