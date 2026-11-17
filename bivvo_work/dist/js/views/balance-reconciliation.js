import {h,money,today,shortDate,parseMoney} from '../util.js';
import * as store from '../store.js';
import {reconcileBalance} from '../balance-reconciliation.js';
import {openSheet,closeAllSheets} from '../ui.js';
import {openTxDetail,moneyInput} from './forms.js';
import {openOpeningBalance} from './onboarding.js';
import {go} from '../nav.js';
export function openBalanceReconciliation() {
  const result=reconcileBalance(store.getState()),company=store.activeFinanceProfile()==='company';
  const bank=moneyInput(null,{label:'Saldo real da conta e carteira'}),difference=h('p.form-msg',{'aria-live':'polite'});
  bank.addEventListener('input',()=>{if(!bank.value.trim()){difference.textContent='';return;}const value=parseMoney(bank.value),diff=value-result.balance;difference.textContent=Math.abs(diff)<.005?'O saldo informado confere com o Bivvo.':`Diferença a conferir: ${money(diff)}. Digitar aqui não altera nenhum lançamento.`;});
  const openTx=t=>{closeAllSheets();setTimeout(()=>openTxDetail(t.id),120);};
  const row=x=>h('button.tx',{type:'button',onclick:()=>openTx(x.transaction)},h('span.tx-main',h('b',x.transaction.desc||'Movimentação'),h('small',shortDate(x.transaction.paidAt||x.transaction.date))),h('span.tx-side',h('b',(x.impact>0?'+ ':'')+money(x.impact))));
  const paginated=(items,label,render)=>{
    let offset=0;const list=h('div.list'),more=h('button.btn',{type:'button'},'Carregar mais 50');
    const details=h('details',h('summary',label),list,more);
    const load=()=>{list.append(...items.slice(offset,offset+50).map(render));offset+=50;more.hidden=offset>=items.length;};
    details.addEventListener('toggle',()=>{if(details.open&&offset===0)load();});more.addEventListener('click',load);return details;
  };
  const allRows=(rows,note)=>paginated(rows,note,row);
  openSheet({title:'Meu saldo não bate',subtitle:company?'Confira o caixa da empresa sem misturar o financeiro pessoal.':'Confira os lançamentos antes de fazer qualquer ajuste.',wide:true,
    content:h('div.form',
      h('div.stats',h('div.stat',h('span','Entradas e ajustes positivos'),h('b',money(result.positive))),h('div.stat',h('span','Saídas e ajustes negativos'),h('b',money(result.negative))),h('div.stat',h('span','Saldo calculado'),h('b',money(result.balance)))),
      h('p.hint',`A composição considera todos os lançamentos pagos até ${shortDate(today())}, desde o início do cadastro. Inclui ajustes de saldo. Compras de cartão administradas por fatura saem somente no pagamento.`),
      result.capital?h('p.notice',`Capital separado: ${money(result.capital)}. Ele não está somado ao saldo geral.`):null,
      h('label.field',h('span','Quanto aparece na sua conta e carteira?'),bank),difference,
      h('p.hint','Some apenas as contas e a carteira que você controla aqui. Não inclua limite de cartão, investimentos ou dinheiro de outros espaços.'),
      result.duplicateGroups.length?h('section.notice.warn',h('b','Possíveis lançamentos repetidos'),h('p','São apenas indícios: confira antes de editar ou excluir.'),paginated(result.duplicateGroups.flat(),'Conferir possíveis repetições',t=>h('button.btn',{type:'button',onclick:()=>openTx(t)},`${t.desc} · ${money(t.value)} · ${shortDate(t.date)}`))):null,
      allRows(result.included,`Ver a composição completa (${result.included.length} lançamentos)`),
      paginated(result.excluded,`Ver o que ficou fora (${result.excluded.length} lançamentos)`,x=>h('button.tx',{type:'button',onclick:()=>openTx(x.transaction)},h('span.tx-main',h('b',x.transaction.desc||'Movimentação'),h('small',x.reason)),h('b',money(x.transaction.value)))),
      h('button.btn',{type:'button',onclick:()=>{closeAllSheets();go('extrato');}},'Conferir movimentações'),
      h('button.btn.ghost',{type:'button',onclick:()=>{closeAllSheets();setTimeout(()=>openOpeningBalance(),120);}},'Já conferi: ajustar meu saldo')
    )});
}
