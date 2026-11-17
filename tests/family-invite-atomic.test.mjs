import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
let accepted=false,fail=false,count=1;
const writes=[];
const rest=async(path,options={})=>{
 if(path.startsWith('family_members?user_id'))return accepted?[{family_id:'f',role:'viewer'}]:[];
 if(path.startsWith('family_invites?'))return [{id:'invite',family_id:'f',role:'editor'}];
 if(path.startsWith('families?id'))return [{id:'f',owner_id:'owner',name:'Família'}];
 if(path.startsWith('family_members?family_id'))return Array.from({length:count},(_,i)=>({id:'m'+i}));
 if(path.startsWith('family_transactions?')||path.startsWith('family_shopping_items?'))return [];
 if(path==='rpc/bivvo_accept_family_invite'){
  writes.push(path);assert.equal(options.body.p_user,'user');assert.equal(options.body.p_code,'invite-code');
  if(fail)throw Error('Convite já utilizado / migração indisponível');
  accepted=true;return null;
 }
 throw Error('Gravação não atômica: '+path);
};
const sandbox={exports:{},console:{error(){}},require:n=>n==='crypto'?{}:n.includes('supabase-admin')?{rest,adminKey:()=>true,userFromJwt:async()=>({id:'user',email:'user@example.com'}),rateLimit:async()=>true}:{hasFeature:async()=>true}};
vm.runInNewContext(fs.readFileSync('netlify/functions/family.js','utf8'),sandbox);
const call=()=>sandbox.exports.handler({httpMethod:'POST',headers:{authorization:'Bearer token'},body:JSON.stringify({action:'accept',code:'invite-code'})});
assert.equal((await call()).statusCode,200);assert.equal(writes.length,1);
accepted=false;fail=true;assert.equal((await call()).statusCode,502);assert(!accepted);
fail=false;count=4;const prior=writes.length;assert.equal((await call()).statusCode,409);assert.equal(writes.length,prior);
console.log('Família: aceite por RPC, falha sem gravação parcial e bloqueio quando cheio.');
