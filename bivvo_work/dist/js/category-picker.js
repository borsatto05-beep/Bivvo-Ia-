/* Escolha pesquisável dentro do diálogo, sem abrir o seletor nativo do iPhone. */
import {h} from './util.js';
import {openSheet,catIcon} from './ui.js';
import {searchText} from './category-catalog.js';
export function categoryPicker({categories=[],value='',onPick,label='Categoria'}={}){
 let selected=value||'',sheet=null;
 const names=[...new Set(categories)].filter(Boolean);
 const text=h('span'),arrow=h('span',{'aria-hidden':'true'},'⌄');
 const trigger=h('button.input.category-picker-trigger',{type:'button','aria-label':label,'aria-haspopup':'dialog','aria-expanded':'false',onclick:()=>{
  if(sheet)return;
  const search=h('input.input.category-picker-search',{type:'search',placeholder:'Buscar categoria…','aria-label':'Buscar categoria',autocomplete:'off',autocapitalize:'none',spellcheck:false});
  const count=h('p.muted.sm',{'aria-live':'polite'}),results=h('div.category-picker-results',{role:'group','aria-label':'Categorias encontradas'});
  const choose=name=>{selected=name;paintTrigger();sheet.close();onPick?.(name,true);};
  const paintResults=()=>{
   const terms=searchText(search.value).trim().split(/\s+/).filter(Boolean);
   const matches=names.filter(name=>terms.every(term=>searchText(name).includes(term)));
   count.textContent=`${matches.length} categoria${matches.length===1?'':'s'} encontrada${matches.length===1?'':'s'}`;
   results.replaceChildren(...matches.map(name=>h('button.category-picker-option'+(selected===name?'.selected':''),{type:'button','aria-pressed':name===selected,onclick:()=>choose(name)},h('span',{'aria-hidden':'true'},catIcon(name)),h('span',name),name===selected?h('span',{'aria-hidden':'true'},'✓'):null)));
   if(!matches.length)results.append(h('p.notice','Nenhuma categoria encontrada. Tente outro nome ou crie uma categoria em Preferências.'));
  };
  search.addEventListener('input',paintResults);
  search.addEventListener('keydown',event=>{if(event.key==='ArrowDown'){event.preventDefault();results.querySelector('button')?.focus();}});
  sheet=openSheet({title:'Escolher categoria',subtitle:'Digite parte do nome para encontrar.',content:h('div.category-picker-dialog',search,count,results),onClose:()=>{sheet=null;trigger.setAttribute('aria-expanded','false');}});
  trigger.setAttribute('aria-expanded','true');paintResults();search.focus({preventScroll:true});
 }},text,arrow);
 const paintTrigger=()=>{text.textContent=selected?`${catIcon(selected)}  ${selected}`:'Selecionar categoria';trigger.value=selected;};
 trigger.set=next=>{selected=next||'';paintTrigger();};
 paintTrigger();return trigger;
}
