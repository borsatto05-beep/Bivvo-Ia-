import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mock} from 'node:test';

const require=createRequire(import.meta.url);
const admin=require('../netlify/lib/supabase-admin.js');
let configured=false,allowed=false;
mock.method(admin,'adminKey',()=>configured?'test':'');
mock.method(admin,'rateLimit',async()=>allowed);
const {handler,_test}=require('../netlify/functions/b3-assets.js');
const event={httpMethod:'GET',headers:{},queryStringParameters:{search:' petr4 '}};
const request=mock.method(globalThis,'fetch',async()=>{throw Error('unexpected fetch');});
async function error(status,params={}) {
  const result=await handler({...event,...params});
  assert.equal(result.statusCode,status);
  assert.equal(result.headers['Cache-Control'],'no-store');
  assert.equal(result.headers['X-Content-Type-Options'],'nosniff');
  assert.ok(JSON.parse(result.body).error);
}

try {
  assert.equal(_test.cleanSearch('  petr4  '),'petr4');
  await error(405,{httpMethod:'POST'});
  await error(400,{queryStringParameters:{search:'<script>'}});
  await error(503);
  configured=true;
  await error(429);
  assert.equal(request.mock.callCount(),0);
  allowed=true;
  await error(502);
  const deadline=mock.method(AbortSignal,'timeout',()=>AbortSignal.abort(new DOMException('timeout','TimeoutError')));
  request.mock.mockImplementation(async(url,{signal})=>{signal.throwIfAborted();});
  await error(502);
  assert.equal(deadline.mock.calls[0].arguments[0],12000);
  assert.equal(request.mock.calls.at(-1).arguments[1].signal.reason.name,'TimeoutError');
  deadline.mock.restore();

  request.mock.mockImplementation(async()=>new Response('invalid JSON'));
  await error(502);
  request.mock.mockImplementation(async()=>Response.json({stocks:[]},{status:503}));
  await error(503);
  for(const payload of [null,{}, {stocks:'PETR4'}, {stocks:[null]}, {stocks:[' ']}, {stocks:[],indexes:{}}]){
    request.mock.mockImplementation(async()=>Response.json(payload));
    await error(502);
  }
  for(const payload of [{stocks:[]},{stocks:['PETR4'],indexes:['IBOV']}]){
    request.mock.mockImplementation(async()=>Response.json(payload));
    const result=await handler(event);
    assert.equal(result.statusCode,200);
    assert.equal(result.headers['Cache-Control'],'public, max-age=900, s-maxage=900');
    assert.deepEqual(JSON.parse(result.body),{indexes:[],...payload});
  }
  console.log('B3: validação, limite, falhas de rede, timeout e cache verificados sem rede.');
} finally {
  mock.restoreAll();
  delete require.cache[require.resolve('../netlify/functions/b3-assets.js')];
}
