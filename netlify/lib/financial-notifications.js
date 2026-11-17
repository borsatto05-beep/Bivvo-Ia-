const crypto = require('node:crypto');
const { addDays } = require('./messages.js');
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const money = value => Number(value).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
// Usa IANA quando disponível e preserva também o offset 0 (UTC).
function localClock(now,pref,timeZone) {
  if(timeZone) try {
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date(now));
    const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));
    return {date:`${p.year}-${p.month}-${p.day}`,hour:Number(p.hour)};
  } catch { /* offset salvo por versões antigas */ }
  const offset=Number.isFinite(Number(pref.tz_offset_min))?Number(pref.tz_offset_min):-180;
  const date=new Date(now+offset*60000);
  return {date:date.toISOString().slice(0,10),hour:date.getUTCHours()};
}
async function financialMessages(payload,pref,date,hour) {
  const {financialEvents,weeklyAgenda,notificationSchedule}=await import('./notification-engine/notification-events.js');
  const options=notificationSchedule(payload), messages=[];
  // finance_data guarda Pessoal na raiz e Empresa separadamente, como o store do app.
  const agendaPayload=payload?.profile?.activeFinanceProfile==='company'
    ? {...payload.financialProfiles?.company,profile:payload.profile} : payload;
  if(hour<options.hour)return messages;
  const show=!!pref.show_values;
  if(options.due) for(const e of financialEvents(agendaPayload,date,addDays(date,1))) {
    if(e.loan&&!options.loans)continue;
    const when=e.date===date?'Hoje':'Amanhã', income=e.direction==='income';
    messages.push({key:`due:${date}:${e.date}:${e.id}`,title:`${income?'💰':'🧾'} ${when}: ${income?'a receber':'a pagar'}`,
      body:show?`${e.text} · ${money(e.value)} · ${e.date.split('-').reverse().join('/')}. Toque para conferir.`:
        `${income?'Há uma entrada prevista':'Há uma despesa a vencer'} ${when.toLowerCase()}. Abra o Bivvo para ver os detalhes.`,
      url:e.url,tag:`bivvo-${hash(`${e.id}:${date}`).slice(0,24)}`,urgency:e.date===date?'high':'normal',badge:1});
  }
  if(options.weekly && new Date(date+'T12:00:00Z').getUTCDay()===1) {
    const agenda=weeklyAgenda(agendaPayload,date),events=agenda.events.filter(e=>options.loans||!e.loan);
    const sum=dir=>events.filter(e=>e.direction===dir).reduce((n,e)=>n+e.value,0);
    messages.unshift({key:`weekly:${agenda.start}`,deliveryKey:`daily:${date}`,title:'📅 Sua semana no Bivvo',
      body:show?`${agenda.start.slice(8)}/${agenda.start.slice(5,7)} a ${agenda.end.slice(8)}/${agenda.end.slice(5,7)}: ${money(sum('income'))} a receber e ${money(sum('expense'))} a pagar. ${events.length} compromisso(s). Toque para ver a lista completa.`:
        `${events.length} compromisso(s) nesta semana. Veja entradas, despesas, faturas e empréstimos pendentes no Bivvo.`,
      url:`./#/calendario?week=${agenda.start}`,tag:`bivvo-week-${agenda.start}`,urgency:'normal',badge:1});
  }
  return messages;
}
// Reserva por aparelho e evento: execuções simultâneas não enviam o mesmo lembrete.
async function deliverOnce({rest,sendPush,vapid,userId,sub,message,now=Date.now()}) {
  const id=hash(JSON.stringify([userId,sub.endpoint,message.deliveryKey||message.key])),stamp=new Date(now).toISOString();
  const row={id,user_id:userId,state:'pending',claimed_at:stamp};
  let claim=await rest('push_deliveries?on_conflict=id',{method:'POST',body:row,prefer:'resolution=ignore-duplicates,return=representation'});
  if(!claim?.length) claim=await rest(`push_deliveries?id=eq.${id}&state=eq.pending&claimed_at=lt.${encodeURIComponent(new Date(now-15*60000).toISOString())}`,{method:'PATCH',body:{claimed_at:stamp},prefer:'return=representation'});
  if(!claim?.length)return false;
  const own=`push_deliveries?id=eq.${id}&state=eq.pending&claimed_at=eq.${encodeURIComponent(stamp)}`;
  let result;
  try { result=await sendPush(sub,message,vapid,{urgency:message.urgency||'normal',ttl:Math.max(60,Math.floor((Date.parse(message.expiresAt||new Date(now+3600000).toISOString())-now)/1000))}); }
  catch { await rest(own,{method:'DELETE'});return false; }
  if(result.ok) { await rest(own,{method:'PATCH',body:{state:'sent'},prefer:'return=minimal'});return true; }
  if(result.gone)await rest(`push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`,{method:'DELETE'});
  await rest(own,{method:'DELETE'});
  return false;
}
async function dailyMissionMessage(payload,pref,date,hour) {
  const targetHour=Number.isInteger(pref.hour)&&pref.hour>=0&&pref.hour<=23?pref.hour:20;
  if(hour<targetHour||pref.last_sent_on===date)return null;
  const {dailyMission}=await import('./notification-engine/daily-mission.js');
  const agendaPayload=payload?.profile?.activeFinanceProfile==='company'
    ? {...payload.financialProfiles?.company,profile:payload.profile} : payload;
  return dailyMission(agendaPayload,date,{showValues:!!pref.show_values});
}
module.exports={localClock,financialMessages,dailyMissionMessage,deliverOnce};
