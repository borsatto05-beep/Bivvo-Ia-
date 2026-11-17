import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BANKS,cardBank} from '../js/bank-identity.js';
assert.equal(cardBank({name:'Nubank'}).id,'nubank');
assert.equal(cardBank({name:'Itaú Mastercard'}).id,'itau');
assert.equal(cardBank({name:'Cartão NU ultravioleta'}).id,'nubank');
assert.equal(cardBank({name:'Inter Gold'}).id,'inter');
assert.equal(cardBank({name:'Internet / trabalho'}),null);
assert.equal(cardBank({name:'Minha conta originalidade'}),null);
assert.equal(cardBank({name:'Viagens',bankId:'itau'}).id,'itau');
assert.equal(cardBank({name:'Nubank',bankId:'none'}),null);
assert.equal(cardBank({name:'Cartão desconhecido'}),null);
for(const bank of BANKS){const path=`assets/banks/${bank.id}.svg`;assert(fs.existsSync(path));const svg=fs.readFileSync(path,'utf8');assert(svg.includes('<svg'));assert(svg.includes('fill="#FFFFFF"'));assert(!/<script|foreignObject|javascript:|https?:\/\/(?!www.w3.org)/i.test(svg));assert(fs.readFileSync('leve-identity.css','utf8').includes(`.ccard.bank-${bank.id}`));}
console.log(`Bank identity: ${BANKS.length} local logos, matching, custom selection and fallback OK`);
