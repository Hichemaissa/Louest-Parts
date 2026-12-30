const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const files=new Set(['index.html','phones.js','parts-worker.js','parts.webmanifest','lp-192.png','lp-512.png']);
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.replace(/^\//,'')||'index.html';
 if(!files.has(name)||!fs.existsSync(path.join(root,name))){res.writeHead(404).end();return}
 const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json'};
 res.writeHead(200,{'Content-Type':types[path.extname(name)]||'application/octet-stream'});res.end(fs.readFileSync(path.join(root,name)));
});
function within(report){assert(report.width<=report.viewport+1,report.name+' overflows: '+JSON.stringify(report));for(const item of report.outside)throw Error(report.name+' outside screen: '+JSON.stringify(item));}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 for(const [width,height] of [[320,640],[360,740],[375,667],[390,844],[412,915],[480,854],[600,960],[768,1024],[844,390],[1024,768],[1440,900]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<768,deviceScaleFactor:1,hasTouch:width<768,serviceWorkers:'block'});
  const page=await context.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));
  page.on('dialog',d=>d.dismiss());
  await page.goto(url);await page.locator('#lpConnect').waitFor({state:'visible'});await page.waitForFunction(()=>ready===true);
  const report=async(name,selectors)=>within(await page.evaluate(({name,selectors})=>({name,viewport:innerWidth,width:document.documentElement.scrollWidth,outside:[...document.querySelectorAll(selectors)].filter(e=>e.getClientRects().length).map(e=>{const b=e.getBoundingClientRect();return {label:e.id||e.textContent.trim().slice(0,40),left:b.left,right:b.right}}).filter(x=>x.left<-.5||x.right>innerWidth+.5)}),{name:width+' '+name,selectors}));
  await report('dashboard','header nav button,.workspaceNav button,#lpBar button,#dashboardGrid>*,.dashboardHeading>button');
  await page.locator('button[data-view="stock"]').click();await report('stock','.stocknav button,#sort,#results,#catalogWorkspace>.tools button');
  await page.locator('header nav button.primary').click();await page.locator('#modal').waitFor({state:'visible'});await report('editor','#modal,#modal input,#modal select,#modal button');
  await page.locator('#modal button').first().click();
  await page.locator('button[data-view="sale"]').click();await report('sale','#quote,#quote button,#mobileBasketShortcut,#results');
  await page.locator('button[data-view="history"]').click();await report('history','#salesDialog,.salesFilters input,.salesActions button,.salesKPIs>div');
  assert.equal(await page.locator('.workspaceNav button').count(),4,'Four navigation sections');assert.equal(await page.locator('#deviceNav,#devicePanel,#findDevice,#coverage,#reviewList').count(),0,'Compatibility UI removed');
  await page.locator('button[data-view="dashboard"]').click();await report('restocking and barcode','#restockList,.deskSearch button,.deskGrid section');
  assert.equal(errs.length,0,errs.join('; '));
  await context.close();console.log('PASS viewport '+width+'×'+height);
 }
 // Simulate a notched browser; native Capacitor uses its own WebView margins instead.
 const c=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const p=await c.newPage();await p.goto(url);await p.addStyleTag({content:':root{--lp-safe-top:32px!important;--lp-safe-bottom:28px!important}'});
 await p.locator('button[data-view="sale"]').click();const safe=await p.evaluate(()=>({header:document.querySelector('header').getBoundingClientRect().top,bottom:innerHeight-document.querySelector('#mobileBasketShortcut').getBoundingClientRect().bottom}));
 assert(safe.header>=32&&safe.bottom>=38,JSON.stringify(safe));await c.close();
 const nc=await browser.newContext({viewport:{width:390,height:844},isMobile:true,serviceWorkers:'block'});
 await nc.addInitScript(()=>{window.Capacitor={isNativePlatform:()=>true}});
 const np=await nc.newPage();await np.goto(url);assert(await np.locator('html.lp-native').count());assert.equal(await np.getByRole('button',{name:'Installer',exact:true}).count(),0);await nc.close();
 console.log('RESPONSIVE QA PASSED: mobile, tablet, desktop, safe areas and native install control');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
