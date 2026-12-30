const {app,BrowserWindow,ipcMain,safeStorage}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {fileURLToPath}=require('node:url');
const smoke=process.argv.includes('--lp-smoke');
if(smoke)app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'louest-parts-test-')));
const page=path.resolve(__dirname,'index.html');
let win;
function checkSender(event){
 const frame=event.senderFrame;
 if(!frame||frame.parent||!win||event.sender!==win.webContents)throw Error('Unauthorized');
 let actual;try{actual=path.resolve(fileURLToPath(frame.url))}catch{throw Error('Unauthorized')}
 if(process.platform==='win32'?actual.toLowerCase()!==page.toLowerCase():actual!==page)throw Error('Unauthorized');
}
const dataFile=()=>path.join(app.getPath('userData'),'louest-parts-stock-v1.json');
function check(snapshot){
 if(!snapshot||!Array.isArray(snapshot.parts)||!Array.isArray(snapshot.sales))throw Error('Invalid storage data');
 return snapshot;
}
function read(){
 try{return check(JSON.parse(fs.readFileSync(dataFile(),'utf8')))}
 catch(e){if(e.code==='ENOENT')return null;throw Error('Stock local illisible. Les données existantes sont conservées.')}
}
function persist(snapshot){
 check(snapshot);const data=JSON.stringify(snapshot);
 if(Buffer.byteLength(data)>50*1024*1024)throw Error('Storage limit');
 const file=dataFile(),tmp=file+'.tmp-'+process.pid;
 fs.mkdirSync(path.dirname(file),{recursive:true});
 const fd=fs.openSync(tmp,'w',0o600);
 try{fs.writeFileSync(fd,data,'utf8');fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 try{if(fs.existsSync(file))fs.copyFileSync(file,file+'.bak');fs.renameSync(tmp,file)}
 catch(e){try{fs.unlinkSync(tmp)}catch{}throw e;}
 return snapshot;
}
const sessionFile=()=>path.join(app.getPath('userData'),'louest-cloud-session.enc');
function readSession(){
 let data;try{data=fs.readFileSync(sessionFile())}catch(e){if(e.code==='ENOENT')return null;throw e;}
 if(!safeStorage.isEncryptionAvailable())throw Error('Windows encryption unavailable');
 const token=safeStorage.decryptString(data);
 if(!token||token.length>16384)throw Error('Invalid encrypted session');
 return token;
}
function writeSession(token){
 const file=sessionFile();
 if(token==null){try{fs.unlinkSync(file)}catch(e){if(e.code!=='ENOENT')throw e;}return true;}
 if(typeof token!=='string'||!token||token.length>16384||!safeStorage.isEncryptionAvailable())throw Error('Windows encryption unavailable');
 const tmp=file+'.tmp-'+process.pid;
 fs.mkdirSync(path.dirname(file),{recursive:true});
 try{
  const fd=fs.openSync(tmp,'w',0o600);try{fs.writeFileSync(fd,safeStorage.encryptString(token));fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
  fs.renameSync(tmp,file);return true;
 }catch(e){try{fs.unlinkSync(tmp)}catch{}throw e;}
}
function accountFile(owner){
 if(typeof owner!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(owner))throw Error('Invalid account');
 return path.join(app.getPath('userData'),'cloud-'+owner+'.enc');
}
function cloudRead(owner){
 try{if(!safeStorage.isEncryptionAvailable())throw Error('Windows encryption unavailable');return JSON.parse(safeStorage.decryptString(fs.readFileSync(accountFile(owner))))}
 catch(e){if(e.code==='ENOENT')return null;throw e}
}
function cloudPut(owner,stamp,value){
 const current=cloudRead(owner);if((current?.stamp||null)!==stamp)throw Error('stale');
 if(!value||typeof value.stamp!=='string'||!value.base||!value.current)throw Error('Invalid journal');
 const payload=JSON.stringify(value);if(Buffer.byteLength(payload)>50*1024*1024)throw Error('Storage limit');
 const file=accountFile(owner),tmp=file+'.tmp-'+process.pid;
 fs.mkdirSync(path.dirname(file),{recursive:true});
 try{const fd=fs.openSync(tmp,'w',0o600);try{fs.writeFileSync(fd,safeStorage.encryptString(payload));fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 fs.renameSync(tmp,file);return value}catch(e){try{fs.unlinkSync(tmp)}catch{}throw e}
}
function register(){
 ipcMain.handle('lp:cloud:read',(event,owner)=>{checkSender(event);return cloudRead(owner)});
 ipcMain.handle('lp:cloud:put',(event,owner,stamp,value)=>{checkSender(event);return cloudPut(owner,stamp,value)});
 ipcMain.handle('lp:session:load',event=>{checkSender(event);return readSession()});
 ipcMain.handle('lp:session:save',(event,token)=>{checkSender(event);return writeSession(token)});
 ipcMain.handle('lp:storage:read',event=>{checkSender(event);return read()});
 ipcMain.handle('lp:storage:init',(event,snapshot)=>{checkSender(event);return read()??persist(check(snapshot))});
 ipcMain.handle('lp:storage:commit',(event,expected,parts,sale)=>{
  checkSender(event);const current=read();
  if(!current||JSON.stringify(current.parts)!==JSON.stringify(expected))throw Error('stale');
  if(!Array.isArray(parts))throw Error('Invalid stock');
  let sales=current.sales;
  if(Array.isArray(sale)){const map=new Map(sales.map(x=>[x.id,x]));for(const x of sale){if(map.has(x.id)&&JSON.stringify(map.get(x.id))!==JSON.stringify(x))throw Error('Conflicting sale');map.set(x.id,x)}sales=[...map.values()].sort((a,b)=>b.time-a.time)}
  else if(sale)sales=[sale,...sales];
  return persist({parts,sales});
 });
}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function waitReady(){
 for(let i=0;i<70;i++){
  if(await win.webContents.executeJavaScript('typeof ready !== "undefined" && ready',true).catch(()=>false))return;
  await pause(250);
 }
 throw Error('Renderer stock did not become ready');
}
async function smokeTest(){
 await waitReady();
 await win.webContents.executeJavaScript(`(async()=>{
   if(!desktopLocal)throw Error('Native storage fallback not active');
   openView('stock');edit();
   if(!$('modal').open)throw Error('Add part dialog failed');
   $('modal').close();
   const now=Date.now(),row=['Test écran','LP-SMOKE-ONLY',1,'Test Phone',3200,1800,2,1,[[now,2,'TEST']],null];
   if(!await save([row]))throw Error('Cannot save part');
   const res=makeSale(mine,{0:1},'TEST',0,0,now,'LP-SMOKE-SALE');
   if(!await save(res.next,res.sale))throw Error('Cannot save sale');
   if(mine[0][6]!==1||sales[0].total!==3200)throw Error('Incorrect stock/sales');
   await lpRemember({refresh_token:'LP-SMOKE-SESSION',access_token:'TEST',expires_at:Math.floor(Date.now()/1000)+3600,user:{email:'test@example.invalid'}});
   if(await desktopBridge.sessionLoad()!=='LP-SMOKE-SESSION')throw Error('Encrypted session could not be saved');
   sessionStorage.removeItem(lpSlot);sessionStorage.removeItem(lpSlot+'.cache');
 })()`,true);
 await win.loadFile(page);await waitReady();
 const ok=await win.webContents.executeJavaScript('desktopLocal && mine.length===1 && mine[0][1]==="LP-SMOKE-ONLY" && mine[0][6]===1 && sales.length===1 && sales[0].total===3200',true);
 if(!ok)throw Error('Stock or sale not restored after reload');
 const sessionOk=await win.webContents.executeJavaScript(`(async()=>{if(await desktopBridge.sessionLoad()!=='LP-SMOKE-SESSION')return false;await lpRemember(null);return (await desktopBridge.sessionLoad())===null})()`,true);
 if(!sessionOk)throw Error('Encrypted session was not restored or cleared');
 if(fs.existsSync(sessionFile()))throw Error('Session remained after explicit logout');
 console.log('WINDOWS STORAGE SMOKE PASSED: add, sale, stock decrement, reload, encrypted cloud session and logout');
 app.exit(0);
}
app.whenReady().then(async()=>{
 register();
 win=new BrowserWindow({width:1280,height:850,show:!smoke,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,preload:path.join(__dirname,'preload.cjs'),additionalArguments:smoke?['--lp-storage-smoke']:[]}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',(event,url)=>{try{if(path.resolve(fileURLToPath(url))===page)return}catch{}event.preventDefault()});
 if(smoke){
  win.webContents.on('console-message',(_e,level,msg)=>{if(level>=2)console.log('Renderer:',msg)});
  const timeout=setTimeout(()=>{console.error('SMOKE TIMEOUT');app.exit(1)},45000);
  try{await win.loadFile(page);await smokeTest()}catch(e){console.error(e);app.exit(1)}finally{clearTimeout(timeout)}
 }else await win.loadFile(page);
}).catch(e=>{console.error(e);app.exit(1)});
app.on('window-all-closed',()=>app.quit());
