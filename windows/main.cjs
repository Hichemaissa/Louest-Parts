const {app,BrowserWindow,ipcMain}=require('electron');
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
function register(){
 ipcMain.handle('lp:storage:read',event=>{checkSender(event);return read()});
 ipcMain.handle('lp:storage:init',(event,snapshot)=>{checkSender(event);return read()??persist(check(snapshot))});
 ipcMain.handle('lp:storage:commit',(event,expected,parts,sale)=>{
  checkSender(event);const current=read();
  if(!current||JSON.stringify(current.parts)!==JSON.stringify(expected))throw Error('stale');
  if(!Array.isArray(parts))throw Error('Invalid stock');
  return persist({parts,sales:sale?[sale,...current.sales]:current.sales});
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
 })()`,true);
 await win.loadFile(page);await waitReady();
 const ok=await win.webContents.executeJavaScript('desktopLocal && mine.length===1 && mine[0][1]==="LP-SMOKE-ONLY" && mine[0][6]===1 && sales.length===1 && sales[0].total===3200',true);
 if(!ok)throw Error('Stock or sale not restored after reload');
 console.log('WINDOWS STORAGE SMOKE PASSED: add, sale, stock decrement, reload');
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
