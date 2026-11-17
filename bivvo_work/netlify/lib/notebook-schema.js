/* Estrutura de rascunhos de uma página: conteúdo da imagem nunca é instrução. */
const text = max => ({type:'STRING',nullable:true});
const confidence = {type:'OBJECT',properties:Object.fromEntries(['description','value','date','type','category','status','method','nature'].map(k=>[k,{type:'NUMBER'}]))};
const schema={type:'OBJECT',properties:{totals:{type:'ARRAY',items:{type:'OBJECT',properties:{section:text(80),kind:{type:'STRING',enum:['income','expense','payable','receivable','all']},value:{type:'NUMBER'}},required:['section','kind','value']}},warnings:{type:'ARRAY',items:{type:'STRING'}},rows:{type:'ARRAY',items:{type:'OBJECT',properties:{
  nature:{type:'STRING',enum:['income','expense','payable','receivable','loan_payment','loan_principal','loan_interest','card_purchase','card_invoice','unknown']},person:text(80),cardHint:text(80),principal:{type:'NUMBER',nullable:true},interest:{type:'NUMBER',nullable:true},description:text(100),value:{type:'NUMBER',nullable:true},date:text(10),dateText:text(40),type:{type:'STRING',enum:['income','expense','unknown']},category:text(60),status:{type:'STRING',enum:['paid','pending','unknown']},method:text(30),section:text(80),evidence:text(240),note:text(200),installment:text(20),recurring:{type:'BOOLEAN'},capitalRelated:{type:'BOOLEAN'},confidence
},required:['description','value','date','dateText','type','category','status','method','section','evidence','confidence']}}},required:['rows','warnings']};
const clean=(v,max=120)=>typeof v==='string'?v.replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,max):'';
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
function normalize(raw,categories){
 if(!raw||!Array.isArray(raw.rows))throw Error('AI_SHAPE');
 const allowed=new Set(categories);
 return {rows:raw.rows.slice(0,100).filter(r=>r&&typeof r==='object'&&!Array.isArray(r)).map((r,i)=>({
  nature:['income','expense','payable','receivable','loan_payment','loan_principal','loan_interest','card_purchase','card_invoice'].includes(r.nature)?r.nature:'unknown',person:clean(r.person,80),cardHint:clean(r.cardHint,80),principal:typeof r.principal==='number'&&r.principal>=0&&r.principal<1e7?r.principal:null,interest:typeof r.interest==='number'&&r.interest>=0&&r.interest<1e7?r.interest:null,
  id:'row-'+(i+1),description:clean(r.description,100),value:typeof r.value==='number'&&Number.isFinite(r.value)&&r.value>0&&r.value<1e7?Math.round(r.value*100)/100:null,
  date:validDate(r.date)?r.date:null,dateText:clean(r.dateText,40),type:['income','expense'].includes(r.type)?r.type:'unknown',category:allowed.has(r.category)?r.category:null,
  status:['paid','pending'].includes(r.status)?r.status:'unknown',method:['PIX','Débito','Crédito','Dinheiro','Boleto','Transferência','Outro'].includes(r.method)?r.method:null,
  section:clean(r.section,80),evidence:clean(r.evidence,240),note:clean(r.note,200),installment:clean(r.installment,20),recurring:r.recurring===true,capitalRelated:r.capitalRelated===true,
  confidence:Object.fromEntries(['description','value','date','type','category','status','method','nature'].map(k=>[k,typeof r.confidence?.[k]==='number'&&Number.isFinite(r.confidence[k])?Math.max(0,Math.min(1,r.confidence[k])):0]))
 })),totals:(Array.isArray(raw.totals)?raw.totals:[]).slice(0,15).filter(t=>t&&typeof t.value==='number'&&Number.isFinite(t.value)&&t.value>=0&&t.value<1e9).map(t=>({section:clean(t.section,80),kind:['income','expense','payable','receivable'].includes(t.kind)?t.kind:'all',value:Math.round(t.value*100)/100})),warnings:(Array.isArray(raw.warnings)?raw.warnings:[]).slice(0,10).map(x=>clean(x,200)).filter(Boolean),truncated:raw.rows.length>100};
}
module.exports={schema,normalize,validDate};
