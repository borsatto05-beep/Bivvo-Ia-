import assert from 'node:assert/strict';
const cache = new Map(), events = new Map();
let quota = false, offline = true, remote = null, alert = null;
globalThis.sessionStorage = {
  setItem(k,v){ if(quota) throw new DOMException('Cheio','QuotaExceededError'); cache.set(k,v); },
  getItem:k=>cache.get(k)??null, removeItem:k=>cache.delete(k)
};
Object.defineProperty(globalThis,'navigator',{value:{onLine:true},configurable:true});
const client = {
  auth:{onAuthStateChange(){},getSession:async()=>({data:{session:{user:{id:'fixture'}}}}),
        mfa:{listFactors:async()=>({data:{totp:[]}})}},
  from:()=>({
    async insert({payload}) {
      if (offline) return {error:new Error('Rede indisponível')};
      remote = structuredClone(payload);
      return {error:null};
    }
  })
};
globalThis.window = {supabase:{createClient:()=>client},dispatchEvent(){},
  addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k)};
const store = await import('../js/store.js'), cloud = await import('../js/cloud.js');
await cloud.initAuth({onSignedIn:async()=>store.load(store.emptyState(),{userId:'fixture'})});
globalThis.document = {body:{append(node){alert=node;}},createElement:()=>({
  setAttribute(k,v){this[k]=v;}, style:{}, remove(){alert=null;}
})};
assert.ok(store.readSessionCache('fixture'));
quota = true;
store.commit(s=>s.transactions.push({id:'test',date:'2026-01-01',type:'expense',value:25}));
assert.equal(store.readSessionCache('fixture'),null);
assert.equal(cache.size,0);
assert.equal(alert.role,'alert');
assert.equal(cloud.syncSnapshot().cacheFailed,true);
let protectedExit=false;
events.get('beforeunload')({preventDefault(){protectedExit=true;}});
assert.ok(protectedExit);
await assert.rejects(cloud.flush,/Rede indisponível/);
assert.equal(cloud.syncSnapshot().state,'error');
assert.ok(alert);
assert.equal(store.getState().transactions[0].value,25);
quota = offline = false;
await cloud.flush();
await new Promise(resolve=>setTimeout(resolve,1000)); // O envio agendado não deve repetir o flush.
assert.equal(remote.transactions[0].value,25);
assert.equal(store.readSessionCache('fixture').transactions[0].value,25);
assert.equal(store.readSessionCache('other'),null);
assert.equal(cloud.syncSnapshot().cacheFailed,false);
assert.equal(cloud.syncSnapshot().state,'saved');
assert.equal(alert,null);
assert.equal(events.has('beforeunload'),false);
console.log('Quota, falha de rede e recuperação da sessão verificadas.');
