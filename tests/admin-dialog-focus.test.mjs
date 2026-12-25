import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source = readFileSync(new URL('../js/views/admin.js', import.meta.url),'utf8');
const trigger = {isConnected:true, inert:false, focus(){document.activeElement=this;}};
const hidden = {inert:true};
const document = {body:{children:[trigger,hidden],append(el){this.children.push(el);}}};
function h(selector,props,...kids){
  return {selector,props,kids,focus(){document.activeElement=this;},
    querySelectorAll(){return [this.kids[0]];},
    remove(){document.body.children.splice(document.body.children.indexOf(this),1);}
  };
}
const context = {document,h,acquisitionLabel:()=>'',planLabel:()=>''};
runInNewContext(source.slice(source.indexOf('let closeAdminDialog'),source.indexOf('function metric(')) +
  source.slice(source.indexOf('function openUserJourney('),source.indexOf('async function userActivity(')),context);
for (const method of ['escape','backdrop','button']) {
  if (method==='button') context.openUserJourney({name:'Teste'},trigger);
  else context.showAdminHelp('Teste',[],trigger);
  const backdrop=document.body.children.at(-1), panel=backdrop.kids[0], close=panel.kids[0];
  assert.equal(panel.props.role,'dialog');
  assert.equal(panel.props['aria-label'],'Teste');
  assert.equal(panel.props['aria-modal'],'true');
  assert.equal(document.activeElement,close);
  assert.equal(trigger.inert,true);
  for (const shiftKey of [false,true]){
    let prevented=false;
    backdrop.props.onkeydown({key:'Tab',shiftKey,preventDefault(){prevented=true;}});
    assert.ok(prevented);
    assert.equal(document.activeElement,close);
  }
  backdrop.props.onclick({target:panel});
  assert.equal(document.body.children.length,3);
  if (method==='escape') backdrop.props.onkeydown({key:'Escape',preventDefault(){},stopPropagation(){}});
  else if (method==='button') close.props.onclick();
  else backdrop.props.onclick({target:backdrop});
  assert.equal(document.body.children.length,2);
  assert.equal(document.activeElement,trigger);
  assert.equal(trigger.inert,false);
  assert.equal(hidden.inert,true);
}
console.log('Admin: foco inicial, Tab, Shift+Tab, Escape, clique e retorno verificados.');
