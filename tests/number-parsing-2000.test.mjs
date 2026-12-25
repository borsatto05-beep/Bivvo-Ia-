import assert from 'node:assert/strict';
import {parseMoney,parseDecimal} from '../js/util.js';
const money=[['1.234,56',1234.56],['1234,56',1234.56],['R$ 12,50',12.5],['1234.56',1234.56],['1,234.56',1234.56],['-50,00',-50],['50,00-',-50],['10.000',10000],['1.234',1234],['2.500',2500],['1.500.000',1500000],['12.50',12.5],['1.5',1.5],['0.500',0.5],['10,5',10.5],['',0],['abc',0],[null,0],[1234.56,1234.56]];
for(const [input,expected] of money) assert.equal(parseMoney(input),expected,`parseMoney(${JSON.stringify(input)})`);
const decimal=[['1.000',1000],['10.000',10000],['2.500',2500],['0,5',0.5],['1,25',1.25],['500',500],['1.500.000',1500000],['12.5',12.5],['-3',-3]];
for(const [input,expected] of decimal) assert.equal(parseDecimal(input),expected,`parseDecimal(${JSON.stringify(input)})`);
assert.equal(parseDecimal(undefined),0);
assert.equal(parseDecimal('1.000'),1000);
console.log('parseMoney e parseDecimal: milhar, decimal, sinal à direita e formatos en/pt-BR.');
