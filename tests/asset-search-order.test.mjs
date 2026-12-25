import assert from 'node:assert/strict';
globalThis.location={search:''};
globalThis.window=globalThis.document={addEventListener(){}};
globalThis.localStorage=globalThis.sessionStorage={getItem(){return null},setItem(){},removeItem(){}};
const {createAssetSearch}=await import('../js/views/forms.js');
const pending=new Map();
let shown,flush;
const input=createAssetSearch(
  list=>{shown=list;},
  term=>new Promise(resolve=>pending.set(term,resolve)),
  fn=>(...args)=>{flush=()=>fn(...args);}
);
input('PE');const first=flush();
input('VA');const second=flush();
pending.get('VA')(['VALE3']);await second;
pending.get('PE')(['PETR4']);await first;
assert.deepEqual(shown,['VALE3']);
input('AB');assert.deepEqual(shown,[]);
const late=flush();
input('BB');
pending.get('AB')(['ABEV3']);await late;
assert.deepEqual(shown,[]);
input('');await flush();
assert.ok(!pending.has('BB'));
input('IT');const erased=flush();
input('I');pending.get('IT')(['ITUB4']);await erased;
assert.deepEqual(shown,[]);
input('WE');const selected=flush();
input('');pending.get('WE')(['WEGE3']);await selected;
assert.deepEqual(shown,[]);
console.log('Busca B3: ordem inversa, espera, termo curto e seleção OK.');
