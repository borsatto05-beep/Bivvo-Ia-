import {h,money,today,uid,parseMoney} from '../util.js';
import * as store from '../store.js';
import * as cloud from '../cloud.js';
import {openSheet,toast,confirmSheet,field,catIcon} from '../ui.js';
import {setUsage} from '../plans.js';
import {pickImage,prepareReceiptImage} from '../scan.js';
import {makeNotebookDrafts,notebookIssues,fillNotebookDates,notebookTransactions} from '../notebook-core.js';
import {NATURES,natureType,isLoanNature,suggestNotebookRows,notebookRowIssues,splitNotebookLoan,duplicateNotebookCandidates,notebookSummary,reconcileNotebookTotals,applyNotebookBatch,undoNotebookBatch,notebookUndoReason,notebookBindingProof} from '../notebook-intelligence.js';
import {installmentSchedule} from '../loan-installments.js';
import {invoiceKeyFor} from '../store.js';
import {canUseFeature} from '../plans.js';
import {searchText} from '../category-catalog.js';
let reading=false;
export function openNotebookImport(){
 if(store.isDemo()){toast('A leitura de fotos usa uma conta conectada. Entre para importar suas anotações.');return;}
 const choose=async camera=>{
  if(reading)return;
  const file=await pickImage({camera});if(!file)return;
  reading=true;let closed=false;const controller=new AbortController();
  const progress=h('p',{role:'status'},'Preparando a página inteira…');
  const sh=openSheet({title:'Lendo suas anotações',content:h('div',progress,h('p.muted.sm','A foto será enviada ao serviço de IA para leitura. Nada será lançado antes da sua revisão. Uma página usa uma leitura da cota do plano.')),onClose:()=>{closed=true;controller.abort();}});
  try{
   const token=await cloud.accessToken();if(!token)throw Error('Entre novamente na sua conta.');
   const prepared=await prepareReceiptImage(file);if(closed)return;
   progress.textContent='Lendo linhas, valores, datas e categorias…';
   const categories=[...new Set([...store.categories('expense'),...store.categories('income')])];
   const timer=setTimeout(()=>controller.abort(),45000);
   let response;
   try{response=await fetch('/api/scan-notebook',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({images:prepared.images.filter(x=>['color','enhanced'].includes(x.variant)).slice(0,2),categories})});}finally{clearTimeout(timer);}
   const result=await response.json().catch(()=>({}));if(closed)return;
   if(result.usage)setUsage('scan',result.usage.used);
   if(!response.ok||!result.ok)throw Error(result.error||'Não foi possível ler a página.');
   let photoFingerprint='';try{photoFingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');}catch{}
   if(closed)return;
   sh.close();intro.close();
   if(!result.data?.rows?.length){toast('Não encontrei lançamentos legíveis. Tente uma foto mais próxima e bem iluminada.');return;}
   setTimeout(()=>openNotebookReview({...result.data,photoFingerprint},file),180);
  }catch(error){if(!closed){sh.close();toast(error.name==='AbortError'?'A leitura demorou demais. Tente novamente com uma página bem nítida.':error.message,{tone:'warn'});}}
  finally{reading=false;}
 };
 const intro=openSheet({title:'Importar foto de caderno',subtitle:'Vários lançamentos a partir de uma página.',content:h('div',h('p','Fotografe a página inteira, de frente e com boa iluminação. O Bivvo lê as linhas, sugere categorias e destaca o que precisa de correção.'),h('p.muted.sm','Fotos manuscritas podem ter erros. Confira os rascunhos antes de salvar. Você poderá vincular recebimentos a contratos existentes e compras ou pagamentos a cartões cadastrados. Não serão criados contratos nem parcelas futuras por suposição.'),h('p.muted.sm','Ao escolher a foto, você autoriza seu envio à IA para leitura. O Bivvo não armazena a imagem.')),footer:[h('button.btn',{type:'button',onclick:()=>choose(true)},'📷 Tirar foto'),h('button.btn.primary',{type:'button',onclick:()=>choose(false)},'🖼 Escolher foto')]});
 return intro;
}
function openNotebookReview(data,file){
 const profile=store.activeFinanceProfile(),user=cloud.currentUser()?.id,batchId=uid();
 let rows=suggestNotebookRows(makeNotebookDrafts(data,store.getState().transactions),store.getState(),profile),filter='all',saving=false,saved=false;
 const imageUrl=URL.createObjectURL(file);
 const status=h('p.notebook-summary',{'aria-live':'polite'}),list=h('div.notebook-list');
 const cats=type=>store.categories(type==='income'?'income':'expense');
 const issueFor=row=>{const issues=notebookRowIssues(row,store.getState(),cats);if(data.photoFingerprint&&(store.getState().importBatches||[]).some(b=>b.photoFingerprint===data.photoFingerprint)&&!row.reviewed)issues.push({field:'duplicate',message:'Esta mesma foto já gerou um lote. Confira se esta linha ainda precisa ser importada.',blocking:false});if(isLoanNature(row.nature)&&!canUseFeature('loans'))issues.push({field:'nature',message:'Seu plano não permite registrar recebimentos no Capital.',blocking:true});return issues;};
 const remember=h('input',{type:'checkbox',checked:true});
 const totalsBox=h('div.notebook-totals',{'aria-live':'polite'});
 const save=h('button.btn.primary',{type:'button',onclick:saveSelected},'Salvar selecionados');
 const month=h('input.input',{type:'month',value:today().slice(0,7),'aria-label':'Mês e ano da anotação'});
 const defaults=h('select.input',{'aria-label':'Situação das linhas sem pagamento definido'},h('option',{value:''},'Definir situação em lote…'),h('option',{value:'pending'},'Ainda pendente'),h('option',{value:'paid'},'Já pago / recebido'));
 const applyDefaults=h('button.btn',{type:'button',onclick:()=>{
  if(!defaults.value)return;
  rows=rows.map(r=>r.status==='unknown'?{...r,status:defaults.value,confirmed:[...new Set([...r.confirmed,'status'])]}:r);paint();
 }},'Aplicar às linhas sem situação');
 const filterSelect=h('select.input',{'aria-label':'Filtrar revisão'},h('option',{value:'all'},'Todas as linhas'),h('option',{value:'issues'},'Somente dúvidas'),h('option',{value:'ready'},'Prontas para salvar'));
 filterSelect.addEventListener('change',()=>{filter=filterSelect.value;paint();});
 const fallbackDate=h('input.input',{type:'date','aria-label':'Data para linhas sem data'});
 const bulkMethod=h('select.input',{'aria-label':'Forma de pagamento das linhas sem método'},h('option',{value:''},'Escolher pagamento…'),...['PIX','Débito','Dinheiro','Boleto','Transferência','Outro'].map(x=>h('option',{value:x},x)));
 const content=h('div.notebook-import',h('details.notebook-photo',h('summary','Ver foto original'),h('img',{src:imageUrl,alt:'Foto enviada para conferir as anotações'})),
  h('p.muted.sm','Confira os campos destacados e a natureza de cada valor. Vínculos com contratos, cartões e contas fixas exigem sua confirmação. A operação é salva online para evitar pagamentos simultâneos em outros aparelhos.'),
  ...(data.warnings||[]).map(message=>h('p.notice',message)),data.truncated?h('p.notice','Limite de 100 linhas atingido. Fotografe o restante em outra imagem.'):null,
  h('div.notebook-context',field('Ano e mês para completar datas parciais',month),h('button.btn',{type:'button',onclick:()=>{try{const [year,m]=month.value.split('-');rows=fillNotebookDates(rows,{year,month:m});paint();}catch(e){toast(e.message);}}},'Aplicar às datas parciais'),h('small.muted','Datas ausentes continuam para revisão. O ano/mês só é usado após tocar em Aplicar.')),
  h('div.notebook-context',field('Data para linhas sem data legível',fallbackDate),h('button.btn',{type:'button',onclick:()=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(fallbackDate.value))return;rows=rows.map(r=>!r.date?{...r,date:fallbackDate.value,confirmed:[...new Set([...r.confirmed,'date'])]}:r);paint();}},'Usar nas datas em branco')),
  h('div.notebook-context',defaults,applyDefaults),h('div.notebook-context',bulkMethod,h('button.btn',{type:'button',onclick:()=>{if(!bulkMethod.value)return;rows=rows.map(r=>!r.method?{...r,method:bulkMethod.value,confirmed:[...new Set([...r.confirmed,'method'])]}:r);paint();}},'Aplicar aos pagamentos em branco')),h('button.btn',{type:'button',onclick:()=>{rows=rows.map(r=>r.nature!=='unknown'?{...r,natureConfirmed:true}:r);paint();}},'Confirmar naturezas sugeridas'),
  h('button.btn',{type:'button',onclick:()=>{rows.forEach(r=>r.include=!issueFor(r).length);paint();}},'Selecionar somente linhas prontas'),
  h('label.notebook-reviewed',remember,h('span','Lembrar minhas escolhas para descrições iguais neste ambiente. Os próximos vínculos ainda pedirão confirmação.')),filterSelect,status,totalsBox,list);
 const sheet=openSheet({title:'Conferir lançamentos da foto',subtitle:'Os campos duvidosos ficam destacados.',content,wide:true,footer:[h('button.btn',{type:'button',onclick:()=>sheet.close()},'Cancelar'),save],onClose:()=>{URL.revokeObjectURL(imageUrl);}});
 function paint(){
  const issues=rows.filter(r=>issueFor(r).length),selected=rows.filter(r=>r.include);
  status.textContent=`${rows.length} linhas · ${issues.length} com dúvidas · ${selected.length} selecionadas`;
  save.disabled=saving||saved||!selected.length;save.textContent=saving?'Salvando…':`Salvar ${selected.length} selecionado(s)`;
  paintTotals();
  list.replaceChildren(...rows.filter(r=>filter==='all'||(filter==='issues'?issueFor(r).length:!issueFor(r).length)).map(renderRow));
 }
 function paintTotals(){
  const labels={income:'Receitas',expense:'Despesas',payable:'A pagar',receivable:'A receber',principal:'Principal no Capital',interest:'Juros',card_purchase:'Compras no cartão',card_invoice:'Pagamentos de fatura',unknown:'Natureza a confirmar'};
  const values=notebookSummary(rows,store.getState());
  totalsBox.replaceChildren(h('h3','Conferência dos selecionados'),h('div.notebook-total-grid',Object.entries(values).filter(([,value])=>value>0).map(([key,value])=>h('div',h('small',labels[key]),h('b',money(value))))));
  for(const total of reconcileNotebookTotals(rows,data.totals||[]))totalsBox.append(h('p'+(Math.abs(total.difference)>.005?'.notice':'.muted.sm'),`${total.section||'Total do papel'}: escrito ${money(total.value)} · selecionado ${money(total.calculated)}${Math.abs(total.difference)>.005?' · diferença '+money(total.difference):' · confere'}`));
 }
 function renderRow(row){
  const issues=issueFor(row),doubt=new Set(issues.map(x=>x.field));
  const include=h('input',{type:'checkbox',checked:row.include,'aria-label':'Selecionar '+(row.description||'linha')});
  const summary=h('span',h('b',row.description||'Descrição não lida'),h('small',`${row.value==null?'Valor não lido':money(row.value)} · ${row.date||row.dateText||'Sem data'} · ${row.type==='income'?'Entrada':row.type==='expense'?'Saída':'Tipo a confirmar'}`));
  const badge=h('strong.notebook-badge',issues.length?'Revisar':'Pronto');
  const details=h('details.notebook-row'+(issues.length?'.has-issues':''),{open:false},h('summary',summary,badge));
  include.addEventListener('change',()=>{row.include=include.checked;paint();});
  const fields=h('div.notebook-fields'),warnings=h('div.notebook-warnings');
  const change=(key,value)=>{row[key]=value;if(['value','date','method'].includes(key)){row.bindingConfirmed=false;const binding=fields.querySelector('[data-binding]');if(binding)binding.checked=false;}row.confirmed=[...new Set([...row.confirmed,key])];row.reviewed=false;reviewed.checked=false;refresh();};
  function refresh(){
   summary.querySelector('b').textContent=row.description||'Descrição não lida';
   summary.querySelector('small').textContent=`${row.value==null?'Valor não lido':money(row.value)} · ${row.date||row.dateText||'Sem data'} · ${row.type==='income'?'Entrada':row.type==='expense'?'Saída':'Tipo a confirmar'}`;
   const live=issueFor(row);warnings.replaceChildren(...live.map(x=>h('p',x.message)));
   badge.textContent=live.length?'Revisar':'Pronto';details.classList.toggle('has-issues',!!live.length);
   fields.querySelectorAll('[data-field]').forEach(node=>node.classList.toggle('notebook-doubt',live.some(x=>x.field===node.dataset.field)));
   paintTotals();
   status.textContent=`${rows.length} linhas · ${rows.filter(r=>issueFor(r).length).length} com dúvidas · ${rows.filter(r=>r.include).length} selecionadas`;
  }
  const add=(label,node,key)=>{const box=field(label,node);box.dataset.field=key;box.classList.toggle('notebook-doubt',doubt.has(key));fields.append(box);};
  const nature=h('select.input',{'aria-label':'Natureza do valor'},Object.entries(NATURES).map(([value,label])=>h('option',{value,disabled:isLoanNature(value)&&!canUseFeature('loans')},label)));
  nature.value=row.nature;
  nature.addEventListener('change',()=>{row.nature=nature.value;row.natureConfirmed=true;row.type=natureType(row.nature);row.bindingConfirmed=false;if(['payable','receivable','card_purchase'].includes(row.nature))row.status='pending';if(isLoanNature(row.nature)||row.nature==='card_invoice')row.status='paid';if(!cats(row.type).includes(row.category))row.category='';paint();});
  add('Natureza do dinheiro',nature,'nature');
  const natureOK=h('input',{type:'checkbox',checked:!!row.natureConfirmed});natureOK.addEventListener('change',()=>{row.natureConfirmed=natureOK.checked;refresh();});
  fields.append(h('label.notebook-reviewed',natureOK,h('span','Confirmo esta natureza.')));
  if(row.learnedSuggestion)fields.append(h('p.muted.sm','Sugestão baseada na sua escolha anterior para esta mesma descrição.'));
  const hints=row.suggestions||{};
  if(hints.loans?.length||hints.cards?.length||hints.fixed?.length)fields.append(h('p.notice','Vínculos encontrados: '+[...hints.loans.map(id=>store.getState().loans.find(x=>x.id===id)?.person),...hints.cards,...hints.fixed.map(id=>store.getState().fixed.find(x=>x.id===id)?.name)].filter(Boolean).join(', ')+'. Escolha e confirme abaixo; nada será vinculado apenas pelo nome.'));
  if(['payable','receivable'].includes(row.nature))fields.append(h('p.notice','Este valor será uma obrigação pendente, sem alterar o saldo pago. Se a anotação for o saldo total de uma dívida, confirme que quer acompanhar esse valor integral; uma parcela deve ter seu próprio valor e vencimento.'));
  if(isLoanNature(row.nature)){
   const contracts=store.getState().loans.filter(l=>l.status!=='paid');
   const contract=h('select.input',h('option',{value:''},'Escolher contrato…'),contracts.map(l=>h('option',{value:l.id},l.person+' · '+money((Number(l.principal)||0)+(Number(l.interestDue)||0))+(hints.loans.includes(l.id)?' · possível vínculo':''))));contract.value=row.loanId||'';
   contract.addEventListener('change',()=>{row.loanId=contract.value;row.bindingConfirmed=false;row.installmentNumber='';paint();});add('Contrato existente',contract,'binding');
   const selected=contracts.find(l=>l.id===row.loanId);
   if(selected?.installmentPlan){const schedule=installmentSchedule(selected,store.getState().loanPayments);const installment=h('select.input',h('option',{value:''},'Escolher parcela…'),schedule.filter(x=>!x.paid).map(x=>h('option',{value:String(x.number)},`${x.number}/${selected.installmentPlan.count} · ${x.due} · ${money(x.amount)}`)));installment.value=row.installmentNumber||'';installment.addEventListener('change',()=>{row.installmentNumber=installment.value;row.bindingConfirmed=false;paint();});add('Parcela do contrato',installment,'binding');}
   else if(row.nature==='loan_payment'){
    const mode=h('select.input',h('option',{value:'interestFirst'},'Quitar juros primeiro; restante em principal'),h('option',{value:'manual'},'Informar principal e juros separadamente'));mode.value=row.splitMode||'interestFirst';mode.addEventListener('change',()=>{row.splitMode=mode.value;row.bindingConfirmed=false;paint();});add('Distribuição do recebimento',mode,'binding');
    if(row.splitMode==='manual')for(const [key,label] of [['principal','Principal recebido'],['interest','Juros recebidos']]){const amount=h('input.input',{inputmode:'decimal',value:row[key]==null?'':String(row[key]).replace('.',',')});amount.addEventListener('change',()=>{row[key]=parseMoney(amount.value);row.bindingConfirmed=false;paint();});add(label,amount,'binding');}
   }
   const split=splitNotebookLoan(row,store.getState());fields.append(h('p.notice',split.error||`Principal: ${money(split.principal)} → Capital. Juros: ${money(split.interest)} → saldo geral. Nos contratos mensais, quitar os juros pode gerar a renovação prevista no contrato.`));
  }
  if(['card_purchase','card_invoice'].includes(row.nature)){
   const card=h('select.input',h('option',{value:''},'Escolher cartão…'),store.getState().cards.map(c=>h('option',{value:c.name},c.name+(hints.cards.includes(c.name)?' · possível vínculo':''))));card.value=row.cardName||'';
   card.addEventListener('change',()=>{row.cardName=card.value;row.bindingConfirmed=false;const c=store.getState().cards.find(x=>x.name===card.value);if(c&&row.date&&!row.invoice)row.invoice=invoiceKeyFor(c,row.date);paint();});add('Cartão cadastrado',card,'binding');
   const invoice=h('input.input',{type:'month',value:row.invoice||''});invoice.addEventListener('change',()=>{row.invoice=invoice.value;row.bindingConfirmed=false;paint();});add('Fatura que receberá este valor',invoice,'binding');
   fields.append(h('p.notice',row.nature==='card_invoice'?'O pagamento será distribuído às compras em aberto desta fatura, sem duplicar a despesa de consumo.':'Somente a compra/parcela anotada entra nesta fatura. Não serão criadas as parcelas que não aparecem no papel.'));
  }
  if(['expense','income','payable','receivable'].includes(row.nature)){
   const fixed=h('select.input',h('option',{value:''},'Sem conta fixa vinculada'),store.getState().fixed.filter(f=>f.type===natureType(row.nature)).map(f=>h('option',{value:f.id},f.name+(hints.fixed.includes(f.id)?' · possível vínculo':''))));fixed.value=row.fixedId||'';fixed.addEventListener('change',()=>{row.fixedId=fixed.value;row.bindingConfirmed=false;const match=store.getState().fixed.find(f=>f.id===row.fixedId);if(match){row.category=match.cat;row.confirmed=[...new Set([...row.confirmed,'category'])];}paint();});add('Vincular ocorrência de conta fixa (opcional)',fixed,'binding');
  }
  if(isLoanNature(row.nature)||['card_purchase','card_invoice'].includes(row.nature)||row.fixedId){const bound=h('input',{type:'checkbox',checked:!!row.bindingConfirmed,'data-binding':'true'});bound.addEventListener('change',()=>{row.bindingConfirmed=bound.checked;refresh();});fields.append(h('label.notebook-reviewed',bound,h('span','Conferi o vínculo e seu efeito financeiro.')));}
  const description=h('input.input',{value:row.description,maxLength:100});description.addEventListener('input',()=>change('description',description.value));add('Descrição',description,'description');
  const value=h('input.input',{type:'text',inputmode:'decimal',value:row.value==null?'':String(row.value).replace('.',',')});value.addEventListener('input',()=>change('value',parseMoney(value.value)));value.addEventListener('change',paint);add('Valor',value,'value');
  const date=h('input.input',{type:'date',value:row.date});date.addEventListener('input',()=>change('date',date.value));date.addEventListener('change',paint);add('Data completa',date,'date');
  const type=h('select.input',{disabled:true},h('option',{value:'unknown'},'Confirmar…'),h('option',{value:'expense'},'Saída / despesa'),h('option',{value:'income'},'Entrada / receita'));type.value=row.type;type.addEventListener('change',()=>{change('type',type.value);if(!cats(row.type).includes(row.category))row.category='';paint();});add('Tipo',type,'type');
  const categorySearch=h('input.input',{type:'search',placeholder:'Buscar categoria…','aria-label':'Buscar categoria desta linha'});
  const category=h('select.input',{'aria-label':'Categoria desta linha'});
  const fillCats=()=>{const term=searchText(categorySearch.value);const matches=cats(row.type).filter(c=>!term||searchText(c).includes(term));const names=matches.slice(0,40);if(row.category&&!names.includes(row.category))names.unshift(row.category);category.replaceChildren(h('option',{value:''},'Confirmar categoria…'),...names.map(c=>h('option',{value:c},catIcon(c)+' '+c)));category.value=row.category;};
  categorySearch.addEventListener('input',fillCats);category.addEventListener('change',()=>change('category',category.value));fillCats();add('Categoria',h('div',categorySearch,category),'category');
  const paid=h('select.input',h('option',{value:'unknown'},'Confirmar…'),h('option',{value:'pending'},'Pendente'),h('option',{value:'paid'},'Pago / recebido'));paid.value=row.status;paid.addEventListener('change',()=>change('status',paid.value));add('Situação',paid,'status');
  const method=h('select.input',h('option',{value:''},'Confirmar…'),...['PIX','Débito','Dinheiro','Boleto','Transferência','Outro'].map(x=>h('option',{value:x},x)));method.value=row.method;method.addEventListener('change',()=>change('method',method.value));add('Forma de pagamento',method,'method');
  const reviewed=h('input',{type:'checkbox',checked:row.reviewed});reviewed.addEventListener('change',()=>{row.reviewed=reviewed.checked;refresh();});
  const reviewLabel=h('label.notebook-reviewed',reviewed,h('span','Conferi esta linha com a foto, inclusive as dúvidas e possíveis duplicatas.'));
  details.append(row.evidence?h('p.notebook-evidence','Lido na foto: '+row.evidence):null,row.section?h('small.muted','Seção: '+row.section):null,fields,warnings,
   row.installment?h('p.notice','Parcela anotada: '+row.installment+'. Não serão criadas outras parcelas automaticamente.'):null,
   row.capitalRelated?h('p.notice','Confirme a natureza: só haverá baixa em um contrato quando você escolher Capital, vincular o contrato e conferir principal e juros.'):null,
   row.recurring?h('p.notice','Conta recorrente: somente esta ocorrência será importada.'):null,reviewLabel);
  refresh();return h('section.notebook-entry',h('label.notebook-selection',include,h('span','Importar linha')),details);
 }
 async function saveSelected(){
  if(saving||saved)return;
  if(profile!==store.activeFinanceProfile()||user!==cloud.currentUser()?.id){toast('O ambiente ou a conta mudou. Abra a importação novamente.',{tone:'warn'});return;}
  const options={categoriesFor:cats,environment:profile,remember:remember.checked,batchId,photoFingerprint:data.photoFingerprint,bindingProof:notebookBindingProof(store.getState(),rows)};
  let preview;
  try{
   for(const row of rows.filter(r=>r.include)){const issues=issueFor(row);if(issues.length)throw Error(`${row.description}: ${issues[0].message}`);}
   preview=applyNotebookBatch(JSON.parse(JSON.stringify(store.getState())),rows,options);
  }catch(error){filter='issues';filterSelect.value=filter;paint();toast(error.message,{tone:'warn'});return;}
  saving=true;save.disabled=true;
  try{
   const sums=preview.summary;
   if(!(await confirmSheet({title:'Confirmar importação e vínculos?',message:`Serão importadas ${preview.count} linhas. Receitas ${money(sums.income)}, despesas ${money(sums.expense)}, a pagar ${money(sums.payable)}, a receber ${money(sums.receivable)}, principal ${money(sums.principal)}, juros ${money(sums.interest)}, compras no cartão ${money(sums.card_purchase)} e pagamentos de fatura ${money(sums.card_invoice)}. Só os vínculos confirmados serão aplicados.`,confirmLabel:'Salvar lote'})))return;
   if(profile!==store.activeFinanceProfile()||user!==cloud.currentUser()?.id)throw Error('O ambiente ou a sessão mudou. Abra a revisão novamente.');
   const batch=await cloud.commitFinancialBatch(state=>applyNotebookBatch(state,rows,options),{environment:profile});
   saved=true;toast(`Lote com ${batch.count} linhas salvo. Você pode desfazer pelo Histórico de importações.`);sheet.close();
  }catch(error){if(/vínculos|Outro aparelho/.test(error.message||'')){await cloud.syncNow();rows.forEach(r=>r.bindingConfirmed=false);}toast(error.message||'Não foi possível salvar.',{tone:'warn'});}finally{saving=false;if(!saved)paint();}
 }
 paint();return sheet;
}

export function openNotebookHistory(){
 const environment=store.activeFinanceProfile(),userId=cloud.currentUser()?.id;
 const list=h('div.notebook-history');let busy=false;
 const sheet=openSheet({title:'Histórico de importações',subtitle:environment==='company'?'Lotes do ambiente Empresa':'Lotes do ambiente Pessoal',content:list,wide:true});
 const paint=()=>{
  const state=store.getState(),batches=[...(state.importBatches||[])].sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  list.replaceChildren(h('p.muted.sm','Cada foto salva gera um lote. Desfazer remove os registros criados por ele e restaura as baixas feitas por ele. Se houve alterações posteriores nos registros ou contratos, a reversão é bloqueada para preservar essas alterações.'));
  if(!batches.length)list.append(h('p.notice','Nenhum lote com histórico de reversão neste ambiente.'));
  for(const batch of batches){
   const reason=notebookUndoReason(state,batch);
   const detail=h('details.notebook-row',h('summary',h('b',`${batch.count} linhas · ${new Date(batch.createdAt).toLocaleString('pt-BR')}`)),h('div.notebook-fields',
    (batch.changes||[]).filter(c=>c.key==='transactions'&&!c.before).map(c=>h('div',h('b',c.after.desc||'Lançamento'),h('p.muted.sm',`${money(c.after.value)} · ${c.after.date} · ${c.after.cat||'Sem categoria'}`)))));
   const undo=h('button.btn.danger-text',{type:'button',disabled:!!reason,onclick:async()=>{
    if(busy)return;
    if(environment!==store.activeFinanceProfile()||userId!==cloud.currentUser()?.id){toast('A conta ou o ambiente mudou. Abra o histórico novamente.');return;}
    if(!(await confirmSheet({title:'Desfazer este lote?',message:`As ${batch.count} linhas deste lote serão removidas ou terão suas baixas revertidas. Lançamentos de outros lotes e registros anteriores serão preservados. As regras aprendidas pelo lote só serão revertidas se não tiverem sido alteradas depois.`,confirmLabel:'Desfazer lote',danger:true,requireText:'DESFAZER'})))return;
    busy=true;undo.disabled=true;
    try{await cloud.commitFinancialBatch(current=>undoNotebookBatch(current,batch.id),{environment});toast('Lote desfeito e alterações sincronizadas.');paint();}
    catch(error){toast(error.message||'Não foi possível desfazer.',{tone:'warn'});paint();}
    finally{busy=false;}
   }},'Desfazer lote');
   list.append(h('section.notebook-entry',detail,reason?h('p.notice',reason):null,h('div.notebook-history-actions',undo)));
  }
  const known=new Set(batches.map(b=>b.id)),legacy=new Map();
  for(const tx of state.transactions||[])if(tx.captureSource==='notebook'&&tx.importBatch&&!known.has(tx.importBatch)){const items=legacy.get(tx.importBatch)||[];items.push(tx);legacy.set(tx.importBatch,items);}
  for(const [id,items] of legacy)list.append(h('details.notebook-row',h('summary',`${items.length} lançamentos de lote anterior`),h('p.notice','Este lote foi criado antes do histórico de reversão. Confira os lançamentos individuais para editar ou excluir.'),items.map(t=>h('p.muted.sm',`${t.desc} · ${money(t.value)} · ${t.date}`))));
 };
 paint();return sheet;
}
