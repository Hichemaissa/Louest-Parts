const {app,BrowserWindow,ipcMain,safeStorage,session}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process'),{fileURLToPath}=require('node:url'),{performance}=require('node:perf_hooks');
const {createLicense,TRIAL_MS,PRODUCT,redemptionWindow}=require('./license.cjs');
const testKeys=process.argv.includes('--lp-trial-smoke')?crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'}):null;
const smoke=process.argv.includes('--lp-trial-smoke');
const testDir=smoke?fs.mkdtempSync(path.join(os.tmpdir(),'lp-trial-test-')):null;
const appData=app.getPath('appData'),localData=process.env.LOCALAPPDATA||path.join(app.getPath('home'),'AppData','Local');
const userDataPath=smoke?path.join(testDir,'data'):path.join(appData,'Louest Parts Local Data');fs.mkdirSync(userDataPath,{recursive:true});app.setPath('userData',userDataPath);
const markerPaths=smoke?[path.join(testDir,'marker1.enc'),path.join(testDir,'marker2.enc')]:[path.join(appData,'LouestTech','LouestPartsLocal','license.enc'),path.join(localData,'LouestTech','LouestPartsLocal','license.enc')];
const page=path.resolve(__dirname,'index.html');let win,lic,offset=0;
const now=()=>Date.now()+offset;
function deviceCode(){
 if(smoke)return 'LPD-1234-5678-90AB-CDEF-1234-5678';
 const key=execFileSync('reg.exe',['query','HKLM\\SOFTWARE\\Microsoft\\Cryptography','/v','MachineGuid','/reg:64'],{encoding:'utf8',windowsHide:true,timeout:5000});
 const m=key.match(/MachineGuid\s+REG_SZ\s+([0-9a-f-]{36})/i);if(!m)throw Error('Identifiant Windows indisponible.');
 return 'LPD-'+crypto.createHash('sha256').update('louest-parts-windows-local:'+m[1].toLowerCase()).digest('hex').slice(0,24).toUpperCase().match(/.{4}/g).join('-');
}
function checkSender(event){const frame=event.senderFrame;if(!frame||frame.parent||!win||event.sender!==win.webContents)throw Error('Unauthorized');let actual;try{actual=path.resolve(fileURLToPath(frame.url))}catch{throw Error('Unauthorized')}if(actual.toLowerCase()!==page.toLowerCase())throw Error('Unauthorized')}
function readEnc(file){try{if(!safeStorage.isEncryptionAvailable())throw Error('Chiffrement Windows indisponible');return JSON.parse(safeStorage.decryptString(fs.readFileSync(file)))}catch(e){if(e.code==='ENOENT')return null;throw e}}
function writeEnc(file,value){if(!safeStorage.isEncryptionAvailable())throw Error('Chiffrement Windows indisponible');const str=JSON.stringify(value);if(Buffer.byteLength(str)>50*1024*1024)throw Error('Limite de stockage');const tmp=file+'.tmp-'+process.pid;fs.mkdirSync(path.dirname(file),{recursive:true});try{const fd=fs.openSync(tmp,'w',0o600);try{fs.writeFileSync(fd,safeStorage.encryptString(str));fs.fsyncSync(fd)}finally{fs.closeSync(fd)}fs.renameSync(tmp,file)}catch(e){try{fs.unlinkSync(tmp)}catch{}throw e}}
const dataFile=()=>path.join(app.getPath('userData'),'stock-trial.enc');
const empty=()=>({parts:[],sales:[],quotes:[]});
function read(){const v=readEnc(dataFile())||empty();if(!Array.isArray(v.parts)||!Array.isArray(v.sales)||!Array.isArray(v.quotes))throw Error('Données locales illisibles.');return v}
function commit(expected,parts,sale){
 lic.assertWritable();const current=read();if(JSON.stringify(current.parts)!==JSON.stringify(expected))throw Error('stale');
 if(!Array.isArray(parts))throw Error('Invalid stock');
 let sales=current.sales;
 if(Array.isArray(sale)){const records=new Map(sales.map(s=>[s.id,s]));for(const s of sale){if(records.has(s.id)&&JSON.stringify(records.get(s.id))!==JSON.stringify(s))throw Error('Conflit de vente');records.set(s.id,s)}sales=[...records.values()].sort((a,b)=>b.time-a.time)}else if(sale)sales=[sale,...sales];
 const next={...current,parts,sales};writeEnc(dataFile(),next);return next;
}
function register(){
 ipcMain.handle('lp:trial:status',e=>{checkSender(e);return lic.status()});
 ipcMain.handle('lp:trial:activate',(e,token)=>{checkSender(e);return lic.activate(token)});
 ipcMain.handle('lp:trial:read',e=>{checkSender(e);return read()});
 ipcMain.handle('lp:trial:commit',(e,expected,parts,sale)=>{checkSender(e);return commit(expected,parts,sale)});
 ipcMain.on('lp:trial:quotes:read',e=>{try{checkSender(e);e.returnValue={ok:true,quotes:read().quotes}}catch(err){e.returnValue={ok:false,error:err.message}}});
 ipcMain.on('lp:trial:quotes:write',(e,quotes)=>{try{checkSender(e);lic.assertWritable();if(!Array.isArray(quotes))throw Error('Devis invalides');writeEnc(dataFile(),{...read(),quotes});e.returnValue={ok:true}}catch(err){e.returnValue={ok:false,error:err.message}}});
}
async function ready(){for(let i=0;i<60;i++){if(await win.webContents.executeJavaScript('typeof ready!=="undefined" && ready',true).catch(()=>false))return;await new Promise(r=>setTimeout(r,250))}throw Error('UI startup failed')}
async function smokeTest(){
 await ready();
 if(lic.status().active)throw Error('New installation not locked');
 const issuedAt=now(),durationMs=10*60*1000,payload=Buffer.from(JSON.stringify({v:1,product:PRODUCT,device:deviceCode(),type:'timed',issuedAt,durationMs,redeemBefore:issuedAt+redemptionWindow(durationMs)}));const token='LP1.'+payload.toString('base64url')+'.'+crypto.sign('sha256',payload,{key:testKeys.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url');lic.activate(token);
 await win.webContents.executeJavaScript(`(async()=>{if(!(await trialBridge.status()).active)throw Error('Trial inactive');const row=['Écran test','LP-TRIAL-QA',1,'Test A36',3200,1200,2,1,[[Date.now(),2,'QA']],null];if(!await save([row]))throw Error('Save failed');const sale=makeSale(mine,{0:1},'QA',0,0,Date.now(),'SALE-QA');if(!await save(sale.next,sale.sale))throw Error('Sale failed');quoteWrite([{id:'D-QA',date:'30/12/2026',name:'QA',rows:[['Écran test','LP-TRIAL-QA',1,3200]],sub:'3200 DA',total:'3200 DA',labor:'0',discount:'0'}]);})()`,true);
 const before=lic.status(true);if(before.remaining>600000||before.remaining<540000)throw Error('Incorrect duration');
 await win.loadFile(page);await ready();
 if(read().parts[0][6]!==1||read().sales.length!==1||read().quotes.length!==1)throw Error('Persistence failed');
 if(lic.status().expiresAt!==before.expiresAt)throw Error('Trial reset on reload');
 offset=600000+1000;const end=lic.status(true);if(end.active)throw Error('Trial still active');
 const locked=await win.webContents.executeJavaScript(`(async()=>{let blocked=false;try{await trialBridge.commit(mine,[],null)}catch{blocked=true}let quoteBlocked=false;try{quoteWrite([])}catch{quoteBlocked=true}return blocked&&quoteBlocked&&(await trialBridge.read()).parts.length===1&&quoteRead().length===1})()`,true);
 if(!locked)throw Error('Trial expiry did not block writes or preserve data');
 console.log('TRIAL WINDOWS SMOKE PASSED: initially locked, 10 minute activation, restart, protected stock and quotes, expiry gates and preserved data');app.exit(0);
}
if(!app.requestSingleInstanceLock()){app.quit()}else app.whenReady().then(async()=>{
 const device=deviceCode();lic=createLicense({device,readAll:()=>markerPaths.map(readEnc),writeAll:v=>markerPaths.forEach(f=>writeEnc(f,v)),now,monotonic:()=>performance.now(),...(testKeys?{publicKey:testKeys.publicKey}:{})});
 register();session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},(_details,cb)=>cb({cancel:true}));
 win=new BrowserWindow({width:1280,height:850,show:!smoke,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,devTools:false,preload:path.join(__dirname,'preload.cjs')}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',(e,url)=>{try{if(path.resolve(fileURLToPath(url))===page)return}catch{}e.preventDefault()});
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
 const timer=setInterval(()=>lic.status(),1000);timer.unref();app.on('before-quit',()=>{clearInterval(timer);lic.status(true)});
 if(smoke){const timeout=setTimeout(()=>{console.error('TRIAL SMOKE TIMEOUT');app.exit(1)},45000);try{await win.loadFile(page);await smokeTest()}catch(e){console.error(e);app.exit(1)}finally{clearTimeout(timeout)}}else await win.loadFile(page);
}).catch(e=>{console.error(e);app.exit(1)});
app.on('window-all-closed',()=>app.quit());
