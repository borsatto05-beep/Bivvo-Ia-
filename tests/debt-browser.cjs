const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(fs.existsSync('/usr/bin/chromium')?{executablePath:'/usr/bin/chromium'}:{}),args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',r=>r.fulfill({status:204}));
 await page.route(/https:\/\//,r=>r.fulfill({status:200,contentType:'application/javascript',body:''}));
 const dialog=()=>page.locator('.sheet-wrap:not(.out)').last();
 try{
  await page.goto(process.env.BIVVO_TEST_URL||'http://127.0.0.1:8765');
  await page.getByRole('button',{name:'Continuar sem rastreamento',exact:true}).click();
  await page.locator('#landingDemo').click();
  await page.waitForFunction(()=>document.querySelector('#view .card'));
  await page.evaluate(async()=>{
   const store=await import('/js/store.js'),{today}=await import('/js/util.js');
   store.load({transactions:[{id:'cash',date:today(),type:'income',kind:'opening',cat:'Saldo inicial',value:2000,status:'Pago',desc:'Saldo inicial',method:'PIX'},
    {id:'debt',date:today(),type:'expense',cat:'Outros',value:800,status:'Pendente',desc:'Dívida de teste',method:'Boleto'}],profile:{onboarded:true}},{demo:true});
   (await import('/js/views/forms.js')).openTxDetail('debt');
  });
  const snapshot=()=>page.evaluate(async()=>{
   const s=(await import('/js/store.js')).getState(),F=await import('/js/finance.js');
   const tx=s.transactions.find(t=>t.debtLedger)||s.transactions.find(t=>t.id==='debt');
   return {value:tx?.value,status:tx?.status,balance:F.computeFresh(()=>F.balance(s)),history:tx?.debtLedger?Object.values(tx.debtLedger.movements):[],count:s.transactions.length};
  });
  let checkedQuestion=false;
  async function move(button,amount,cash=false){
   await dialog().getByRole('button',{name:button,exact:true}).click();
   await dialog().getByRole('textbox',{name:'Valor da movimentação',exact:true}).fill(String(amount));
   if(button==='Acrescentar à dívida'){
    if(!checkedQuestion){
      await dialog().getByRole('button',{name:'Registrar movimentação',exact:true}).click();
      await dialog().getByText('Informe se o valor deve ser adicionado ao saldo.',{exact:true}).waitFor();
      checkedQuestion=true;
    }
    await dialog().getByRole('combobox',{name:'Adicionar o valor ao saldo?',exact:true}).selectOption(cash?'yes':'no');
   }
   await dialog().getByRole('textbox',{name:'Observação',exact:true}).fill('Movimentação de teste');
   await dialog().getByRole('button',{name:'Registrar movimentação',exact:true}).click();
   await dialog().getByText('Histórico da dívida',{exact:true}).waitFor();
  }
  await move('Abater pagamento',100);
  let state=await snapshot();assert.equal(state.count,2);assert.equal(state.value,700);assert.equal(state.status,'Pendente');assert.equal(state.balance,1900);
  await move('Acrescentar à dívida',100);
  state=await snapshot();assert.equal(state.value,800);assert.equal(state.balance,1900);
  await move('Acrescentar à dívida',100,true);
  state=await snapshot();assert.equal(state.count,2);assert.equal(state.value,900);assert.equal(state.balance,2000);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  if(process.env.BIVVO_SCREENSHOT_PATH)await page.screenshot({path:process.env.BIVVO_SCREENSHOT_PATH});
  await page.waitForTimeout(300);
  await page.evaluate(async()=>{(await import('/js/ui.js')).closeAllSheets();});
  await page.waitForTimeout(180);
  await page.evaluate(async()=>{(await import('/js/nav.js')).go('extrato');});
  await page.locator('#view button.tx').filter({hasText:'Dívida de teste'}).waitFor();
  assert.equal(await page.locator('#view button.tx').filter({hasText:'Abatimento:'}).count(),0);
  assert.equal(await page.locator('#view button.tx').filter({hasText:'Valor emprestado:'}).count(),0);
  await page.waitForTimeout(350);
  await page.locator('#view button.tx').filter({hasText:'Dívida de teste'}).click();
  await page.waitForTimeout(300);
  await move('Quitar saldo restante',900);
  state=await snapshot();assert.equal(state.value,0);assert.equal(state.status,'Pago');assert.equal(state.balance,1100);assert.equal(state.history.length,4);
  await dialog().getByText('Histórico da dívida',{exact:true}).click();
  await dialog().getByRole('button',{name:'Estornar movimentação',exact:true}).last().click();
  await dialog().getByRole('button',{name:'Estornar',exact:true}).click();
  await page.getByText('Movimentação estornada',{exact:true}).waitFor();
  await dialog().getByText('Histórico da dívida',{exact:true}).waitFor();
  state=await snapshot();assert.equal(state.status,'Pendente');assert.equal(state.balance,2000);assert.equal(state.history.at(-1).voided,true);
  await page.setViewportSize({width:1280,height:900});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  await dialog().getByRole('button',{name:'Excluir',exact:true}).click();
  await dialog().getByRole('button',{name:'Excluir dívida',exact:true}).click();
  await page.getByRole('button',{name:'Desfazer',exact:true}).click();
  state=await snapshot();assert.equal(state.value,900);assert.equal(state.balance,2000);assert.equal(state.history.length,4);
  assert.deepEqual(errors,[]);
  console.log('Interface móvel e desktop: abater, acrescentar com/sem caixa, quitar, estornar, excluir e desfazer sem perda de histórico.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
