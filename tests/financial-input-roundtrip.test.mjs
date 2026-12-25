import assert from 'node:assert/strict';
import {parseFraction,parseInterest,fractionInput,parseDecimal,validAmount,changesLinkedDeposit,round2} from '../js/util.js';
for(const n of [0,0.00000001,1.125,1234.567,10.123456]){
  assert.equal(parseFraction(fractionInput(n)),n);
  assert.equal(parseInterest(fractionInput(n),'percent'),n);
}
for(const x of ['1.125','1,125']){
  assert.equal(round2(parseFraction(x)*10),11.25);
  assert.equal(round2(1000*parseInterest(x,'percent')/100),11.25);
}
assert.equal(parseInterest('1.125','fixed'),1125);
assert.equal(parseDecimal('1.500'),1500);
for(const x of ['1.2.3','1-2','1,,5','abc','1,23,45','--1','1..234']){
  assert.ok(!validAmount(x));
  for(const mode of ['fixed','percent'])assert.ok(Number.isNaN(parseInterest(x,mode)));
}
for(const x of ['1.234,50','1,234.56','1.500','1.500.000','R$ 1,50','50,00-','0,25','12.50',''])assert.ok(validAmount(x),x);
const date='2026-05-09', inv=Object.freeze({id:'i',costBasis:100,purchaseDate:date});
const rows=[Object.freeze({investmentId:'i',type:'expense',value:100,date})];
assert.equal(changesLinkedDeposit(inv,rows,100,date),false);
assert.equal(changesLinkedDeposit(inv,rows,120,date),true);
assert.equal(changesLinkedDeposit(inv,rows,100,'2026-05-10'),true);
assert.equal(changesLinkedDeposit({...inv,txId:'x'},[],120,date),true);
assert.equal(changesLinkedDeposit(inv,[],120,date),false);
assert.equal(changesLinkedDeposit(null,rows,120,date),false);
console.log('Cotas, juros, estoque e proteção de aporte vinculado OK');
