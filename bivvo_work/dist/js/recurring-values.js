/* Exceções de valor por competência. O valor padrão da recorrência não muda. */
import {uid,round2,dateInYM} from './util.js';
export const validRecurringMonth=ym=>typeof ym==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(ym);
export function cleanMonthValues(values){
 return Object.fromEntries(Object.entries(values&&typeof values==='object'?values:{}).filter(([ym,value])=>validRecurringMonth(ym)&&typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<1e9).map(([ym,value])=>[ym,round2(value)]));
}
export function recurringMonthValue(f,ym){const values=cleanMonthValues(f.monthValues);return Object.hasOwn(values,ym)?values[ym]:Number(f.value)||0;}
export function setRecurringMonthValue(state,id,ym,value,{restoreDefault=false}={}){
 if(!validRecurringMonth(ym))throw Error('Escolha o mês e o ano.');
 const fixed=state.fixed.find(f=>f.id===id);if(!fixed)throw Error('Esta conta fixa não está mais disponível.');
 if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>=1e9)throw Error('Informe um valor válido.');
 const rows=state.transactions.filter(t=>t.fixedId===id&&t.date?.slice(0,7)===ym);
 if(rows.length>1)throw Error('Há mais de uma ocorrência desta conta no mês. Confira os lançamentos antes de alterar.');
 const key=`fixed|${id}|${ym}`;
 if(!rows.length){
  if(fixed.paused)throw Error('Esta conta está pausada. Reative antes de criar uma ocorrência.');
  if(fixed.startYM&&ym<fixed.startYM)throw Error('O mês escolhido é anterior ao início desta conta.');
  if(fixed.rec==='Anual'&&Number(ym.slice(5))!==Number(fixed.month||fixed.startMonth||fixed.startYM?.slice(5)))throw Error('Escolha o mês de cobrança desta conta anual.');
  if((state.generatedRecurring||[]).includes(key))throw Error('A ocorrência deste mês foi excluída. Cadastre ou restaure o lançamento antes de alterar seu valor.');
 }
 fixed.monthValues=cleanMonthValues(fixed.monthValues);
 if(restoreDefault)delete fixed.monthValues[ym];else fixed.monthValues[ym]=round2(value);
 const amount=recurringMonthValue(fixed,ym);
 if(rows.length){rows[0].value=amount;rows[0].fixedMonthOverride=!restoreDefault;}
 else{
  state.transactions.push({id:uid(),date:dateInYM(ym,fixed.due),desc:fixed.name,cat:fixed.cat,type:fixed.type,value:amount,status:fixed.paidThroughYM&&ym<=fixed.paidThroughYM?'Pago':'Pendente',method:fixed.method||(fixed.type==='income'?'Transferência':'Boleto'),recurringKey:key,fixedId:id,fixedMonthOverride:!restoreDefault,note:fixed.type==='income'?'Receita recorrente':'Conta recorrente automática'});
  state.generatedRecurring=[...new Set([...(state.generatedRecurring||[]),key])];
 }
 return amount;
}
