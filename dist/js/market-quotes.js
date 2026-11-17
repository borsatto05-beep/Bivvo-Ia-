/* Metadados de cotação: horário do provedor e horário da consulta são coisas distintas. */
export const normalizeTicker=value=>String(value||'').trim().toUpperCase().replace(/\.SA$/,'');
export function quoteTime(value) {
  if(value===null||value===undefined||value==='')return null;
  const d=new Date(typeof value==='number'?(value<1e12?value*1000:value):value);
  return Number.isFinite(d.getTime())?d.toISOString():null;
}
export function quoteFromResponse(data,ticker) {
  const requested=normalizeTicker(ticker),symbol=normalizeTicker(data?.symbol),price=Number(data?.price);
  if(symbol!==requested)throw Error('A cotação retornou outro ativo. Confira o código antes de atualizar.');
  if(!Number.isFinite(price)||price<=0)throw Error('O serviço retornou uma cotação inválida.');
  if(data.currency!=='BRL')throw Error('A moeda da cotação é diferente de reais. Revise o ativo.');
  return {symbol,price,currency:'BRL',source:data.source==='brapi'?'brapi':'provedor',quotedAt:quoteTime(data.quotedAt??data.updatedAt),fetchedAt:quoteTime(data.fetchedAt)||new Date().toISOString()};
}
export function applyQuote(investment,quote) {
  if(normalizeTicker(investment.name)!==quote.symbol)return false;
  Object.assign(investment,{marketPrice:quote.price,quoteAt:quote.quotedAt,quoteFetchedAt:quote.fetchedAt,quoteSource:quote.source,quoteCurrency:quote.currency,quoteError:null});return true;
}
const dateLabel=(v,withTime=true)=>new Intl.DateTimeFormat('pt-BR',withTime?{dateStyle:'short',timeStyle:'short'}:{dateStyle:'short'}).format(new Date(v));
export function quoteLabel(inv) {
  if(['CDB','Renda fixa'].includes(inv.type))return 'Renda fixa · estimativa antes de impostos';
  if(inv.type&&!['Ações','Fundos'].includes(inv.type))return 'Valor informado no cadastro';
  if(!(Number(inv.marketPrice)>0))return 'Sem cotação · valor aplicado como referência';
  let label;
  if(inv.quoteSource==='manual')label='Cotação manual'+(quoteTime(inv.quoteFetchedAt)?' · informada em '+dateLabel(inv.quoteFetchedAt):'');
  else if(quoteTime(inv.quoteAt)&&!/^(\d{4}-\d{2}-\d{2})$/.test(String(inv.quoteAt)))label=`Cotação de ${dateLabel(inv.quoteAt)} · ${inv.quoteSource==='brapi'?'brapi':'provedor'}`;
  else label='Cotação salva · horário do preço desconhecido';
  if(inv.quoteError)label+=' · atualização falhou';
  return label;
}
export async function requestQuote(ticker,{token,fetcher=fetch}={}) {
  const symbol=normalizeTicker(ticker);
  if(!/^[A-Z0-9.\-]{1,15}$/.test(symbol))throw Error('Código do ativo inválido.');
  const r=await fetcher('/api/quote?ticker='+encodeURIComponent(symbol),{cache:'no-store',headers:token?{Authorization:'Bearer '+token}:{},signal:AbortSignal.timeout(15000)});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(String(data.error||'Cotação indisponível. O preço anterior foi mantido.').slice(0,180));
  return quoteFromResponse(data,symbol);
}
