/* Dívidas parceladas fora do cartão: cada boleto é um lançamento independente. */
import {h,today,money,parseMoney,round2,splitInstallments} from '../util.js';
import {createBoletoInstallments,installmentDates} from '../boleto-core.js';
import * as store from '../store.js';
import {openSheet,field,toast} from '../ui.js';

export function openBoletoInstallmentForm(){
  const description=h('input.input',{type:'text',maxlength:80,placeholder:'Ex.: geladeira, empréstimo, acordo'});
  const creditor=h('input.input',{type:'text',maxlength:80,placeholder:'Opcional'});
  const total=h('input.input',{type:'text',inputmode:'decimal',placeholder:'1.200,00'});
  const count=h('input.input',{type:'number',min:2,max:120,step:1,value:6});
  const firstDue=h('input.input',{type:'date',value:today()});
  const cats=store.categories('expense');
  const category=h('select.input',cats.map(c=>h('option',{value:c},c)));
  category.value=cats.includes('Dívidas e empréstimos')?'Dívidas e empréstimos':(cats.includes('Outros')?'Outros':cats[0]);
  const note=h('textarea.input',{rows:2,maxLength:200,placeholder:'Opcional'});
  const preview=h('p.calc'),msg=h('p.form-msg',{role:'alert'});
  const calculate=()=>{
    try{
      const amount=round2(parseMoney(total.value)),n=Number(count.value),dates=installmentDates(firstDue.value,n);
      if(!Number.isInteger(n)||n<2||n>120||amount<=0||Math.round(amount*100)<n)throw Error('Informe o total e de 2 a 120 parcelas.');
      const values=splitInstallments(amount,n);
      preview.textContent=`${n} boletos · primeira parcela ${money(values[0])} em ${dates[0].split('-').reverse().join('/')} · última em ${dates.at(-1).split('-').reverse().join('/')} · total ${money(amount)}. Nenhuma parcela será marcada como paga.`;
    }catch(e){preview.textContent=e.message;}
  };
  [total,count,firstDue].forEach(el=>el.addEventListener('input',calculate));calculate();
  const form=h('form.form',{onsubmit:e=>{e.preventDefault();try{
    const input={description:description.value,total:parseMoney(total.value),count:Number(count.value),firstDue:firstDue.value,category:category.value,creditor:creditor.value,note:note.value};
    let created;store.commit(s=>{created=createBoletoInstallments(s,input);});
    sheet.close();toast(`${created.length} boletos cadastrados como contas a pagar.`);
  }catch(e){msg.textContent=e.message;}}},
    field('Descrição da dívida',description),field('Credor / empresa',creditor),
    field('Valor total dos boletos (com juros, se houver)',total),
    h('div.row2',field('Quantidade de parcelas',count),field('Primeiro vencimento',firstDue)),
    field('Categoria',category),field('Observação',note),preview,
    h('p.hint','Cada boleto entra no mês de seu vencimento. Marque como pago individualmente em Lançamentos; não utiliza limite de cartão de crédito.'),msg,
    h('button.hidden-submit',{type:'submit',tabindex:'-1'},'Salvar'));
  const sheet=openSheet({title:'Dívida parcelada por boleto',subtitle:'Cadastre os vencimentos mensais de uma dívida sem cartão.',content:form,footer:[h('button.btn.primary',{type:'button',onclick:()=>form.requestSubmit()},'Criar boletos')]});
  description.focus();
}
