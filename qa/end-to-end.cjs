const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),files=new Set(['index.html','phones.js','parts-worker.js','parts.webmanifest','lp-192.png','lp-512.png']);
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(!files.has(name)||!fs.existsSync(path.join(root,name)))return res.writeHead(404).end();const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json'};res.writeHead(200,{'Content-Type':types[path.extname(name)]||'application/octet-stream'});res.end(fs.readFileSync(path.join(root,name)))});
const api='https://jfyisxycvmzofbqxjjrg.supabase.co',ids=['10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002'],state=new Map(),logs=[];
const json=(route,status,data)=>route.fulfill({status,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET, POST, PATCH, OPTIONS','access-control-allow-headers':'*','content-type':'application/json'},body:JSON.stringify(data)});
const session=idx=>({access_token:'QA-ACCESS-'+idx,refresh_token:'QA-REFRESH-'+idx,expires_at:Math.floor(Date.now()/1000)+3600,user:{id:ids[idx],email:'qa'+idx+'@example.invalid'}});
async function mock(route){
 const q=route.request(),u=new URL(q.url()),method=q.method();
 if(method==='OPTIONS')return json(route,200,{});
 let body;try{body=q.postDataJSON()}catch{}
 if(u.pathname.includes('/auth/v1/token')){const idx=body?.email?Number(body.email.match(/qa(\d)/)?.[1]):Number(body?.refresh_token?.slice(-1));if(![0,1].includes(idx))return json(route,400,{error_code:'invalid_credentials'});return json(route,200,session(idx))}
 const idx=Number(q.headers().authorization?.slice(-1));if(![0,1].includes(idx))return json(route,401,{error_code:'invalid_token'});
 if(u.pathname.includes('/auth/v1/logout'))return json(route,200,{});
 if(u.pathname==='/auth/v1/user')return json(route,200,session(idx).user);
 if(!u.pathname.endsWith('lp_phone_inventory'))return json(route,404,{});
 const row=state.get(idx);
 if(method==='GET')return json(route,200,row?[row]:[]);
 if(method==='POST'&&row)return json(route,409,{});
 if(method==='PATCH'&&Number(u.searchParams.get('revision')?.slice(3))!==row?.revision)return json(route,200,[]);
 const next={parts:structuredClone(body.parts),sales:structuredClone(body.sales),quotes:structuredClone(body.quotes||row?.quotes||[]),revision:(row?.revision||0)+1};state.set(idx,next);return json(route,200,[next])
}
let browser,url;
async function context(cloud=false,viewport={width:390,height:844}){
 const c=await browser.newContext({viewport,isMobile:viewport.width<768,hasTouch:viewport.width<768,acceptDownloads:true,serviceWorkers:'block'});
 if(cloud)await c.route(api+'/**',mock);
 const p=await c.newPage();p.messages=[];p.errors=[];p.rejectShortage=false;
 p.on('pageerror',e=>p.errors.push(e.message));
 p.on('dialog',async d=>{p.messages.push(d.message());if(d.type()==='confirm'&&!p.rejectShortage)await d.accept();else await d.dismiss()});
 await p.goto(url);await p.waitForFunction(()=>ready===true);return {c,p}
}
const snapshot=p=>p.evaluate(()=>({parts:structuredClone(mine),sales:structuredClone(sales),cloud:Boolean(lpSession),pending:Boolean(lpState?.pending),conflict:lpState?.conflict||null,quotes:quoteRead()}));
const view=async(p,view)=>{await p.waitForFunction(()=>!busy);await p.locator('button[data-view="'+view+'"]').click();await p.waitForFunction(()=>!busy);};
const row=(p,ref)=>p.locator('#results .row').filter({hasText:ref});
async function add(p,{ref,name='Écran de test',model='Samsung Galaxy A36 5G',qty=5,price=3000,buy=1800,threshold=2,category='1',known=false}){
 await view(p,'stock');await p.locator('header nav button.primary').click();
 await p.locator('#category').selectOption(category);await p.locator('#code').fill(ref);
 if(known){await p.locator('#phoneWarning').waitFor({state:'visible'});assert((await p.locator('#phoneWarning').innerText()).includes('Caméras'));await p.locator('#applyPhoneRef').click();assert.equal(await p.locator('#category').inputValue(),'5');assert((await p.locator('#models').inputValue()).includes('A36'))}
 else {await p.locator('#part').fill(name);await p.locator('#models').fill(model)}
 await p.locator('#buy').fill(String(buy));await p.locator('#cost').fill(String(price));await p.locator('#initial').fill(String(qty));await p.locator('#threshold').fill(String(threshold));
 await p.locator('#editor').getByRole('button',{name:'Enregistrer',exact:true}).click();
 await p.locator('#modal').waitFor({state:'hidden'});await row(p,ref).waitFor({state:'visible'});
}
async function movement(p,ref,delta){
 await view(p,'stock');await row(p,ref).getByRole('button',{name:delta>0?/Entrée \(achat\)/:'Sortie',exact:delta<0}).click();
 await p.locator('#units').fill(String(Math.abs(delta)));await p.locator('#reason').fill('Mouvement QA');
 await p.locator('#moveForm button.primary').click();await p.locator('#movement').waitFor({state:'hidden'});
}
async function select(p,ref,count=1){
 await view(p,'sale');for(let i=0;i<count;i++)await row(p,ref).locator('button.add').click()
}
async function login(p,idx=0){
 await p.locator('#lpConnect').click();await p.locator('#lpEmail').fill('qa'+idx+'@example.invalid');await p.locator('#lpPass').fill('QA-test-password-only');
 await p.locator('#lpForm button.primary').click();await p.locator('#lpLogin').waitFor({state:'hidden'});await p.waitForFunction(()=>ready&&lpSession&&lpState);
}
async function checkout(p){await p.locator('#checkout').click();await p.waitForFunction(()=>!busy&&!$('checkout').disabled);await p.waitForFunction(()=>$('qty').textContent==='0')}
const qty=(s,ref)=>s.parts.find(p=>p[1]===ref)?.[6];
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));url='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  const {c,p}=await context();
  await add(p,{ref:'LP-QA-SCREEN'});await add(p,{ref:'GH96-19121A',category:'3',known:true,qty:2,price:4000,buy:2500,threshold:1});
  let st=await snapshot(p);assert.equal(qty(st,'LP-QA-SCREEN'),5);assert.equal(qty(st,'GH96-19121A'),2);assert.deepEqual(st.parts.find(x=>x[1]==='GH96-19121A')[10].checked,[]);
  await movement(p,'LP-QA-SCREEN',2);await movement(p,'LP-QA-SCREEN',-1);assert.equal(qty(await snapshot(p),'LP-QA-SCREEN'),6);console.log('PASS catalogue, technical reference validation, stock entry and output');
  await select(p,'LP-QA-SCREEN',2);await select(p,'GH96-19121A',1);
  await p.locator('#client').fill('Client QA');await p.locator('#labor').fill('1000');await p.locator('#discount').fill('500');
  assert((await p.locator('#sum').innerText()).replace(/\D/g,'').startsWith('10500'));
  await p.locator('#archive').click();await p.locator('#receipt').waitFor({state:'visible'});assert.equal((await snapshot(p)).quotes.length,1);
  assert.equal(qty(await snapshot(p),'LP-QA-SCREEN'),6);await p.locator('#receipt button').first().click();
  await checkout(p);st=await snapshot(p);assert.equal(qty(st,'LP-QA-SCREEN'),4);assert.equal(qty(st,'GH96-19121A'),1);assert.equal(st.sales.length,1);assert.equal(st.sales[0].total,10500);assert.equal(st.sales[0].subtotal-st.sales[0].discount-st.sales[0].purchase,3400);
  await view(p,'history');await p.locator('#salesSearch').fill('Client QA');assert((await p.locator('#salesRows').innerText()).includes('Client QA'));
  await p.locator('#salesRows button').first().click();assert((await p.locator('.salesDetail:not([hidden])').innerText()).includes('LP-QA-SCREEN'));
  const csvP=p.waitForEvent('download');await p.locator('#exportSales').click();const csv=await csvP;assert(fs.readFileSync(await csv.path(),'utf8').includes('Client QA'));
  await p.reload();await p.waitForFunction(()=>ready);assert.equal((await snapshot(p)).sales.length,1);console.log('PASS quote, sale total/discount/labor/margin, history, details, CSV and restart');
  await select(p,'LP-QA-SCREEN',5);p.rejectShortage=true;await p.locator('#checkout').click();await p.waitForFunction(()=>!$('checkout').disabled);p.rejectShortage=false;assert(p.messages.some(x=>x.includes('Stock insuffisant')));assert.equal((await snapshot(p)).sales.length,1);assert.equal(qty(await snapshot(p),'LP-QA-SCREEN'),4);
  await p.locator('#clear').click();await select(p,'LP-QA-SCREEN',1);await p.locator('#discount').fill('999999');assert(await p.locator('#printbtn').isDisabled());await p.locator('#clear').click();
  await view(p,'stock');await p.locator('#q').fill('LP-QA-SCREEN');assert.equal(await p.locator('#results .row').count(),1);await p.locator('#q').fill('');
  console.log('PASS oversell rejection, invalid discount, catalogue search');
  const backupP=p.waitForEvent('download');await p.locator('#backup').click();const backup=await backupP;const backupPath=await backup.path();const record=JSON.parse(fs.readFileSync(backupPath,'utf8'));assert.equal(record.parts.length,2);assert.equal(record.sales.length,1);assert.equal(record.quotes.length,1);
  const restored=await context();await view(restored.p,'stock');await restored.p.locator('#file').setInputFiles(backupPath);await restored.p.waitForFunction(()=>mine.length===2&&sales.length===1&&quoteRead().length===1);
  await restored.p.locator('#file').setInputFiles(backupPath);await restored.p.waitForFunction(()=>!busy);assert.equal((await snapshot(restored.p)).sales.length,1);assert.equal((await snapshot(restored.p)).quotes.length,1);assert.equal(qty(await snapshot(restored.p),'LP-QA-SCREEN'),4);
  assert.equal(p.errors.length,0,p.errors.join(';'));assert.equal(restored.p.errors.length,0,restored.p.errors.join(';'));await restored.c.close();await c.close();
  console.log('PASS full backup restore and idempotency');
  const A=await context(true),B=await context(true),C=await context(true);
  await login(A.p,0);await add(A.p,{ref:'CLOUD-QA-1',qty:3});assert.equal(state.get(0).parts[0][6],3);await A.p.locator('#lpSyncBadge.sync-ok').waitFor();assert((await A.p.locator('#lpSyncDetail').innerText()).includes('1 référence(s)'));
  await login(B.p,0);assert.equal(qty(await snapshot(B.p),'CLOUD-QA-1'),3);
  await login(C.p,1);assert.equal((await snapshot(C.p)).parts.length,0);
  await A.c.setOffline(true);await select(A.p,'CLOUD-QA-1');await A.p.locator('#client').fill('Devis Cloud QA');await A.p.locator('#archive').click();await A.p.locator('#receipt').waitFor({state:'visible'});assert.equal((await snapshot(A.p)).quotes.length,1);assert((await snapshot(A.p)).pending);await A.p.locator('#receipt button').first().click();await A.p.locator('#clear').click();
  await A.c.setOffline(false);await A.p.waitForFunction(()=>lpState&&!lpState.pending);assert.equal(state.get(0).quotes.filter(q=>!q.deleted).length,1);
  await B.p.locator('#lpConnect').click();await B.p.waitForFunction(()=>quoteRead().length===1);
  assert.equal((await snapshot(C.p)).quotes.length,0);await B.p.evaluate(async()=>{await quoteWrite([])});await B.p.waitForFunction(()=>!lpState.pending);assert.equal(state.get(0).quotes[0].deleted,true);
  await A.p.locator('#lpConnect').click();await A.p.waitForFunction(()=>quoteRead().length===0);console.log('PASS cloud quote offline, sync across devices, deletion, and account isolation');await C.p.locator('#lpSyncBadge.sync-local').waitFor();
  await A.c.setOffline(true);await select(A.p,'CLOUD-QA-1');await checkout(A.p);assert((await snapshot(A.p)).pending);await A.p.locator('#lpSyncBadge.sync-wait').waitFor();assert.equal(state.get(0).parts[0][6],3);
  await A.c.setOffline(false);await A.p.waitForFunction(()=>lpState&&!lpState.pending,{},{timeout:25000});assert.equal(state.get(0).parts[0][6],2);assert.equal(state.get(0).sales.length,1);await A.p.locator('#lpSyncBadge.sync-ok').waitFor();
  await B.p.locator('#lpConnect').click();await B.p.waitForFunction(()=>mine[0]?.[6]===2);assert.equal((await snapshot(B.p)).sales.length,1);
  await A.p.reload();await A.p.waitForFunction(()=>ready&&lpSession&&lpState);assert.equal(qty(await snapshot(A.p),'CLOUD-QA-1'),2);
  console.log('PASS simulated cloud login, two devices, isolated account, offline queue, reconnect and session reload');
  await A.c.setOffline(true);await select(A.p,'CLOUD-QA-1');await checkout(A.p);
  await select(B.p,'CLOUD-QA-1',2);await checkout(B.p);assert.equal(state.get(0).parts[0][6],0);
  await A.c.setOffline(false);await A.p.waitForFunction(()=>lpState?.conflict,{},{timeout:25000});await A.p.locator('#lpSyncBadge.sync-error').waitFor();
  assert.equal(state.get(0).sales.length,2);assert((await snapshot(A.p)).pending);assert.equal((await snapshot(C.p)).sales.length,0);
  const D=await context(true);
  await add(D.p,{ref:'LOCAL-NEW-QA',qty:4});await add(D.p,{ref:'CLOUD-QA-1',qty:9,price:4200,buy:2100});await select(D.p,'LOCAL-NEW-QA');await checkout(D.p);
  await login(D.p,0);await D.p.waitForFunction(()=>mine.some(p=>p[1]==='LOCAL-NEW-QA')&&!lpState.pending);assert(D.p.messages.some(x=>x.includes('Importer 1 référence(s) manquante(s)')),'Automatic transfer offer');
  assert.equal(qty(await snapshot(D.p),'LOCAL-NEW-QA'),3);assert.equal(qty(await snapshot(D.p),'CLOUD-QA-1'),0);assert.equal(state.get(0).sales.length,3);
  await D.p.locator('#lpPriceDialog').waitFor({state:'visible'});await D.p.locator('#lpPriceRows input').first().check();await D.p.locator('#lpPriceApply').click();await D.p.waitForFunction(()=>mine.find(p=>p[1]==='CLOUD-QA-1')?.[4]===4200&&!lpState.pending);
  const priced=state.get(0).parts.find(p=>p[1]==='CLOUD-QA-1');assert.equal(priced[4],4200);assert.equal(priced[5],2100);assert.equal(priced[6],0);assert.equal(state.get(0).sales.length,3);
  console.log('PASS local historic sales and selected price transfer with cloud stock unchanged');
  await D.p.locator('#lpLocalImport').click();await D.p.waitForFunction(()=>!busy);assert.equal(state.get(0).parts.length,2);assert.equal(state.get(0).sales.length,3);
  console.log('PASS local-to-existing-cloud transfer, no duplicate references or stock overwrite');
  for(const x of [A,B,C,D]){assert.equal(x.p.errors.length,0,x.p.errors.join(';'));await x.c.close()}
  console.log('PASS conflicting offline sale retained without overwriting cloud or overselling');
  console.log('E2E PASSED: all local UI and simulated cloud workflows; no real accounts or inventory touched');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
