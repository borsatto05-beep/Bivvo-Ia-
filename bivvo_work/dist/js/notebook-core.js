/* Rascunhos de foto: nenhum dado financeiro é gravado durante a leitura. */
const FIELD_NAMES={description:'Descrição',value:'Valor',date:'Data',type:'Entrada ou saída',category:'Categoria',status:'Pago ou pendente',method:'Pagamento'};
export const validNotebookDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const fold=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
export const duplicateNotebookRow=(row,transactions=[])=>transactions.some(t=>!t.loanId&&!t.installmentId&&fold(t.desc)===fold(row.description)&&t.date===row.date&&t.type===row.type&&Math.abs(Number(t.value)-Number(row.value))<.005);
export function notebookIssues(row,{categories=[],transactions=[]}={}){
 const issues=[];
 if(!row.description?.trim())issues.push({field:'description',message:'Informe a descrição.',blocking:true});
 if(!(typeof row.value==='number'&&Number.isFinite(row.value)&&row.value>0&&row.value<1e7))issues.push({field:'value',message:'Informe um valor positivo.',blocking:true});
 if(!validNotebookDate(row.date))issues.push({field:'date',message:'Confirme dia, mês e ano.',blocking:true});
 if(!['income','expense'].includes(row.type))issues.push({field:'type',message:'Escolha entrada ou saída.',blocking:true});
 if(!row.category||!categories.includes(row.category))issues.push({field:'category',message:'Escolha uma categoria.',blocking:true});
 if(!['paid','pending'].includes(row.status))issues.push({field:'status',message:'Confirme se foi pago ou está pendente.',blocking:true});
 if(!['PIX','Débito','Dinheiro','Boleto','Transferência','Outro'].includes(row.method))issues.push({field:'method',message:row.method==='Crédito'?'Vincule compras no cartão pelo formulário de cartão, ou confirme a forma de pagamento deste lançamento.':'Confirme a forma de pagamento.',blocking:true});
 for(const [field,label] of Object.entries(FIELD_NAMES))if(!issues.some(x=>x.field===field)&&(row.confidence?.[field]||0)<.85&&!row.confirmed?.includes(field)&&!row.reviewed)issues.push({field,message:label+' precisa de conferência.',blocking:false});
 if((row.capitalRelated||row.installment||row.recurring)&&!row.reviewed)issues.push({field:'context',message:row.capitalRelated?'Possível empréstimo/dívida: confirme a natureza do lançamento.':row.installment?'Confirme o valor e a parcela anotada.':'Conta fixa: será importada somente esta ocorrência.',blocking:false});
 if(duplicateNotebookRow(row,transactions)&&!row.reviewed)issues.push({field:'duplicate',message:'Já existe um lançamento parecido. Confira para não duplicar.',blocking:false});
 return issues;
}
export function makeNotebookDrafts(data,transactions=[]){
 return (data?.rows||[]).slice(0,100).map((row,i)=>({...row,id:'draft-'+i,description:row.description||'',date:row.date||'',category:row.category||'',method:row.method||'',status:row.status||'unknown',type:row.type||'unknown',confirmed:[],reviewed:false,include:!duplicateNotebookRow(row,transactions)}));
}
export function fillNotebookDates(rows,{year,month}){
 const y=Number(year),m=Number(month);
 if(!Number.isInteger(y)||y<1900||y>2200||!Number.isInteger(m)||m<1||m>12)throw Error('Escolha um mês e um ano válidos.');
 return rows.map(row=>{
  if(validNotebookDate(row.date))return row;
  const raw=String(row.dateText||'').trim();
  // A referência só completa datas parciais; números de parcelas não entram aqui.
  const found=raw.match(/^(\d{1,2})(?:[\/-](\d{1,2}))?$/);
  if(!found)return row;
  const date=`${y}-${String(found[2]||m).padStart(2,'0')}-${found[1].padStart(2,'0')}`;
  return validNotebookDate(date)?{...row,date,confirmed:[...new Set([...(row.confirmed||[]),'date'])]}:row;
 });
}
export function notebookTransactions(rows,{categoriesFor,transactions=[],uid,batchId}){
 const selected=rows.filter(r=>r.include);
 if(!selected.length)throw Error('Selecione ao menos um lançamento.');
 const existing=[...transactions],out=[];
 for(const row of selected){
  const issues=notebookIssues(row,{categories:categoriesFor(row.type),transactions:existing});
  if(issues.length)throw Error(`Revise “${row.description||'Sem descrição'}”: ${issues[0].message}`);
  const note=[row.section?`Seção: ${row.section}`:'',row.installment?`Parcela anotada: ${row.installment}`:'',row.recurring?'Conta fixa anotada: importada somente esta ocorrência.':'',row.note||''].filter(Boolean).join(' · ').slice(0,300);
  const tx={id:uid(),desc:row.description.trim().slice(0,100),value:Math.round(row.value*100)/100,date:row.date,type:row.type,cat:row.category,status:row.status==='paid'?'Pago':'Pendente',method:row.method,note,captureSource:'notebook',importBatch:batchId,createdAt:Date.now(),...(row.status==='paid'?{paidAt:row.date}:{})};
  out.push(tx);existing.push(tx);
 }
 return out;
}
