import assert from 'node:assert/strict';
globalThis.window={addEventListener(){}};
globalThis.sessionStorage=globalThis.localStorage={getItem(){return null}};
const {segmented,progress}=await import('../js/ui.js');
class Element {
  dataset={}; attrs={}; children=[]; events={};
  classList={add(){},toggle(){}};
  style={setProperty:(key,value)=>this.style[key]=value};
  setAttribute(key,value){this.attrs[key]=String(value)}
  addEventListener(key,fn){this.events[key]=fn}
  append(child){this.children.push(child)}
  appendChild(child){this.append(child)}
  focus(){document.activeElement=this}
  click(){this.events.click()}
}
globalThis.Node=Element;
globalThis.document={createElement:()=>new Element(),createTextNode:s=>s};
for(const tabs of [false,true]){
  const changes=[];
  const group=segmented([{value:'a',label:'A'},{value:'b',label:'B'}],'a',v=>changes.push(v),tabs?'planning-tabs':'scroll');
  const [a,b]=group.children;
  const state=tabs?'aria-selected':'aria-pressed';
  assert.equal(group.attrs.role,tabs?'tablist':'group');
  assert.equal(a.attrs[state],'true');
  assert.equal(b.attrs[state],'false');
  for(const [key,target,next] of [['ArrowLeft',a,b],['ArrowRight',b,a],['End',a,b],['Home',b,a]]){
    let prevented=false;
    group.events.keydown({key,target,preventDefault(){prevented=true}});
    assert.equal(prevented,true);
    assert.equal(document.activeElement,next);
    assert.equal(next.attrs[state],'true');
    assert.equal(target.attrs[state],'false');
    if(tabs)assert.equal(next.tabIndex,0);
  }
  assert.deepEqual(changes,['b','a','b','a']);
}
const bar=progress(120,100,'bad','Orçamento utilizado de Mercado');
assert.equal(bar.attrs['aria-label'],'Orçamento utilizado de Mercado');
assert.equal(bar.attrs['aria-valuetext'],'120%');
assert.equal(bar.attrs['aria-valuenow'],'100');
assert.equal(bar.children[0].style['--p'],'100.0%');
assert.equal(progress(1,0).attrs['aria-valuetext'],'Sem referência');
console.log('Filtros, abas e barras acessíveis verificados em DOM simulado.');
