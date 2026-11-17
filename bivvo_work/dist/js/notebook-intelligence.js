/* Importações em lote: sugestões locais, efeitos financeiros explícitos e reversão verificada. */
import {today,uid,round2,addMonthsDate} from './util.js';
import {normalizeLight,invoiceKeyFor} from './store.js';
import {notebookIssues,validNotebookDate,duplicateNotebookRow} from './notebook-core.js';
import {ensureLoanLedger,loanCapacity,recalculateLoan} from './loan-ledger.js';
import {installmentSchedule,payInstallment} from './loan-installments.js';
import {cardPurchasePaidAmount,txInvoice} from './finance.js';
export const NATURES={income:'Receita normal',expense:'Despesa normal',payable:'Conta / dívida a pagar',receivable:'Valor a receber',loan_payment:'Capital: principal + juros',loan_principal:'Capital: somente principal',loan_interest:'Capital: somente juros',card_purchase:'Compra / parcela no cartão',card_invoice:'Pagamento de fatura',unknown:'Confirmar natureza…'};
export const isLoanNature=n=>['loan_payment','loan_principal','loan_interest'].includes(n);
export const natureType=n=>['income','receivable','loan_payment','loan_principal','loan_interest'].includes(n)?'income':'expense';
const clone=x=>JSON.parse(JSON.stringify(x));
const fold=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const stable=x=>JSON.stringify(x===undefined?null:x,(_key,value)=>value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b))):value);
const keys=['transactions','fixed','cards','installments','investments','goals','subscriptions','challenges','loans','loanPayments','loanCycles','companyProducts'];
const memoryKey=(description,environment)=>environment+'|'+fold(description);
export function suggestNotebookRows(rows,state,environment='personal'){
 return rows.map(row=>{
  const next={...row,nature:Object.hasOwn(NATURES,row.nature)?row.nature:'unknown',bindingConfirmed:false};
  const key=memoryKey(row.description,environment),rule=state.profile?.notebookRules?.[key];
  if(rule){
   for(const k of ['nature','category','method','loanId','cardName','fixedId'])if(rule[k])next[k]=rule[k];
   next.type=natureType(next.nature);next.learnedSuggestion=true;
  } else if(next.nature==='unknown'&&!row.capitalRelated){
   const section=fold(row.section);
   if(/divida|devo|emprestimo|a pagar/.test(section))next.nature='unknown';
   else if(/a receber/.test(section))next.nature='receivable';
   else if(/receita|entrada|salario/.test(section))next.nature='income';
   else if(/despesa|gasto|conta/.test(section))next.nature='expense';
   else if(row.type==='income'||row.type==='expense')next.nature=row.type;
  }
  next.suggestions={
   loans:(state.loans||[]).filter(l=>l.status!=='paid'&&fold(l.person)&&fold(row.description).includes(fold(l.person))).map(l=>l.id),
   cards:(state.cards||[]).filter(c=>fold(c.name)&&fold(row.cardHint||row.description).includes(fold(c.name))).map(c=>c.name),
   fixed:(state.fixed||[]).filter(f=>fold(f.name)===fold(row.description)).map(f=>f.id)
  };
  if(next.nature!=='unknown')next.type=natureType(next.nature);
  if(next.nature==='payable'||next.nature==='receivable')next.status='pending';
  return next;
 });
}
export function splitNotebookLoan(row,state){
 const loan=(state.loans||[]).find(x=>x.id===row.loanId);
 if(!loan)return {error:'Selecione um contrato existente.'};
 if(loan.status==='paid')return {error:'O contrato já está quitado.'};
 if(loan.installmentPlan){
  const installment=installmentSchedule(loan,state.loanPayments).find(x=>x.number===Number(row.installmentNumber));
  if(!installment||installment.paid)return {error:'Escolha uma parcela em aberto.'};
  if(installment.received>0)return {error:'Esta parcela tem recebimento parcial. Revise pelo histórico do Capital.'};
  if(Math.abs(installment.amount-Number(row.value))>.005)return {error:'O valor deve coincidir com a parcela escolhida.'};
  return {principal:installment.principal,interest:installment.interest,installment};
 }
 const copy=clone(state);const available=loanCapacity(copy,loan.id);
 let interest,principal;
 if(row.nature==='loan_principal'){principal=Number(row.value);interest=0;}
 else if(row.nature==='loan_interest'){interest=Number(row.value);principal=0;}
 else if(row.splitMode==='manual'){interest=Number(row.interest);principal=Number(row.principal);}
 else {interest=round2(Math.min(Number(row.value),available.interest));principal=round2(Number(row.value)-interest);}
 if(!Number.isFinite(interest)||!Number.isFinite(principal)||interest<0||principal<0||Math.abs(interest+principal-Number(row.value))>.005)return {error:'Principal + juros devem somar o valor recebido.'};
 if(interest>available.interest+.004||principal>available.principal+.004)return {error:'O recebimento excede o principal ou os juros disponíveis no contrato.'};
 return {interest:round2(interest),principal:round2(principal)};
}
export function notebookRowIssues(row,state,categoriesFor){
 const nature=row.nature||'unknown';
 const plain={...row,type:natureType(nature),category:row.category||'Outros',method:row.method==='Crédito'?'Outro':row.method};
 const categoryNeeded=!isLoanNature(nature)&&nature!=='card_invoice';
 const categories=categoryNeeded?categoriesFor(plain.type):[plain.category];
 const issues=notebookIssues(plain,{categories,transactions:[]}).filter(x=>!['context','duplicate'].includes(x.field)&&!(x.field==='category'&&!categoryNeeded)&&!(x.field==='type'&&row.natureConfirmed));
 if(categoryNeeded&&!row.category)issues.push({field:'category',message:'Escolha a categoria.',blocking:true});
 if(!Object.hasOwn(NATURES,nature)||nature==='unknown')issues.push({field:'nature',message:'Confirme se é receita, despesa, dívida ou recebimento de empréstimo.',blocking:true});
 else if(!row.natureConfirmed)issues.push({field:'nature',message:'Confirme a natureza sugerida para esta linha.',blocking:true});
 if((nature==='payable'||nature==='receivable')&&row.status!=='pending')issues.push({field:'status',message:'Contas a pagar e valores a receber são pendentes. Para baixa, escolha receita/despesa ou Capital.',blocking:true});
 if(row.status==='paid'&&row.date>today())issues.push({field:'date',message:'Um recebimento/pagamento realizado não pode ter data futura.',blocking:true});
 if(isLoanNature(nature)){
  if(!row.bindingConfirmed)issues.push({field:'binding',message:'Confirme o contrato e a divisão entre principal e juros.',blocking:true});
  if(row.status!=='paid')issues.push({field:'status',message:'Para dar baixa no Capital, confirme que o dinheiro foi recebido.',blocking:true});
  const split=splitNotebookLoan(row,state);if(split.error)issues.push({field:'binding',message:split.error,blocking:true});
 }
 if(nature==='card_purchase'||nature==='card_invoice'){
  if(!(state.cards||[]).some(c=>c.name===row.cardName))issues.push({field:'binding',message:'Selecione um cartão cadastrado.',blocking:true});
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(row.invoice||''))issues.push({field:'binding',message:'Escolha o mês da fatura.',blocking:true});
  if(!row.bindingConfirmed)issues.push({field:'binding',message:'Confirme o cartão e a fatura. Só a parcela anotada será importada.',blocking:true});
  if(nature==='card_purchase'&&row.status!=='pending')issues.push({field:'status',message:'A compra será lançada na fatura como pendente. Para uma fatura já paga, registre também seu pagamento.',blocking:true});
  if(nature==='card_invoice'&&row.status!=='paid')issues.push({field:'status',message:'Confirme que a fatura foi paga para dar baixa.',blocking:true});
 }
 if(row.fixedId&&!(state.fixed||[]).some(f=>f.id===row.fixedId&&f.type===natureType(nature)))issues.push({field:'binding',message:'A conta fixa vinculada não está mais disponível ou tem outro tipo.',blocking:true});
 if(row.fixedId&&!row.bindingConfirmed)issues.push({field:'binding',message:'Confirme o vínculo com a conta fixa.',blocking:true});
 if((row.installment||row.recurring||row.capitalRelated)&&!row.reviewed)issues.push({field:'context',message:'Confira parcelas, recorrência e natureza com a foto. Nenhuma parcela futura será criada por suposição.',blocking:false});
 if(duplicateNotebookCandidates(row,state).length&&!row.reviewed)issues.push({field:'duplicate',message:'Há um registro parecido. Confira as possíveis duplicatas.',blocking:false});
 return issues;
}
export function duplicateNotebookCandidates(row,state){
 const desc=fold(row.description),amount=Number(row.value),nature=row.nature;
 const related=(state.transactions||[]).filter(t=>Math.abs(Number(t.value)-amount)<.005&&(t.date===row.date||row.fixedId&&t.fixedId===row.fixedId&&t.date?.slice(0,7)===row.date?.slice(0,7))&&(!t.importBatch||t.importBatch!==row.importBatch)&&(
  fold(t.desc)===desc||desc.length>=5&&fold(t.desc).length>=4&&(fold(t.desc).includes(desc)||desc.includes(fold(t.desc)))||row.loanId&&t.loanId===row.loanId||row.cardName&&t.card===row.cardName&&t.invoice===row.invoice||row.fixedId&&t.fixedId===row.fixedId
 ));
 const payments=isLoanNature(nature)?(state.loanPayments||[]).filter(p=>p.loanId===row.loanId&&p.date===row.date&&Math.abs(Number(p.amount)-amount)<.005):[];
 return [...related.map(t=>({id:t.id,label:t.desc||'Lançamento',kind:'transaction'})),...payments.map(p=>({id:p.id,label:'Recebimento já registrado no Capital',kind:'payment'}))];
}
export function notebookSummary(rows,state){
 const totals={income:0,expense:0,payable:0,receivable:0,principal:0,interest:0,card_purchase:0,card_invoice:0,unknown:0};
 for(const row of rows.filter(r=>r.include)){
  const n=Number(row.value)||0;
  if(isLoanNature(row.nature)){const split=splitNotebookLoan(row,state);if(!split.error){totals.principal+=split.principal;totals.interest+=split.interest;}else totals.unknown+=n;}
  else if(Object.hasOwn(totals,row.nature))totals[row.nature]+=n;else totals.unknown+=n;
 }
 return Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,round2(v)]));
}
export function reconcileNotebookTotals(rows,reported=[]){
 return reported.map(total=>{
  const matches=rows.filter(r=>r.include&&(!total.section||fold(r.section)===fold(total.section))&&(total.kind==='all'||r.nature===total.kind||total.kind==='income'&&['loan_payment','loan_principal','loan_interest'].includes(r.nature)));
  const calculated=round2(matches.reduce((n,r)=>n+(Number(r.value)||0),0));
  return {...total,calculated,difference:round2(calculated-Number(total.value)),matches:matches.length};
 });
}
function loanScope(state,id){return {loan:(state.loans||[]).find(x=>x.id===id),payments:(state.loanPayments||[]).filter(x=>x.loanId===id).sort((a,b)=>a.id.localeCompare(b.id)),cycles:(state.loanCycles||[]).filter(x=>x.loanId===id).sort((a,b)=>a.id.localeCompare(b.id)),transactions:(state.transactions||[]).filter(x=>x.loanId===id).sort((a,b)=>a.id.localeCompare(b.id))};}
function applyLoan(state,row,batchId){
 const loan=state.loans.find(x=>x.id===row.loanId),split=splitNotebookLoan(row,state);if(split.error)throw Error(split.error);
 ensureLoanLedger(state,loan.id);
 if(loan.installmentPlan){payInstallment(state,loan.id,Number(row.installmentNumber),row.date,row.method);return;}
 const id=uid(),createdAt=Date.now();
 state.loanPayments.push({id,loanId:loan.id,date:row.date,amount:round2(row.value),principal:split.principal,interest:split.interest,method:row.method,editable:true,createdAt,importBatch:batchId});
 recalculateLoan(state,loan.id);
 if(loan.periodicity==='monthly'&&loan.principal>0.004&&loan.interestDue<=.004){
  const interest=loan.interestMode==='fixed'?Number(loan.interestFixed)||0:round2(loan.principal*(Number(loan.interestRate)||0)/100);
  const due=addMonthsDate(loan.due||row.date,1);
  state.loanCycles.push({id:uid(),loanId:loan.id,paymentId:id,date:row.date,due,principal:loan.principal,interest,capitalized:0,type:'renewal',automatic:true,createdAt,importBatch:batchId});
  state.loanPayments.find(p=>p.id===id).autoRenewed=true;recalculateLoan(state,loan.id);
 }
 for(const [value,role,label] of [[split.principal,'loan_principal_return','Principal recebido'],[split.interest,'loan_interest_income','Juros recebidos']])if(value>0)state.transactions.push({id:uid(),loanId:loan.id,loanPaymentId:id,transactionRole:role,type:'income',value,cat:'Juros / Empréstimo',date:row.date,paidAt:row.date,desc:label+' · '+loan.person,method:row.method,status:'Pago',createdAt,importBatch:batchId,captureSource:'notebook'});
}
function applyInvoice(state,row){
 const card=state.cards.find(c=>c.name===row.cardName),id=uid();let left=round2(row.value);const allocations=[];
 const purchases=state.transactions.filter(t=>t.method==='Crédito'&&t.card===card.name&&txInvoice(t,state)===row.invoice).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 const available=round2(purchases.reduce((n,t)=>n+Math.max(0,Number(t.value)-cardPurchasePaidAmount(t)),0));
 if(left>available+.004)throw Error(`A fatura ${card.name} tem somente ${available.toFixed(2)} em aberto.`);
 for(const t of purchases){if(left<=.004)break;const before=cardPurchasePaidAmount(t),part=round2(Math.min(Math.max(0,t.value-before),left));if(part<=0)continue;
  if(!t.cardPaymentManaged)t.cardOriginalStatus=t.status;t.cardPaymentManaged=true;t.cardPaidAmount=round2(before+part);t.cardPaymentIds=[...new Set([...(t.cardPaymentIds||[]),id])];
  if(t.cardPaidAmount>=t.value-.004){t.cardPaidAmount=t.value;t.status='Pago';t.paidAt=row.date;t.settledByCardPaymentId=id;}
  else {t.status=t.installmentId?'Parcelado':'Pendente';delete t.paidAt;delete t.settledByCardPaymentId;}
  allocations.push({txId:t.id,value:part});left=round2(left-part);
 }
 if(!allocations.length)throw Error('Esta fatura não tem compras em aberto.');
 state.transactions.push({id,date:row.date,paidAt:row.date,desc:'Pagamento · Fatura '+card.name+' '+row.invoice,cat:'Cartão de crédito',type:'expense',value:round2(row.value),status:'Pago',method:'Pagamento de cartão',transactionRole:'card_payment',cardId:card.id,card:card.name,invoice:row.invoice,allocations,locked:true,immutable:true,createdAt:Date.now()});
}
export function notebookBindingProof(state,rows){
 return stable(rows.filter(r=>r.include).map(row=>({row:row.id,
  loan:isLoanNature(row.nature)?loanScope(state,row.loanId):null,
  card:['card_purchase','card_invoice'].includes(row.nature)?{definition:(state.cards||[]).find(c=>c.name===row.cardName),purchases:(state.transactions||[]).filter(t=>t.card===row.cardName&&(t.invoice||'')===row.invoice).sort((a,b)=>a.id.localeCompare(b.id))}:null,
  fixed:row.fixedId?(state.fixed||[]).find(f=>f.id===row.fixedId):null,
  duplicates:duplicateNotebookCandidates(row,state).map(x=>x.id).sort()
 })));
}
export function applyNotebookBatch(state,rows,{categoriesFor,environment='personal',remember=false,batchId=uid(),photoFingerprint='',bindingProof=''}={}){
 if(state.deletedRecords?.[batchId])throw Error('Este lote já foi desfeito. Abra uma nova importação para registrar novamente.');
 const existingBatch=(state.importBatches||[]).find(batch=>batch.id===batchId);if(existingBatch)return clone(existingBatch);
 if(bindingProof&&bindingProof!==notebookBindingProof(state,rows))throw Error('Os vínculos ou possíveis duplicatas mudaram desde a conferência. Sincronize e confirme a distribuição novamente.');
 const selected=rows.filter(r=>r.include);if(!selected.length)throw Error('Selecione pelo menos uma linha.');
 const before=clone(state),next=clone(state),loanIds=new Set();
 for(const row of selected){
  const issues=notebookRowIssues(row,next,categoriesFor);if(issues.length)throw Error(`${row.description}: ${issues[0].message}`);
  if(isLoanNature(row.nature)){loanIds.add(row.loanId);applyLoan(next,row,batchId);}
  else if(row.nature==='card_invoice')applyInvoice(next,row);
  else {
   const credit=row.nature==='card_purchase';
   const tx={id:uid(),desc:row.description.trim(),value:round2(row.value),date:row.date,type:natureType(row.nature),cat:row.category,status:row.status==='paid'?'Pago':'Pendente',method:credit?'Crédito':row.method,createdAt:Date.now(),captureSource:'notebook',importBatch:batchId,importNature:row.nature,note:[row.note||'',row.installment?'Parcela anotada: '+row.installment:'',row.recurring?'Somente esta ocorrência.':''].filter(Boolean).join(' · ').slice(0,300)};
   if(credit){tx.card=row.cardName;tx.invoice=row.invoice;if(row.installment)tx.installment=row.installment;}
   if(row.status==='paid')tx.paidAt=row.date;
   if(row.fixedId){tx.fixedId=row.fixedId;tx.recurringKey='fixed|'+row.fixedId+'|'+row.date.slice(0,7);next.generatedRecurring=[...new Set([...(next.generatedRecurring||[]),tx.recurringKey])];}
   next.transactions.push(tx);
  }
 }
 normalizeLight(next);
 const changes=[];
 for(const key of keys){const old=new Map((before[key]||[]).map(x=>[x.id,x]));for(const row of next[key]||[])if(stable(row)!==stable(old.get(row.id))){
  if(!old.has(row.id)){row.importBatch=batchId;if(key==='transactions')row.captureSource='notebook';}
  changes.push({key,id:row.id,before:old.get(row.id)||null,after:clone(row)});
 }}
 const rulesBefore={},rulesAfter={};
 if(remember){next.profile.notebookRules={...next.profile.notebookRules};for(const row of selected){const key=memoryKey(row.description,environment);if(!Object.hasOwn(rulesBefore,key))rulesBefore[key]=next.profile.notebookRules[key]||null;const rule={nature:row.nature,category:row.category,method:row.method,...(row.loanId?{loanId:row.loanId}:{}),...(row.cardName?{cardName:row.cardName}:{}),...(row.fixedId?{fixedId:row.fixedId}:{})};next.profile.notebookRules[key]=rule;rulesAfter[key]=rule;}}
 const batch={id:batchId,photoFingerprint:/^[a-f0-9]{64}$/.test(photoFingerprint)?photoFingerprint:'',createdAt:new Date().toISOString(),source:'notebook',count:selected.length,summary:notebookSummary(selected,before),changes,loanGuards:[...loanIds].map(id=>({id,after:stable(loanScope(next,id))})),rulesBefore,rulesAfter,environment};
 next.importBatches=[...(next.importBatches||[]),batch];
 Object.assign(state,next);return batch;
}
export function notebookUndoReason(state,batch){
 if(!batch?.changes?.length)return 'Este lote antigo não tem histórico suficiente para desfazer com segurança.';
 for(const change of batch.changes){const current=(state[change.key]||[]).find(x=>x.id===change.id);if(stable(current)!==stable(change.after))return 'Um registro do lote foi editado, excluído ou recebeu outro pagamento. Revise os lançamentos antes de desfazer.';}
 for(const guard of batch.loanGuards||[])if(stable(loanScope(state,guard.id))!==guard.after)return 'Um contrato do Capital mudou depois desta importação. Desfaça primeiro os recebimentos mais recentes ou revise seu histórico.';
 return '';
}
export function undoNotebookBatch(state,id){
 const batch=(state.importBatches||[]).find(b=>b.id===id);if(!batch)throw Error('Lote não encontrado.');const reason=notebookUndoReason(state,batch);if(reason)throw Error(reason);
 const deletedAt=new Date().toISOString();state.deletedRecords={...state.deletedRecords,[id]:deletedAt};
 for(const change of batch.changes)if(!change.before)state.deletedRecords[change.id]=deletedAt;
 for(const change of [...batch.changes].reverse()){
  const rows=state[change.key]||[],index=rows.findIndex(x=>x.id===change.id);
  if(change.before)rows[index]=clone(change.before);else if(index>=0)rows.splice(index,1);
 }
 const used=new Set((state.transactions||[]).map(t=>t.recurringKey).filter(Boolean));
 state.generatedRecurring=(state.generatedRecurring||[]).filter(key=>!batch.changes.some(c=>c.after?.recurringKey===key)||used.has(key));
 for(const [key,after] of Object.entries(batch.rulesAfter||{}))if(stable(state.profile.notebookRules?.[key])===stable(after)){
  if(batch.rulesBefore[key])state.profile.notebookRules[key]=clone(batch.rulesBefore[key]);else delete state.profile.notebookRules[key];
 }
 state.importBatches=state.importBatches.filter(b=>b.id!==id);return batch;
}
