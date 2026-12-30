const crypto=require('node:crypto');
const TRIAL_MS=15*24*60*60*1000,YEAR_MS=365*24*60*60*1000,MONTH_MS=30*24*60*60*1000,MIN_MS=60000,MAX_MS=10*YEAR_MS,PRODUCT='louest-parts-windows-local';
const PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\nMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEID4lgx028OqVkTdRlJhJF1WsCUTy\nb+5Ksr6NY9jA8nOXosqxqnRxNHgn/X++6DlS5ZNF9+NZsCsz6IOaObxgPw==\n-----END PUBLIC KEY-----";
const tokenId=token=>crypto.createHash('sha256').update(token.trim()).digest('hex');
const redemptionWindow=duration=>duration<=2*60*60*1000?10*60*1000:24*60*60*1000;
function verifyToken(token,device,now,publicKey=PUBLIC_KEY){
 if(typeof token!=='string'||token.length>4096)throw Error('Code de licence invalide.');
 const a=token.trim().split('.');if(a.length!==3||a[0]!=='LP1'||!a.slice(1).every(x=>/^[A-Za-z0-9_-]+$/.test(x)))throw Error('Format de licence invalide.');
 const payload=Buffer.from(a[1],'base64url'),signature=Buffer.from(a[2],'base64url');
 if(signature.length!==64||!crypto.verify('sha256',payload,{key:publicKey,dsaEncoding:'ieee-p1363'},signature))throw Error('Signature de licence invalide.');
 let p;try{p=JSON.parse(payload.toString('utf8'))}catch{throw Error('Licence invalide.')}
 if(p.v!==1||p.product!==PRODUCT||p.device!==device||!['timed','evaluation','annual','permanent'].includes(p.type)||!Number.isSafeInteger(p.issuedAt)||p.issuedAt<=0||p.issuedAt>now+120000)throw Error('Licence non valable pour cet appareil ou horloge incorrecte.');
 if(['evaluation','annual'].includes(p.type)&&(!Number.isSafeInteger(p.expiresAt)||p.expiresAt!==p.issuedAt+(p.type==='evaluation'?MONTH_MS:YEAR_MS)||now>=p.expiresAt))throw Error('Licence expirée.');
 if(p.type==='permanent'&&p.expiresAt!==null)throw Error('Licence invalide.');
 if(p.type==='timed'&&(!Number.isSafeInteger(p.durationMs)||p.durationMs<MIN_MS||p.durationMs>MAX_MS||p.durationMs%MIN_MS||p.redeemBefore!==p.issuedAt+redemptionWindow(p.durationMs)||now>=p.redeemBefore+p.durationMs))throw Error('Code temporaire expiré ou invalide.');
 return p;
}
function validateRecord(r,device){
 if(!r||r.version!==1||r.device!==device||typeof r.id!=='string'||![r.started,r.deadline,r.last,r.wall].every(Number.isSafeInteger)||r.deadline!==r.started+TRIAL_MS||r.last<r.started||typeof r.locked!=='boolean'||(r.paid!==null&&typeof r.paid!=='string'))throw Error('Licence locale illisible.');
 const history=r.history||{};if(typeof history!=='object'||Array.isArray(history)||Object.keys(history).length>10000||!Object.entries(history).every(([id,end])=>/^[0-9a-f]{64}$/.test(id)&&Number.isSafeInteger(end)&&end>0))throw Error('Historique de licences invalide.');
 return {...r,history};
}
function createLicense({device,readAll,writeAll,now=Date.now,monotonic=()=>performance.now(),publicKey=PUBLIC_KEY}){
 const bootWall=now(),bootMono=monotonic();let record=null,storageFault=false,lastPersist=0;
 const fresh=(wall)=>({version:1,device,id:crypto.randomUUID(),started:wall,deadline:wall+TRIAL_MS,last:wall,wall,locked:false,paid:null,history:{}});
 function persist(){try{writeAll(record);lastPersist=monotonic();storageFault=false}catch{storageFault=true}}
 function grantFor(t,effective){if(!t)return null;try{const p=verifyToken(t,device,effective,publicKey),expires=p.type==='timed'?record.history[tokenId(t)]:p.expiresAt;if(p.type==='timed'&&(!Number.isSafeInteger(expires)||effective>=expires||expires>p.redeemBefore+p.durationMs))return null;return {...p,expires}}catch{return null}}
 try{
  const found=readAll().filter(x=>x!==null).map(r=>validateRecord(r,device));
  if(!found.length){record=fresh(bootWall);persist()}
  else{
   if(found.some(r=>r.id!==found[0].id||r.started!==found[0].started))throw Error('Licence locale en conflit.');
   record={...found.sort((a,b)=>b.last-a.last)[0],history:{}};
   for(const r of found)for(const [id,end] of Object.entries(r.history))record.history[id]=record.history[id]===undefined?end:Math.min(end,record.history[id]);
   record.locked=found.some(r=>r.locked);
   const candidates=found.map(r=>({t:r.paid,p:grantFor(r.paid,Math.max(bootWall,record.last))})).filter(x=>x.p).sort((a,b)=>(b.p.expires??Infinity)-(a.p.expires??Infinity));if(candidates.length)record.paid=candidates[0].t;
   if(bootWall+3000<record.wall)record.locked=true;persist();
  }
 }catch{storageFault=true}
 function status(force=false){
  if(!record||storageFault)return {active:false,kind:'locked',remaining:0,device,reason:'Licence locale indisponible : contactez Louest Parts.'};
  const wall=now(),effective=Math.max(wall,bootWall+Math.max(0,Math.floor(monotonic()-bootMono)),record.last),wasLocked=record.locked;
  if(wall+3000<record.wall)record.locked=true;
  record.last=effective;record.wall=Math.max(record.wall,wall);
  const grant=grantFor(record.paid,effective),demo=!record.paid&&!record.locked&&effective<record.deadline,kind=grant?.type||(demo?'demo':'locked'),expires=grant?grant.expires:record.deadline;
  const remaining=expires===null?null:Math.max(0,expires-effective),active=(!!grant||demo)&&(grant?.type==='permanent'||!record.locked)&&(remaining===null||remaining>0);
  if(force||(!wasLocked&&record.locked)||monotonic()-lastPersist>=5000)persist();
  return {active:active&&!storageFault,kind:storageFault?'locked':kind,remaining,expiresAt:expires,device,reason:storageFault?'Enregistrement de licence impossible.':!active?(record.locked?'Horloge modifiée ou licence verrouillée.':'Activation requise ou licence expirée. Vos données sont conservées.'):''};
 }
 function activate(token){
  token=token.trim();const wall=now(),effective=Math.max(wall,record?.last||0),grant=verifyToken(token,device,effective,publicKey);
  if(grant.type!=='permanent'&&record&&wall+3000<record.wall)throw Error('Corrigez la date et l’heure avant activation.');
  if(!record)record=fresh(wall);
  if(grant.type==='timed'){const id=tokenId(token);if(record.history[id]!==undefined){if(effective>=record.history[id])throw Error('Ce code a déjà expiré.')}else{if(effective>grant.redeemBefore)throw Error('Délai de première activation dépassé.');if(Object.keys(record.history).length>=10000)throw Error('Limite de licences locales atteinte.');record.history[id]=Math.min(effective+grant.durationMs,grant.redeemBefore+grant.durationMs)}}
  record.paid=token;record.locked=false;record.last=effective;record.wall=Math.max(record.wall,wall);persist();if(storageFault)throw Error('Enregistrement impossible.');return status(true)
 }
 function assertWritable(){const s=status(true);if(!s.active)throw Error('Activation requise ou licence expirée.');return s}
 return {status,activate,assertWritable}
}
module.exports={createLicense,verifyToken,tokenId,redemptionWindow,TRIAL_MS,YEAR_MS,MONTH_MS,MIN_MS,MAX_MS,PRODUCT,PUBLIC_KEY};
