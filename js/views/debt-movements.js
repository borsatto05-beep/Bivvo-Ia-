import {h,money,parseMoney,today,dayLabel} from '../util.js';
import * as store from '../store.js';
import {debtSummary,addDebtMovement,voidDebtMovement} from '../debt-ledger.js';
import {openSheet,field,toast,confirmSheet} from '../ui.js';

export function openDebtMovement(id,kind,onDone,{settle=false}={}) {
  const tx=store.getState().transactions.find(t=>t.id===id);
  if(!tx)return;
  const current=debtSummary(tx),payment=kind==='payment';
  const amount=h('input.input.amount-input',{type:'text',inputmode:'decimal','aria-label':'Valor da movimentação',placeholder:'0,00',value:settle?current.remaining.toFixed(2).replace('.',','):''});
  const date=h('input.input',{type:'date',value:today(),max:today(),'aria-label':'Data da movimentação'});
  const method=h('select.input',{'aria-label':'Forma de pagamento'},store.METHODS.filter(m=>m!=='Crédito').map(m=>h('option',{value:m},m)));
  method.value=tx.method==='Crédito'?'PIX':tx.method;
  const cash=h('select.input',{'aria-label':'Adicionar o valor ao saldo?'},h('option',{value:''},'Selecione uma opção'),h('option',{value:'yes'},'Sim, adicionar ao saldo'),h('option',{value:'no'},'Não, só aumentar a dívida'));
  const note=h('textarea.input',{rows:2,maxLength:300,'aria-label':'Observação',placeholder:'Ex.: pagamento via Pix ou novo valor emprestado'});
  const preview=h('p.calc',{role:'status'}),error=h('p.form-msg',{role:'alert'});
  const refresh=()=>{
    const n=parseMoney(amount.value),remaining=Math.max(0,current.remaining+(payment?-n:n)-(!payment?current.credit:0));
    preview.textContent=n>0?`Saldo após ${payment?'abatimento':'acréscimo'}: ${money(remaining)} · ${remaining>0?'continua pendente':'quitada'}`:`Saldo atual: ${money(current.remaining)}`;
  };
  amount.addEventListener('input',refresh);refresh();
  let saved=false;
  const form=h('form.form',{onsubmit:e=>{
    e.preventDefault();if(saved)return;error.textContent='';
    if(!payment&&!cash.value){error.textContent='Informe se o valor deve ser adicionado ao saldo.';return;}
    try{
      store.commit(s=>addDebtMovement(s,id,{kind,amount:parseMoney(amount.value),date:date.value,method:method.value,note:note.value,cashReceived:cash.value==='yes'}),{reason:'debt-movement'});
      saved=true;sheet.close();toast(payment?'Abatimento registrado':'Acréscimo registrado');
      setTimeout(()=>onDone?.(),150);
    }catch(e){error.textContent=e.message;}
  }},h('p.notice',tx.desc),field(payment?'Quanto você pagou?':'Quanto aumentou a dívida?',amount),
  field('Data da movimentação',date),field('Forma de pagamento',method),
  !payment?field('Adicionar o valor ao saldo?',cash):null,
  field('Observação (opcional)',note),preview,
  h('p.muted.sm',payment?'O valor pago sai do saldo na data informada. O histórico fica nesta transação, sem criar outra linha no extrato. A dívida só fica paga quando não restar saldo devedor.':'O acréscimo fica no histórico desta transação. Se você recebeu dinheiro emprestado, escolha adicionar ao saldo; para juros ou cobranças adicionais, escolha só aumentar a dívida.'),error);
  const sheet=openSheet({title:payment?'Abater pagamento':'Acrescentar à dívida',content:form,footer:[h('button.btn.primary',{type:'button',onclick:()=>form.requestSubmit()},'Registrar movimentação')]});
}

export function debtHistory(tx,onRefresh) {
  const d=debtSummary(tx);
  return h('details.card',{open:false},h('summary',h('b','Histórico da dívida')),
    h('div.kv',h('span','Valor inicial'),h('b',money(d.opening))),
    d.history.map(m=>h('div.card',
      h('b',`${m.kind==='payment'?'Abatimento':'Acréscimo'} ${money(m.amount)}${m.voided?' · estornado':''}`),
      h('p.muted.sm',`${dayLabel(m.date)} · ${m.date} · ${m.method}${m.cashReceived?' · entrou no saldo':''}`),
      m.note?h('p',m.note):null,
      m.voided?h('small.muted',`Estornado em ${new Date(m.voidedAt).toLocaleString('pt-BR')}`):h('button.btn.ghost',{type:'button',onclick:async()=>{
        const ok=await confirmSheet({title:'Estornar movimentação?',message:'O saldo da dívida e o saldo financeiro serão recalculados. A movimentação continuará no histórico como estornada.',confirmLabel:'Estornar'});
        if(!ok)return;
        try{store.commit(s=>voidDebtMovement(s,tx.id,m.id),{reason:'debt-void'});onRefresh?.();toast('Movimentação estornada');}catch(e){toast(e.message);}
      }},'Estornar movimentação'))));
}

export function openDebtMetadata(id,onDone) {
  const tx=store.getState().transactions.find(t=>t.id===id);if(!tx)return;
  const desc=h('input.input',{value:tx.desc,maxLength:120,'aria-label':'Descrição'});
  const date=h('input.input',{type:'date',value:tx.date,'aria-label':'Vencimento'});
  const note=h('textarea.input',{rows:2,maxLength:300,'aria-label':'Observação'},tx.note||'');
  const cat=h('select.input',{'aria-label':'Categoria'},[...new Set([tx.cat,...store.categories('expense')])].map(c=>h('option',{value:c},c)));cat.value=tx.cat;
  const error=h('p.form-msg',{role:'alert'});
  const form=h('form.form',{onsubmit:e=>{
    e.preventDefault();
    if(!desc.value.trim()||!date.value){error.textContent='Informe a descrição e o vencimento.';return;}
    store.commit(s=>{const row=s.transactions.find(t=>t.id===id);if(row)Object.assign(row,{desc:desc.value.trim(),date:date.value,cat:cat.value,note:note.value.trim()});});
    sheet.close();setTimeout(()=>onDone?.(),150);
  }},field('Descrição',desc),field('Vencimento',date),field('Categoria',cat),field('Observação',note),h('p.notice','Para alterar o saldo devedor, registre um abatimento ou acréscimo. O histórico é preservado.'),error);
  const sheet=openSheet({title:'Editar dados da dívida',content:form,footer:[h('button.btn.primary',{type:'button',onclick:()=>form.requestSubmit()},'Salvar dados')]});
}
