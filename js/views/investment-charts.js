import { pie } from '../charts.js';
/* Proventos registrados e composição atual da carteira. */
import { h, s as svg, money, money0, today, ymOf, addMonthsYM, monthShort, monthLabel, num, round2, uid, parseMoney, shortDate } from '../util.js';
import * as F from '../finance.js';
import { dividendRows } from '../investment-income.js';
import { portfolioEvolution } from './investment-evolution.js';
import { investmentSector, investmentSectorInfo } from '../investment-sectors.js';
import * as store from '../store.js';
import { openSheet, field, toast } from '../ui.js';

const colors=['#07364b','#5baaa0','#94aea4','#b98183','#68d1a9','#e6ad51','#6b83a2','#899b88'];
const percent=n=>(n*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
const sector=investmentSector;
const received=t=>F.isPaid(t)&&t.date<=today();
export { dividendRows } from '../investment-income.js';
export function dividendBuckets(rows,keys,annual=false){
  return keys.map(key=>{const items=rows.filter(t=>(annual?t.date.slice(0,4):ymOf(t.date))===key);
    return {key,items,paid:round2(items.filter(received).reduce((a,t)=>a+num(t.value),0)),pending:round2(items.filter(t=>!received(t)).reduce((a,t)=>a+num(t.value),0))};});
}
function ring(items,label,onPick){
 return pie(items,{label,collapsible:true,groupLabel:'Demais investimentos',caption:'Toque nas fatias, nos blocos ou na tabela para consultar os investimentos. Percentuais sobre o valor atual da carteira.',onPick:picked=>{
  if(!picked.members)return onPick?.(picked);
  openSheet({title:picked.label,subtitle:money(picked.value)+' · '+percent(picked.share)+' da carteira',content:h('div.list',picked.members.map(item=>h('button.tx',{type:'button',onclick:()=>onPick?.({...item,share:item.value/picked.total,total:picked.total})},h('span.tx-main',item.label),h('b',money(item.value)))))});
 }});
}
function openDividend(s){
 const asset=h('select.input',{'aria-label':'Ativo do provento'},h('option',{value:''},'Sem vínculo com ativo'),s.investments.map(x=>h('option',{value:x.id},x.name)));
 const amount=h('input.input',{'aria-label':'Valor do provento',inputmode:'decimal',placeholder:'0,00'});
 const date=h('input.input',{type:'date',value:today(),'aria-label':'Data do provento'});
 const status=h('select.input',{'aria-label':'Situação do provento'},h('option',{value:'Pago'},'Recebido'),h('option',{value:'Pendente'},'A receber'));
 const desc=h('input.input',{value:'Proventos',maxlength:80,'aria-label':'Descrição do provento'}),msg=h('p.form-msg',{role:'alert'});
 const form=h('form.form',{onsubmit:e=>{e.preventDefault();save();}},field('Ativo',asset),field('Valor',amount),field('Data de recebimento',date),field('Situação',status),field('Descrição',desc),h('p.hint','O provento será registrado como entrada em Rendimentos. Recebidos afetam o saldo; valores a receber ficam pendentes.'),msg);
 const sheet=openSheet({title:'Registrar provento',content:form,footer:[h('button.btn.primary',{type:'button',onclick:()=>form.requestSubmit()},'Salvar provento')]});
 function save(){
  const value=parseMoney(amount.value);
  if(!(value>0)||!date.value||!desc.value.trim()){msg.textContent='Preencha valor, data e descrição.';return;}
  if(status.value==='Pago'&&date.value>today()){msg.textContent='Para uma data futura, escolha A receber.';return;}
  store.commit(st=>st.transactions.push({id:uid(),type:'income',cat:'Rendimentos',transactionRole:'investment_dividend',investmentId:asset.value||undefined,value:round2(value),date:date.value,status:status.value,desc:desc.value.trim(),method:'Transferência',createdAt:Date.now()}));
  sheet.close();toast('Provento registrado.');
 }
}
export function investmentCharts(s,assets,showAsset){
 if(store.isDemo()&&!s.profile.demoProventosReady){
  const missing=dividendRows(s).length===0;
  store.commit(st=>{
   st.profile.demoProventosReady=true;
   if(missing){
    const sampleAssets=st.investments.filter(x=>['Ações','Fundos'].includes(x.type)).slice(0,3);
    const chosen=sampleAssets.length?sampleAssets:[{id:undefined,name:'Carteira de exemplo'}];
    for(let i=5;i>=0;i--)for(const [j,x] of chosen.entries()){
     const ym=addMonthsYM(ymOf(today()),-i),day=i===0?Math.min(10,Number(today().slice(8))):10;
     st.transactions.push({id:uid(),type:'income',cat:'Rendimentos',transactionRole:'investment_dividend',investmentId:x.id,value:round2(8+(5-i)*1.5+j*3),date:ym+'-'+String(day).padStart(2,'0'),status:'Pago',desc:'Proventos simulados · '+x.name,method:'Transferência',demoSeed:true,createdAt:Date.now()});
    }
   }
  },{reason:'demo-dividend-compatibility',silent:true});
 }
 const host=h('div.invest-charts');
 host.append(portfolioEvolution(s));
 const all=dividendRows(s),controls=h('div.invest-chart-controls');
 const mode=h('select.input.sm',{'aria-label':'Agrupamento dos proventos'},h('option',{value:'monthly'},'Mensal'),h('option',{value:'annual'},'Anual'));
 const dividendYears=[...new Set(all.map(t=>t.date.slice(0,4)))].filter(y=>/^\d{4}$/.test(y)&&y!==today().slice(0,4)).sort().reverse();
 const period=h('select.input.sm',{'aria-label':'Período dos proventos'},h('option',{value:'year'},'Ano atual'),h('option',{value:'12'},'Últimos 12 meses'),h('option',{value:'24'},'Últimos 24 meses'),dividendYears.map(y=>h('option',{value:'y:'+y},'Ano '+y)));
 const type=h('select.input.sm',{'aria-label':'Tipo de ativo dos proventos'},h('option',{value:''},'Todos os tipos'),[...new Set(s.investments.map(x=>x.type))].sort().map(x=>h('option',{value:x},x)));
 const asset=h('select.input.sm',{'aria-label':'Filtrar ativo dos proventos'},h('option',{value:''},'Todos os ativos'),h('option',{value:'unlinked'},'Sem vínculo com ativo'),s.investments.map(x=>h('option',{value:x.id},x.name)));
 const body=h('div.dividend-body');
 const investmentById=new Map(s.investments.map(x=>[x.id,x]));
 controls.append(mode,period,type,asset);
 const chartCard=h('section.card.dividend-card',h('div.card-head',h('div',h('h3','Evolução de proventos'),h('p.hint','Recebidos e a receber, conforme seus registros.')),h('button.btn.sm',{type:'button',onclick:()=>openDividend(s)},'Registrar provento')),controls,body);
 function draw(){
  period.disabled=mode.value==='annual';
  const annual=mode.value==='annual',cur=ymOf(today()),year=cur.slice(0,4);
  const selectedYear=period.value.startsWith('y:')?period.value.slice(2):year;
  const keys=annual?Array.from({length:5},(_,i)=>String(Number(year)-4+i)):(period.value==='year'||period.value.startsWith('y:'))?Array.from({length:12},(_,i)=>selectedYear+'-'+String(i+1).padStart(2,'0')):Array.from({length:Number(period.value)},(_,i)=>addMonthsYM(cur,i-Number(period.value)+1));
  const rows=all.filter(t=>(!type.value||investmentById.get(t.investmentId)?.type===type.value)&&(!asset.value||(asset.value==='unlinked'?!investmentById.has(t.investmentId):t.investmentId===asset.value)));
  const buckets=dividendBuckets(rows,keys,annual),totalPaid=round2(buckets.reduce((a,x)=>a+x.paid,0)),totalPending=round2(buckets.reduce((a,x)=>a+x.pending,0));
  const max=Math.max(1,...buckets.map(x=>x.paid+x.pending));
  const svgChart=svg('svg',{viewBox:'0 0 900 300',role:'group','aria-label':'Proventos recebidos e a receber por '+(annual?'ano':'mês')});
  for(let i=0;i<=4;i++){const y=245-i*52.5;svgChart.append(svg('line',{x1:65,x2:885,y1:y,y2:y,class:'dividend-gridline'}),svg('text',{x:55,y:y+4,'text-anchor':'end',class:'dividend-axis'},(max*i/4).toLocaleString('pt-BR',{notation:'compact',maximumFractionDigits:1})));}
  const width=810/buckets.length;
  const show=b=>openSheet({title:annual?b.key:monthLabel(b.key),subtitle:'Recebidos '+money(b.paid)+' · a receber '+money(b.pending),content:b.items.length?h('ul.category-purchase-list',b.items.map(t=>h('li',h('div',h('b',t.desc),h('small',shortDate(t.date)+' · '+(received(t)?'Recebido':'A receber'))),h('strong',money(t.value))))):h('p.muted','Nenhum provento registrado neste período.')});
  buckets.forEach((b,i)=>{
   const x=65+i*width+width*.17,w=width*.66,paidH=b.paid/max*210,pendingH=b.pending/max*210;
   const g=svg('g',{role:'button',tabindex:0,'aria-label':b.key+': recebidos '+money(b.paid)+', a receber '+money(b.pending),class:'dividend-bar'});
   g.append(svg('rect',{x,y:245-Math.max(4,paidH+pendingH),width:w,height:Math.max(4,paidH+pendingH),fill:'transparent'}));
   if(b.paid)g.append(svg('rect',{x,y:245-paidH,width:w,height:paidH,fill:'#416fce',rx:2}));
   if(b.pending)g.append(svg('rect',{x,y:245-paidH-pendingH,width:w,height:pendingH,fill:'#b4caef',rx:2}));
   g.append(svg('title',{},b.key+': '+money(b.paid)+' recebidos; '+money(b.pending)+' a receber'));
   g.addEventListener('click',()=>show(b));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show(b);}});svgChart.append(g);
   const label=annual?b.key:b.key.slice(5)+'/'+b.key.slice(2,4);
   svgChart.append(svg('text',{x:x+w/2,y:269,'text-anchor':'middle',class:'dividend-axis'},label));
  });
  body.replaceChildren(h('div.dividend-summary',h('span','Recebidos ',h('b',money(totalPaid))),h('span','A receber ',h('b',money(totalPending)))),
   h('div.dividend-key',h('span',h('i.received'),'Proventos recebidos'),h('span',h('i.pending'),'Proventos a receber')),
   h('p.hint','Valores em R$. Deslize o gráfico para consultar todos os períodos.'),...(totalPaid+totalPending>0?[h('div.dividend-chart-scroll',svgChart)]:[]),
   totalPaid+totalPending===0?h('div.dividend-empty',
     h('b',rows.length?'Há proventos fora deste período':'Nenhum provento encontrado nestes filtros'),
     h('p',rows.length?'Escolha o ano em que os recebimentos foram registrados.':'Registre os dividendos, JCP ou rendimentos recebidos ou previstos para preencher o gráfico. O valor aplicado e a valorização da carteira não representam proventos.'),
     rows.length?h('button.btn',{type:'button',onclick:()=>{const latest=rows.map(t=>t.date.slice(0,4)).sort().at(-1);mode.value='monthly';period.value=latest===year?'year':'y:'+latest;draw();}},'Ver ano com proventos'):h('button.btn',{type:'button',onclick:()=>openDividend(s)},'Adicionar primeiro provento')):h('span',{'aria-hidden':'true'}),
   h('p.hint',annual?'Últimos 5 anos. Toque nas barras para conferir os lançamentos.':'Toque nas barras para conferir os lançamentos.'),
   h('p.hint','Fonte: entradas identificadas como rendimentos, dividendos, proventos, JCP e cupons. Resgates e valorização dos ativos não são proventos. Entradas sem vínculo aparecem em Todos os ativos e Sem vínculo com ativo.'));
 }
 [mode,period,type,asset].forEach(x=>x.addEventListener('change',draw));draw();
 host.append(chartCard);
 const bySector=new Map();
 for(const inv of s.investments){const label=sector(inv),row=bySector.get(label)||{label,value:0,items:[]};row.value+=F.investmentValue(inv,s);row.items.push(inv);bySector.set(label,row);}
 const sectors=[...bySector.values()].filter(x=>x.value>0).sort((a,b)=>b.value-a.value);
 const showSector=picked=>openSheet({title:picked.label,subtitle:percent(picked.share)+' da carteira · '+money(picked.value),content:h('div',h('p.hint',picked.label==='Setor não identificado'?'Edite os investimentos para informar o setor de cada ativo.':'Classificação pelo cadastro, ticker conhecido ou cotação. Classes de investimento são usadas quando não há setor econômico.'),h('div.list',picked.items.map(x=>h('button.tx',{type:'button',onclick:()=>showAsset({label:x.name,items:[x]})},h('span.tx-main',h('b',x.name),h('small',x.type+' · '+investmentSectorInfo(x).source)),h('b',money(F.investmentValue(x,s)))))))});
 host.append(h('section.card.invest-allocation',h('div.card-head',h('div',h('h3','Composição da carteira'),h('p.hint','Distribuição pelo valor atual dos investimentos.'))),
  h('div.invest-ring-grid',h('section',h('h4','Por ativo'),ring(assets,'Carteira por ativo',showAsset)),h('section',h('h4','Por setor'),ring(sectors,'Carteira por setor',showSector))),
  h('p.hint','Toque nas fatias ou na legenda para ver os detalhes. Setores conhecidos são preenchidos automaticamente pelo ticker. Você pode corrigir o setor no cadastro; ativos sem classificação ficam separados.')));
 return host;
}
