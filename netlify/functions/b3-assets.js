const {rateLimit,adminKey}=require('../lib/supabase-admin.js');
const cleanSearch=value=>String(value||'').trim().replace(/\s+/g,' ').slice(0,40);
const clientIp=(headers={})=>String(headers['x-nf-client-connection-ip']||headers['client-ip']||headers['x-forwarded-for']||'').split(',')[0].trim();
const validList=list=>Array.isArray(list)&&list.every(item=>typeof item==='string'&&item.trim().length>0);
exports.handler=async function(event){
  const headers={
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff'
  };
  if(event.httpMethod!=='GET')return {statusCode:405,headers,body:JSON.stringify({error:'Método não permitido.'})};
  const q=cleanSearch(event.queryStringParameters?.search);
  if(q&&!/^[A-Za-z0-9À-ÿ.\- ]+$/.test(q))return {statusCode:400,headers,body:JSON.stringify({error:'Busca inválida.'})};
  if(!adminKey())return {statusCode:503,headers,body:JSON.stringify({error:'Serviço de ativos B3 indisponível.'})};
  let allowed=false;
  try{allowed=await rateLimit('b3-assets:'+(clientIp(event.headers)||'anon'),60,60);}catch{allowed=false;}
  if(!allowed)return {statusCode:429,headers,body:JSON.stringify({error:'Muitas buscas. Aguarde um minuto.'})};
  try{
    const url='https://brapi.dev/api/available'+(q?'?search='+encodeURIComponent(q):'');
    const r=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
    const j=await r.json().catch(()=>null);
    if(r.status!==200||!r.ok||!validList(j?.stocks)||(j.indexes!==undefined&&!validList(j.indexes)))
      return {statusCode:r.status>=400&&r.status<=599?r.status:502,headers,body:JSON.stringify({error:'Não foi possível carregar os ativos da B3.'})};
    return {statusCode:200,headers:{...headers,'Cache-Control':'public, max-age=900, s-maxage=900'},body:JSON.stringify({stocks:j.stocks,indexes:j.indexes??[]})};
  }catch(_){
    return {statusCode:502,headers,body:JSON.stringify({error:'Serviço de ativos B3 indisponível.'})};
  }
};
exports._test={cleanSearch,clientIp};
