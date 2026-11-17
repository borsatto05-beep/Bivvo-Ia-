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

remote={...store.emptyState({onboarded:true,name:'Pessoa'}),rev:'initial',transactions:[{id:'salary',value:300,date:'2026-11-01',type:'income'},{id:'interest',loanId:'loan',value:20,date:'2026-11-01',type:'income'}],loans:[{id:'loan',person:'Cliente',principal:100}],loanPayments:[],loanCycles:[]};
await open();
const original=clone(remote);
fail=true;await assert.rejects(()=>cloud.resetScopedData('capital'));
assert.deepEqual(remote,original,'Falha de rede não apaga dados remotos');
assert.equal(store.getState().loans.length,1,'Falha de rede não apaga dados locais');
fail=false;
beforeWrite=()=>{remote.rev='other-device';remote.transactions.push({id:'new',value:10,date:'2026-11-01',type:'income'});};
await assert.rejects(()=>cloud.resetScopedData('capital'),/outro aparelho/);
assert.equal(remote.loans.length,1);assert(remote.transactions.some(t=>t.id==='new'));
await cloud.resetScopedData('capital');
assert.equal(remote.loans.length,0);assert.deepEqual(remote.transactions.map(t=>t.id),['salary','new']);
assert.equal(store.getState().loans.length,0);assert(remote.resetAt);assert(remote.deletedRecords.interest);
await cloud.signOut();
remote=clone(original);await open();
await cloud.resetScopedData('finance');
assert.equal(remote.loans[0].id,'loan');assert.deepEqual(remote.transactions.map(t=>t.id),['interest']);
assert.equal(store.getState().loans[0].id,'loan');assert.equal(store.getState().transactions[0].id,'interest');
await cloud.signOut();
console.log('Scoped sync: network errors, revision conflicts, preserved remote edits and verified resets passed.');
