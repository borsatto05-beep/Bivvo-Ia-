/* Agenda e vencimentos em segundo plano, lidos da conta atual; não dependem de reabrir o app. */
const { sendPush, vapidFromEnv } = require('../lib/webpush.js');
const { rest, adminKey } = require('../lib/supabase-admin.js');
const {localClock,financialMessages,dailyMissionMessage,deliverOnce}=require('../lib/financial-notifications.js');
exports.handler = async () => {
  const vapid=vapidFromEnv();
  if(!vapid||!adminKey())return {statusCode:200,body:'not configured'};
  const now=Date.now();let sent=0,errors=0,offset=0;
  // O histórico é técnico: não guarda nomes, valores ou conteúdo financeiro.
  await rest(`push_deliveries?claimed_at=lt.${encodeURIComponent(new Date(now-35*86400000).toISOString())}`,{method:'DELETE'});
  while(true) {
    const prefs=await rest(`push_prefs?enabled=eq.true&select=user_id,hour,tz_offset_min,show_values,digest,last_capture_date,last_sent_on&order=user_id&limit=100&offset=${offset}`);
    if(!prefs?.length)break;
    for(let i=0;i<prefs.length;i+=4)await Promise.all(prefs.slice(i,i+4).map(async p=>{
      try {
        const rows=await rest(`finance_data?user_id=eq.${encodeURIComponent(p.user_id)}&select=payload&limit=1`);
        const payload=rows?.[0]?.payload;
        const zone=payload?.profile?.notificationSchedule?.timeZone;
        const clock=localClock(now,p,zone);
        const messages=payload?await financialMessages(payload,p,clock.date,clock.hour):[];
        // Substitui o antigo lembrete genérico por uma única Missão do dia.
        // Na segunda-feira o resumo semanal ocupa esse lugar, independentemente do horário.
        if(payload) {
          const mission=await dailyMissionMessage(payload,p,clock.date,clock.hour);
          if(mission)messages.push(mission);
        }
        if(!messages.length)return;
        const subs=await rest(`push_subscriptions?user_id=eq.${encodeURIComponent(p.user_id)}&select=endpoint,p256dh,auth`);
        for(const sub of subs||[])for(const message of messages) {
          // Expira até o fim do dia local; um telefone offline não recebe aviso vencido.
          const hoursLeft=24-clock.hour;
          message.expiresAt=new Date(now+hoursLeft*3600000).toISOString();
          if(await deliverOnce({rest,sendPush,vapid,userId:p.user_id,sub,message,now}))sent++;
        }
      } catch { errors++;console.error('push-cron: falha de processamento; confira configuração e serviços de push.'); }
    }));
    if(prefs.length<100)break;offset+=prefs.length;
  }
  console.log(`push-cron: ${sent} envios; ${errors} falhas`);
  return {statusCode:errors?500:200,body:errors?'partial failure':'ok'};
};
