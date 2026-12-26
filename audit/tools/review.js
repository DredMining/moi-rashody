// Run with Node 22+, playwright-core and a local Chrome. No persistent browser profile.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
function sample(){
  const items=[],at=date=>Date.parse(date+'T09:00:00+03:00');
  const add=(date,type,amount,cat,acc,extra={})=>items.push({id:'m'+items.length,date,created:at(date)+items.length,type,amount,cat,acc,note:'',...extra});
  add('2025-12-31','out',55,'taxi','sber');
  add('2026-01-01','out',15,'bus','sber');
  add('2026-11-01','in',80000,'salary','sber');
  for(let n=1;n<=30;n++)add('2026-11-'+String(n).padStart(2,'0'),'out',n%2?100.10:200.20,n%2?'grocery':'lunch','sber');
  const move=(date,to,amount)=>add(date,'transfer',amount,'','',{from:'sber',to});
  move('2026-11-02','pocket',3000);move('2026-11-04','piggy',5000);move('2026-11-05','broker',8000);
  add('2026-11-09','in',125.25,'dividends','broker');
  add('2026-11-10','debt',2500,'','pocket',{dir:'out',debt:'d1',label:'Дал в долг: Пример'});
  add('2026-11-13','debt',1000,'','pocket',{dir:'back',debt:'d1',label:'Возврат долга: Пример'});
  add('2026-11-15','out',499,'subs','sber',{ev:'etest1'});
  add('2026-12-01','in',76000,'salary','sber');
  for(let n=1;n<=23;n++)add('2026-12-'+String(n).padStart(2,'0'),'out',n%4===0?1234.56:n*37+45,['grocery','taxi','lunch','subs'][n%4],'sber');
  const wallets=Object.fromEntries(['sber','pocket','piggy','broker'].map(id=>[id,{at:at('2025-12-30'),amount:id==='sber'?1000:0}]));
  return {items,debts:[{id:'d1',name:'Пример',amount:2500,returned:1000,created:at('2026-11-10'),date:'2026-11-10'}],
    settings:{budget:24000,limitSet:true,showZakat:false,lastBackup:at('2026-12-22'),brokerPct:10,wallets,
    every:[{id:'etest1',type:'out',cat:'subs',note:'Связь',day:27,next:'2026-12-27',amount:499,acc:'sber'}]}};
}
module.exports=sample;
async function review(){
  const {chromium,webkit}=require('playwright-core'),apple=process.env.ENGINE==='webkit';
  const root=path.resolve(__dirname,'../..');
  let disconnected=false;
  const server=http.createServer((req,res)=>{
    if(disconnected){req.socket.destroy();return}
    const f=req.url==='/'?'index.html':req.url.slice(1);
    if(f==='favicon.ico')return res.writeHead(204).end();
    if(!/^(?:index\.html|sw\.js|manifest\.webmanifest|[\w-]+\.png|fonts\/[\w-]+\.woff2)$/.test(f)||!fs.existsSync(path.join(root,f)))return res.writeHead(404).end();
    res.setHeader('content-type',({'html':'text/html;charset=utf-8','js':'application/javascript','png':'image/png','woff2':'font/woff2','webmanifest':'application/manifest+json'})[f.split('.').pop()]);
    fs.createReadStream(path.join(root,f)).pipe(res)});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let browser;
  try{
    browser=apple?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome'});
    const url='http://127.0.0.1:'+server.address().port,errors=[];
    for(const width of [390,1440,320,440]){
      const ctx=await browser.newContext({viewport:{width,height:width>500?900:844},isMobile:width<500,hasTouch:width<500,
        timezoneId:'Europe/Moscow',colorScheme:width===440?'dark':'light',reducedMotion:'reduce'});
      const page=await ctx.newPage();page.setDefaultTimeout(6000);
      page.on('pageerror',e=>errors.push(String(e)));
      page.on('console',m=>{
        if(m.type()!=='error')return;
        if(m.text().includes('404')&&m.location().url.endsWith('/favicon.ico'))return;
        // A server-side disconnect is intentional here. WebKit logs the worker's
        // background refresh failure even when it serves the cached response.
        if(apple&&disconnected&&m.text()==='Failed to load resource: Connection terminated unexpectedly'){
          console.log('Expected test-server disconnect',m.location().url);return}
        errors.push(m.text().slice(0,200))
      });
      await page.clock.setFixedTime(new Date('2026-12-23T12:00:00+03:00'));
      await page.addInitScript(seed=>{if(!localStorage.getItem('expenses-v1'))localStorage.setItem('expenses-v1',JSON.stringify(seed))},sample());
      await page.goto(url);await page.waitForFunction(()=>state.ready);
      const click=s=>page.locator(s).click(),ev=s=>page.evaluate(s);
      await page.evaluate(()=>document.fonts.ready.then(()=>true));
      for(const tab of ['Ledger','Money','History','Debts','Stats']){
        await click('#tab'+tab);await page.locator('#view'+tab).waitFor();
        const over=await ev('document.getElementById("scroller").scrollWidth-innerWidth');
        assert.ok(over<3,tab+' '+width+' overflow '+over);
        if((width===390||width===1440||width===440)&&['Ledger','Stats'].includes(tab)){
          await page.waitForTimeout(360);
          const jpg=await page.screenshot({type:'jpeg',quality:68});
          fs.mkdirSync('shots',{recursive:true});fs.writeFileSync('shots/'+tab+width+'.jpg',jpg);
          if(process.env.REVIEW_PRINT_SHOTS==='1')console.log('DEMO_'+tab+width+' '+jpg.toString('base64'));
        }
      }
      for(const mode of ['day','week','year','month']){
        await click('[data-range="'+mode+'"]');assert.equal(await ev('rangeMode'),mode);
        await click('[data-point="0"]');assert.ok(await ev('!!document.querySelector(".readout").textContent'))}
      await click('[data-range="week"]');await page.fill('#rangeEnd','2026-12-03');
      assert.equal(await ev('spendingWindow("week").start'),'2026-11-27');
      await click('[data-range="month"]');
      await click('#sPrev');
      assert.deepEqual(await ev('capitalHistory(openAccounts()).at(-2)'),{end:'2026-11-30',net:76051.75,saved:13125.25});
      assert.equal(await ev('outlook().cash'),116744.07);
      assert.deepEqual(await ev('[spendingWindow("month").total,spendingWindow("month").avg,monthStats("2026-11").inc,monthStats("2026-11").broker,walletValue("piggy"),walletValue("broker"),walletValue("pocket"),debtLeft(state.debts[0])]'),[5003.5,166.78,80125.25,8000,5000,8125.25,1500,1500]);
      await click('#tabLedger');await click('#themeToggle');await click('#themeToggle');await click('#themeToggle');
      const count=await ev('state.items.length');await click('#repeatBuy');assert.equal(await ev('state.items.length'),count);
      await page.waitForTimeout(520); // pass the deliberate tap guard on an overlapping confirmation
      await click('#accGo');await page.waitForTimeout(350);
      assert.equal(await ev('state.items.length'),count+1,'confirm repeat '+width+': '+await ev('document.querySelector(".accwarn")?.textContent'));
      await page.reload();await page.waitForFunction(()=>state.ready);assert.equal(await ev('state.items.length'),count+1);
      if(width===1440){
        await page.locator('#recent [data-act]').first().click();
        await page.waitForTimeout(450);await click('#recent [data-open]');
        await page.fill('#itemEditHost [name=note]','Контрольная запись');
        await page.waitForTimeout(450);await click('#itemEditHost button[type=submit]');
        await click('#tabHistory');await click('#findOpen');await page.fill('#findQ','Контрольная');
        await page.waitForFunction(()=>document.querySelector('#findList').textContent.includes('Контрольная'));
        await click('#findClose');await click('#tabLedger');
      }
      await click('#quickTransfer');await page.waitForTimeout(520);await click('#xSwap');await click('#xCancel');
      await page.waitForTimeout(450);await click('#financePlan summary');await click('#goalEdit');
      await page.fill('#goalName','Поездка');await page.fill('#goalAmount','20000');await page.fill('#goalDate','2027-03-31');
      await click('#goalForm button[type=submit]');await page.waitForFunction(()=>state.settings.savingsGoal?.target===20000);
      assert.equal(await ev('walletValue("piggy")'),5000);
      assert.equal(await ev('normBackup(JSON.parse(localStorage.getItem("expenses-v1"))).settings.savingsGoal.target'),20000);
      assert.equal(await ev('evStep("2028-01-31",31)'),"2028-02-29");
      assert.equal(await ev('evStep("2026-12-31",31)'),"2027-01-31");
      assert.equal(await ev('sum([{amount:.1},{amount:.2}])'),.3);
      assert.equal(await ev('Number.isNaN(parseNum("3₽00"))'),true);
      assert.equal(await ev('overdraw({type:"out",amount:1500.01,acc:"pocket",date:iso(now),created:Date.now()}).after'),-.01);
      assert.equal(await page.evaluate(()=>[{from:'sber'},{from:'sber',to:'sber'},{type:'unknown'},{from:'sber',to:'pocket',amount:.001}].every(r=>{
        try{normBackup({app:'moi-rashody',version:1,items:[{date:'2026-01-01',type:'transfer',amount:5,...r}]});return false}catch{return true}})),true);
      const before=await ev('localStorage.getItem("expenses-v1")');
      assert.ok(await page.evaluate(()=>{const d=JSON.parse(localStorage.getItem('expenses-v1'));d.items.push(d.items[0]);try{normBackup(d);return false}catch{return true}}));
      assert.equal(await ev('localStorage.getItem("expenses-v1")'),before);
      await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
      // WebKit's protocol-level offline mode may abort navigation before consulting
      // the worker. Cut the HTTP connection at the test server for that engine.
      assert.ok(await page.evaluate(async()=>!!await caches.match(location.href)));
      disconnected=true;
      if(!apple)await ctx.setOffline(true);
      const response=await page.reload();await page.waitForFunction(()=>state.ready);
      assert.equal(response.status(),200);
      assert.ok(await page.locator('#tabLedger').isVisible());
      assert.equal(await ev('state.items.length'),count+1);assert.equal(await ev('state.settings.savingsGoal.target'),20000);
      await ctx.close();disconnected=false;console.log('OK layout, financial checks, reload, offline',width);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser?.close();server.close()}
}
if(require.main===module)review().catch(e=>{console.error(e);process.exitCode=1});
