import {uid,round2,splitInstallments} from './util.js';
export function installmentDates(first,count){
  if (!/^\d{4}-\d{2}-\d{2}$/.test(first)) throw Error('Informe o primeiro vencimento.');
  const [year,month,day]=first.split('-').map(Number);
  const base=new Date(Date.UTC(year,month-1,day));
  if(base.toISOString().slice(0,10)!==first)throw Error('Data de vencimento inválida.');
  return Array.from({length:count},(_,i)=>{
    const start=new Date(Date.UTC(year,month-1+i,1));
    const y=start.getUTCFullYear(),m=start.getUTCMonth();
    const last=new Date(Date.UTC(y,m+1,0)).getUTCDate();
    return `${y}-${String(m+1).padStart(2,'0')}-${String(Math.min(day,last)).padStart(2,'0')}`;
  });
}
export function createBoletoInstallments(s,{description,total,count,firstDue,category='Dívidas e empréstimos',creditor='',note=''}){
  const n=Number(count),amount=round2(Number(total));
  if(!description?.trim())throw Error('Informe a descrição.');
  if(!Number.isInteger(n)||n<2||n>120)throw Error('Escolha entre 2 e 120 parcelas.');
  if(!Number.isFinite(amount)||amount<0.01||Math.round(amount*100)<n)throw Error('O total precisa ser suficiente para todas as parcelas.');
  const dates=installmentDates(firstDue,n),values=splitInstallments(amount,n),group=uid(),createdAt=Date.now();
  const transactions=dates.map((date,i)=>({
    id:uid(),createdAt,desc:`${description.trim()} (${i+1}/${n})`,value:values[i],
    type:'expense',cat:category,method:'Boleto',status:'Pendente',date,
    boletoGroupId:group,boletoPart:i+1,boletoParts:n,boletoTotal:amount,
    boletoCreditor:creditor.trim(),note:[creditor.trim()?`Credor: ${creditor.trim()}`:'',note.trim()].filter(Boolean).join(' · ').slice(0,300)
  }));
  s.transactions.push(...transactions);
  return transactions;
}
