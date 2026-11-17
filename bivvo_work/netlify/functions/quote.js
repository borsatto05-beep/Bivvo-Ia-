const {rest,userFromJwt,adminKey}=require('../lib/supabase-admin.js');
const cleanTicker=value=>String(value||'').trim().toUpperCase().replace(/\.SA$/,'');
const iso=value=>{
 if(value===null||value===undefined||value==='')return null;
 const d=new Date(typeof value==='number'?(value<1e12?value*1000:value):value);
 return Number.isFinite(d.getTime())?d.toISOString():null;
};
exports.handler=async event=>{
 const headers={'Content-Type':'application/json','Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff'};
 const out=(statusCode,data)=>({statusCode,headers,body:JSON.stringify(data)});
 if(event.httpMethod!=='GET')return out(405,{error:'Método não permitido.'});
 const ticker=cleanTicker(event.queryStringParameters?.ticker);
 if(!/^[A-Z0-9.\-]{1,15}$/.test(ticker))return out(400,{error:'Código do ativo inválido.'});
 let user;
 try{user=await userFromJwt(String(event.headers?.authorization||event.headers?.Authorization||'').replace(/^Bearer\s+/i,'').trim());}
 catch{return out(503,{error:'Não foi possível verificar sua sessão. Tente novamente.'});}
 if(!user)return out(401,{error:'Entre na sua conta para atualizar as cotações.'});
 if(!adminKey())return out(503,{error:'O serviço de cotações ainda precisa ser configurado no servidor.'});
 try{
  const allowed=await rest('rpc/bivvo_rate_limit',{method:'POST',body:{p_key:'quote:'+user.id,p_limit:30,p_window_seconds:60}});
  if(allowed!==true)return out(429,{error:'Muitas consultas. Aguarde um minuto.'});
 }catch{return out(503,{error:'Não foi possível verificar o limite de consultas. Tente novamente.'});}
 const token=String(process.env.BRAPI_API_KEY||process.env.BRAPI_TOKEN||'').trim();
 if(!token)return out(503,{error:'Atualização automática indisponível. Você pode informar a cotação manualmente.'});
 try{
  const r=await fetch(`https://brapi.dev/api/v2/stocks/quote?symbols=${encodeURIComponent(ticker)}`,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(12000)});
  const data=await r.json().catch(()=>null);
  if(!r.ok)return out(r.status===429?429:502,{error:r.status===429?'Limite do provedor atingido. Tente mais tarde.':r.status===401||r.status===403?'O provedor não liberou a consulta deste ativo. Tente novamente mais tarde ou informe a cotação manualmente.':'O provedor não conseguiu consultar este ativo. O preço salvo foi mantido.'});
  const item=(data?.results||[]).find(x=>cleanTicker(x.requestedSymbol||x.symbol)===ticker);
  const row=item?.data||item||{},symbol=cleanTicker(item?.symbol);
  if(!item||symbol!==ticker)return out(422,{error:'O provedor não retornou o mesmo código do ativo. Revise seu cadastro.'});
  const price=Number(row.regularMarketPrice);
  if(!Number.isFinite(price)||price<=0||row.currency!=='BRL')return out(422,{error:'Cotação ou moeda inválida. O preço salvo foi mantido.'});
  const quotedAt=iso(row.regularMarketTime);
  return out(200,{symbol,price,currency:'BRL',source:'brapi',quotedAt,updatedAt:quotedAt,fetchedAt:new Date().toISOString(),change:Number(row.regularMarketChangePercent)||0,sector:String(row.sector||row.summaryProfile?.sector||'').slice(0,80)});
 }catch{return out(502,{error:'O serviço de cotações não respondeu. O preço salvo foi mantido.'});}
};
exports._test={iso,cleanTicker};
