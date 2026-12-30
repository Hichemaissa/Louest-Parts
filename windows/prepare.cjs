const fs=require('node:fs');
const path=require('node:path');
const file=path.resolve(process.argv[2]||'desktop/phones.js');
let src=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
function patch(needle,replacement){if(!src.includes(needle))throw Error('Windows patch anchor missing: '+needle.slice(0,100));src=src.replace(needle,replacement);}
patch('function storage(write,sale){\n if(lpSession)return write?lpWrite(write,sale):lpRead()',`let desktopLocal=false;
const desktopBridge=window.lpDesktopStorage;
function storage(write,sale){
 if(lpSession)return write?lpWrite(write,sale):lpRead()
 if(desktopLocal)return write?desktopBridge.commit(mine,write,sale).then(x=>x.parts):desktopBridge.read().then(x=>x.parts)`);
patch('function readSales(){if(lpSession)return Promise.resolve(sales);',`function readSales(){if(lpSession)return Promise.resolve(sales);
 if(desktopLocal)return desktopBridge.read().then(x=>x.sales);`);
const a=src.indexOf('async function start(){'),b=src.indexOf('\\nfunction rebuild(){'.replace('\\n','\n'),a);
if(a<0||b<0)throw Error('Cannot locate local startup');
src=src.slice(0,a)+`function localTimeout(promise,ms=4500){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Délai du stockage local dépassé')),ms);promise.then(v=>{clearTimeout(timer);resolve(v)},e=>{clearTimeout(timer);reject(e)})})}
function openLocalDatabase(){
 return new Promise((ok,fail)=>{
  if(!window.indexedDB)return fail(Error('IndexedDB indisponible'));
  const req=indexedDB.open('LouestPhoneParts',1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('local'))req.result.createObjectStore('local')};
  req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error);req.onblocked=()=>fail(Error('IndexedDB bloqué'));
 })
}
async function start(){
 ready=false;desktopLocal=false;let saved=null,storedSales=[];
 try{
  const existing=desktopBridge?await desktopBridge.read():null;
  if(existing){
   if(!Array.isArray(existing.parts)||!existing.parts.every(valid)||!Array.isArray(existing.sales))throw Error('Format de stockage Windows invalide.');
   desktopLocal=true;mine=existing.parts;sales=existing.sales;ready=true;
  }else{
   try{
    if(desktopBridge?.testMode)throw Error('Native storage test');
    db=await localTimeout(openLocalDatabase());
    saved=await localTimeout(storage());
    if(!saved){
     const raw=localStorage.getItem('lp.phone.parts');saved=JSON.parse(raw||'[]');
     if(!Array.isArray(saved)||!saved.every(valid))throw Error('Catalogue existant invalide.');
     await localTimeout(storage(saved));
    }
    storedSales=await localTimeout(readSales());mine=saved;sales=storedSales;ready=true;
   }catch(err){
    if(!desktopBridge)throw err;
    // Preserve the original database. Only initialise a separate native file, never delete browser data.
    if(saved==null){try{const raw=localStorage.getItem('lp.phone.parts');if(raw)saved=JSON.parse(raw)}catch{}}
    if(saved!=null&&(!Array.isArray(saved)||!saved.every(valid)))throw Error('Format de stock existant incompatible. Exportez une sauvegarde.');
    const state=await desktopBridge.init({parts:saved||[],sales:storedSales});
    if(!Array.isArray(state.parts)||!state.parts.every(valid)||!Array.isArray(state.sales))throw Error('Format de stockage Windows invalide.');
    desktopLocal=true;mine=state.parts;sales=state.sales;ready=true;
   }
  }
 }catch(err){
  console.error('Louest Parts local startup:',err);
  alert('Stockage local indisponible. Les données existantes restent intactes. '+(err.message||''))
 }
 rebuild()
}`+src.slice(b);
patch("(lpSession?'Cloud':'Stock local')","(lpSession?'Cloud':desktopLocal?'Stock local Windows':'Stock local')");
patch('async function lpRemember(session){','let lpSessionPersistFailed=false;\nasync function lpRemember(session){');
patch('}else localStorage.removeItem(lpSlot+\'.identity\')}catch{}\n}\nasync function lpRenew(token){',` }else localStorage.removeItem(lpSlot+'.identity')}catch{}
 if(desktopBridge){
  try{await desktopBridge.sessionSave(session?.refresh_token||null);lpSessionPersistFailed=false}
  catch{lpSessionPersistFailed=true;if(!session)alert('Impossible de supprimer la session Windows. Réessayez la déconnexion.')}
 }
}
async function lpRenew(token){`);
// lpRemember is already async in the shared app.
patch(' if(!token)return start()',
` if(!token&&desktopBridge&&!desktopBridge.testMode){try{token=await desktopBridge.sessionLoad()}catch{lpSessionPersistFailed=true}}
 if(!token)return start()`);
src=src.replaceAll("+' · Devis locaux'","+' · Devis locaux'+(lpSessionPersistFailed?' · Session non enregistrée sur Windows':'')");
new Function(src);
fs.writeFileSync(file,src,'utf8');
console.log('Windows storage adapter prepared.');
