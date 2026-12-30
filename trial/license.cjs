const crypto=require('node:crypto');
const TRIAL_MS=30*60*1000,YEAR_MS=365*24*60*60*1000,MONTH_MS=30*24*60*60*1000,PRODUCT='louest-parts-windows-local';
const PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\nMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEID4lgx028OqVkTdRlJhJF1WsCUTy\nb+5Ksr6NY9jA8nOXosqxqnRxNHgn/X++6DlS5ZNF9+NZsCsz6IOaObxgPw==\n-----END PUBLIC KEY-----";
function verifyToken(token,device,now,publicKey=PUBLIC_KEY){
 if(typeof token!=='string'||token.length>4096)throw Error('Code de licence invalide.');
 const a=token.trim().split('.');if(a.length!==3||a[0]!=='LP1'||!a.slice(1).every(x=>/^[A-Za-z0-9_-]+$/.test(x)))throw Error('Format de licence invalide.');
 const payload=Buffer.from(a[1],'base64url'),signature=Buffer.from(a[2],'base64url');
 if(signature.length!==64||!crypto.verify('sha256',payload,{key:publicKey,dsaEncoding:'ieee-p1363'},signature))throw Error('Signature de licence invalide.');
 let p;try{p=JSON.parse(payload.toString('utf8'))}catch{throw Error('Licence invalide.')}
 if(p.v!==1||p.product!==PRODUCT||p.device!==device||!['evaluation','annual','permanent'].includes(p.type)||!Number.isSafeInteger(p.issuedAt)||p.issuedAt<=0||p.issuedAt>now+120000)throw Error('Licence non valable pour cet ordinateur ou horloge incorrecte.');
 if(['evaluation','annual'].includes(p.type)&&(!Number.isSafeInteger(p.expiresAt)||p.expiresAt!==p.issuedAt+(p.type==='evaluation'?MONTH_MS:YEAR_MS)||now>=p.expiresAt))throw Error('Licence à durée limitée expirée.');
 if(p.type==='permanent'&&p.expiresAt!==null)throw Error('Licence invalide.');
 return p;
}
function validateRecord(r,device){
 if(!r||r.version!==1||r.device!==device||typeof r.id!=='string'||![r.started,r.deadline,r.last,r.wall].every(Number.isSafeInteger)||r.deadline!==r.started+TRIAL_MS||r.last<r.started||typeof r.locked!=='boolean'||(r.paid!==null&&typeof r.paid!=='string'))throw Error('Licence locale illisible.');
 return r;
}
function createLicense({device,readAll,writeAll,now=Date.now,monotonic=()=>performance.now(),publicKey=PUBLIC_KEY}){
 const bootWall=now(),bootMono=monotonic();let record=null,storageFault=false,lastPersist=0;
 function persist(){try{writeAll(record);lastPersist=monotonic();storageFault=false}catch{storageFault=true}}
 try{
  const raw=readAll(),found=raw.filter(x=>x!==null).map(r=>validateRecord(r,device));
  if(!found.length){record={version:1,device,id:crypto.randomUUID(),started:bootWall,deadline:bootWall+TRIAL_MS,last:bootWall,wall:bootWall,locked:false,paid:null};persist()}
  else{
   if(found.some(r=>r.id!==found[0].id||r.started!==found[0].started))throw Error('Licence locale en conflit.');
   record={...found.sort((a,b)=>b.last-a.last)[0]};
   record.locked=found.some(r=>r.locked);
   // Keep the valid paid grant with longest lifetime if one mirror is stale.
   const candidates=found.map(r=>r.paid).filter(Boolean).map(t=>{try{return {t,p:verifyToken(t,device,Math.max(bootWall,record.last),publicKey)}}catch{return null}}).filter(Boolean).sort((a,b)=>(b.p.expiresAt??Infinity)-(a.p.expiresAt??Infinity));
   if(candidates.length)record.paid=candidates[0].t;
   if(bootWall+3000<record.wall)record.locked=true;
   persist();
  }
 }catch{storageFault=true}
 function status(force=false){
  if(!record||storageFault)return {active:false,kind:'locked',remaining:0,device,reason:'Licence locale indisponible : contactez Louest Parts.'};
  const wall=now(),elapsed=Math.max(0,Math.floor(monotonic()-bootMono)),effective=Math.max(wall,bootWall+elapsed,record.last);
  if(wall+3000<record.wall)record.locked=true;
  record.last=effective;record.wall=Math.max(record.wall,wall);
  let grant=null;
  if(record.paid)try{grant=verifyToken(record.paid,device,effective,publicKey)}catch{}
  let kind=grant?.type||'trial',expires=grant?grant.expiresAt:record.deadline;
  let remaining=expires===null?null:Math.max(0,expires-effective);
  const active=(grant?.type==='permanent'||!record.locked)&&((remaining===null)||remaining>0);
  if(force||record.locked||monotonic()-lastPersist>=5000)persist();
  return {active:active&&!storageFault,kind:storageFault||record.locked&&!grant?'locked':kind,remaining,expiresAt:expires,device,reason:storageFault?'Enregistrement de licence impossible.':!active?(record.locked?'Horloge modifiée ou licence verrouillée.':'Licence expirée. Vos données sont conservées.'):''};
 }
 function activate(token){
  const wall=now(),effective=Math.max(wall,record?.last||0);
  const grant=verifyToken(token,device,effective,publicKey);
  if(grant.type!=='permanent'&&record&&wall+3000<record.wall)throw Error('Corrigez la date et l’heure de Windows avant activation.');
  if(!record)record={version:1,device,id:crypto.randomUUID(),started:wall-TRIAL_MS,deadline:wall,last:wall,wall,locked:true,paid:null};
  record.paid=token.trim();record.locked=false;record.last=effective;record.wall=Math.max(record.wall,wall);persist();
  if(storageFault)throw Error('Enregistrement de licence impossible.');
  return status(true);
 }
 function assertWritable(){const s=status(true);if(!s.active)throw Error('Licence expirée ou verrouillée. Activez une licence pour modifier les données.');return s}
 return {status,activate,assertWritable};
}
module.exports={createLicense,verifyToken,TRIAL_MS,YEAR_MS,MONTH_MS,PRODUCT,PUBLIC_KEY};
