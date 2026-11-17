import assert from 'node:assert/strict';
const clone=x=>JSON.parse(JSON.stringify(x));
let remote={rev:'v1',transactions:[{id:'a',value:20,date:'2026-10-07',type:'expense'}]},beforeWrite=null,fail=false;
const storage=new Map();
globalThis.sessionStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
globalThis.localStorage=globalThis.sessionStorage;
Object.defineProperty(globalThis,'navigator',{value:{onLine:true},configurable:true});
class Query {
 constructor(){this.filters=[];}
 select(){return this;}
 eq(k,v){this.filters.push([k,v]);return this;}
 is(k,v){this.filters.push([k,v]);return this;}
 async maybeSingle(){return {data:remote?{payload:clone(remote)}:null,error:null};}
 update(body){this.body=body;this.mode='update';return this;}
 async insert(body){if(beforeWrite){beforeWrite();beforeWrite=null;}if(remote)return {error:{code:'23505'}};remote=clone(body.payload);return {error:null};}
 async upsert(body){remote=clone(body.payload);return {error:null};}
 then(resolve,reject){return (async()=>{
  if(beforeWrite){beforeWrite();beforeWrite=null;}
  if(fail)return {error:{message:'Network failed'}};
  const expected=this.filters.find(([k])=>k==='payload->>rev')?.[1];
  if((remote?.rev||null)!==expected)return {data:[],error:null};
  remote=clone(this.body.payload);return {data:[{user_id:'user'}],error:null};
 })().then(resolve,reject);}
}
const client={from:()=>new Query(),auth:{onAuthStateChange(){},getSession:async()=>({data:{session:{user:{id:'user'}}}}),mfa:{listFactors:async()=>({data:{totp:[]}})},signOut:async()=>({error:null})}};
globalThis.window={supabase:{createClient:()=>client},addEventListener(){},dispatchEvent(){}};
const store=await import('../js/store.js'),cloud=await import('../js/cloud.js');
const open=()=>cloud.initAuth({onSignedIn:async()=>store.load(await cloud.loadRemote(),{userId:'user'})});

const {applyNotebookBatch,undoNotebookBatch}=await import('../js/notebook-intelligence.js');
const categoriesFor=()=>['Moradia','Outros'];
const confidence=Object.fromEntries(['description','value','date','type','category','status','method'].map(k=>[k,.99]));
const row={id:'row',include:true,description:'Aluguel',value:100,date:'2026-11-01',type:'expense',nature:'expense',natureConfirmed:true,category:'Moradia',status:'paid',method:'PIX',confidence,reviewed:true};
remote={...store.emptyState({onboarded:true,name:'Pessoa'}),rev:'initial'};
await open();
fail=true;await assert.rejects(()=>cloud.commitFinancialBatch(s=>applyNotebookBatch(s,[row],{categoriesFor,batchId:'import-1'})));
assert.equal(remote.transactions.length,0);assert.equal(store.getState().transactions.length,0);fail=false;
beforeWrite=()=>{remote.rev='device-2';remote.transactions.push({id:'concurrent',desc:'Outro',value:1,type:'income',date:'2026-11-01'});};
await assert.rejects(()=>cloud.commitFinancialBatch(s=>applyNotebookBatch(s,[row],{categoriesFor,batchId:'import-1'})),/Outro aparelho/);
assert.equal(remote.transactions.length,1);assert.equal(remote.transactions[0].id,'concurrent');
const batch=await cloud.commitFinancialBatch(s=>applyNotebookBatch(s,[row],{categoriesFor,batchId:'import-1'}));assert.equal(batch.id,'import-1');assert.equal(remote.transactions.length,2);assert.equal(remote.importBatches.length,1);
await cloud.commitFinancialBatch(s=>applyNotebookBatch(s,[row],{categoriesFor,batchId:'import-1'}));assert.equal(remote.transactions.length,2);
await cloud.commitFinancialBatch(s=>undoNotebookBatch(s,'import-1'));assert.equal(remote.transactions.length,1);assert.equal(remote.transactions[0].id,'concurrent');assert(remote.deletedRecords['import-1']);
await cloud.signOut();
remote={...store.emptyState({onboarded:true,name:'Pessoa'}),rev:'company-initial',financialProfiles:{company:{...store.emptyState(),transactions:[]}}};
await open();await cloud.commitFinancialBatch(s=>applyNotebookBatch(s,[row],{categoriesFor,batchId:'company-import',environment:'company'}),{environment:'company'});
assert.equal(remote.transactions.length,0);assert.equal(remote.financialProfiles.company.transactions.length,1);assert.equal(store.activeFinanceProfile(),'company');assert.equal(store.getState().importBatches[0].id,'company-import');
await cloud.signOut();console.log('Atomic notebook sync: failed writes, conflicts, idempotency, guarded undo, tombstones and company isolation OK');
