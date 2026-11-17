/* Gera o motor do servidor a partir dos módulos usados pela interface.
   Mantém o mesmo cálculo sem depender de caminhos fora do pacote da Function. */
import {readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import path from 'node:path';
export function buildNotificationEngine(root=path.resolve('.')) {
  const source=path.join(root,'js'),out=path.join(root,'netlify/lib/notification-engine'),seen=new Set();
  rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true});
  function copy(relative){
    if(seen.has(relative))return;seen.add(relative);
    const file=path.resolve(source,relative);
    if(!file.startsWith(source+path.sep))throw Error('Dependência de avisos fora de js/');
    const code=readFileSync(file,'utf8'),target=path.join(out,relative);
    mkdirSync(path.dirname(target),{recursive:true});writeFileSync(target,code);
    for(const match of code.matchAll(/\b(?:from\s*|import\s*)['"]([^'"]+)['"]/g)){
      if(!match[1].startsWith('.'))throw Error('Dependência externa no motor de avisos: '+match[1]);
      copy(path.normalize(path.join(path.dirname(relative),match[1])));
    }
  }
  copy('notification-events.js');copy('daily-mission.js');writeFileSync(path.join(out,'package.json'),'{"type":"module","private":true}\n');
  return seen.size;
}
