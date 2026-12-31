const assert=require('node:assert/strict'), fs=require('node:fs');
const src=fs.readFileSync(require('node:path').join(__dirname,'../phones.js'),'utf8');
const cut=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)));
const logic=cut('let lpState=null,','document.querySelector(\'header\').insertAdjacentHTML')+cut('function validStock(p){',"$('mode').replaceChildren")+cut('function stockQuantity(p){','function moveStock(')+cut('function dayKey(t){','function salesStats(')+cut("const quoteLegacy=","$('file').onchange");
const pre=`const key=p=>p[1].toLowerCase(),valid=p=>Array.isArray(p)&&p.length>=5&&validStock(p),stockError=(p,q)=>'Stock insuffisant',norm=x=>x.toLowerCase();
let ready=true,busy=false;let lpSession={user:{id:'A',email:'test@example.invalid'}},lpVersion=0,mine=[],sales=[],server=null,online=true,loseAck=false,patches=0,records=new Map();
const navigator={get onLine(){return online}},$=()=>({hidden:false,textContent:''}),lpTable='/rest/v1/lp_phone_inventory';
const lpEnsure=async()=>{},lpRenew=async()=>lpSession;
const localStorage={getItem:()=>null,setItem:()=>{}};
const window={lpDesktopStorage:{cloudRead:async id=>structuredClone(records.get(id)||null),cloudPut:async(id,stamp,value)=>{if((records.get(id)?.stamp||null)!==stamp)throw Error('stale');records.set(id,structuredClone(value));return structuredClone(value)}}};
const lpRequest=async(path,body,session,method)=>{if(!online)throw Object.assign(Error('No network'),{network:true});if(method==='GET')return server?[structuredClone(server)]:[];const revision=Number(path.match(/revision=eq\\.(\\d+)/)?.[1]||0);if(revision!==(server?.revision||0))return [];patches++;server={...structuredClone(body),revision:revision+1};if(loseAck){loseAck=false;throw Object.assign(Error('Lost response'),{network:true})}return [structuredClone(server)]};
`;
const run=new Function('assert','structuredClone','crypto',pre+logic+`
return (async()=>{
 const p=['Écran','P1',1,'Test A36',3200,1800,2,1,[[1000,2,'Initial']],null],p2=['Coque','P2',1,'Test A36',700,300,3,1,[[1000,3,'Initial']],null];
 server={parts:[p,p2],sales:[],revision:1};await lpSync();mine=lpState.current.parts;sales=lpState.current.sales;
 online=false;let r=makeSale(mine,{0:1},'Client',0,200,2000,'sale-1');await lpWrite(r.next,r.sale);mine=lpState.current.parts;sales=lpState.current.sales;
 assert(!validSale({...r.sale,total:10}));assert(!validSale({...r.sale,subtotal:10}));assert(!validSale({...r.sale,purchase:10}));assert(validSale(r.sale));assert.equal(mine[0][6],1);assert.equal(sales[0].total,3000);assert.equal(server.parts[0][6],2);assert(lpState.pending);
 // Reload the durable pending journal; another account sees no data.
 lpState=await cacheRead('A');assert.equal(lpState.current.sales.length,1);assert.equal(await cacheRead('B'),null);
 // Remote movement on a different reference can merge safely.
 server={...server,parts:[p,applyMovement([p2],'p2',1,'Other device',3000).next[0]],revision:2};
 online=true;loseAck=true;await lpSync();assert(lpState.pending);assert.equal(server.parts[0][6],1);assert.equal(server.parts[1][6],4);
 await lpSync();assert(!lpState.pending);assert.equal(patches,1);assert.equal(server.sales.length,1);
 mine=lpState.current.parts;sales=lpState.current.sales;online=false;r=makeSale(mine,{0:1},'Client',0,0,4000,'sale-2');await lpWrite(r.next,r.sale);
 // Same reference changed remotely: keep pending transaction and never oversell.
 server={...server,parts:applyMovement(server.parts,'p1',-1,'Other device',5000).next,revision:4};
 online=true;await lpSync();assert(lpState.conflict);assert(lpState.pending);assert.equal(server.sales.length,1);assert.equal(patches,1);
 const backup={format:'phones-v2',parts:[p,p2],sales:[r.sale],quotes:[{id:'D1',date:'30/12/2026',name:'Test',rows:[['Screen','P1',1,3200]],sub:'3200 DA',total:'3200 DA',labor:'0',discount:'0'}]};
 const plan=importPlan([],[],[],backup);assert.throws(()=>importPlan([],[],[],{...backup,sales:[{...r.sale,total:10}]}));const record=backup.quotes[0];assert.equal(mergeQuoteRecords([record],[{id:record.id,deleted:true}])[0].deleted,true);assert.equal(mergeQuoteRecords([{id:record.id,deleted:true}],[record])[0].deleted,true);assert.equal(plan.parts.length,2);assert.equal(plan.sales.length,1);assert.equal(plan.quotes.length,1);
 const again=importPlan(plan.parts,plan.sales,plan.quotes,backup);assert.equal(again.sales.length,1);assert.equal(again.quotes.length,1);assert.equal(again.duplicates,2);
 assert.equal(importPlan([],[],[],{format:'phones-v1',parts:[p]}).parts.length,1);
 assert.throws(()=>makeSale([p],{0:3},'Client',0,0,2000,'excess'));
 console.log('CLOUD SYNC TEST PASSED: offline durable sale, retry after lost acknowledgement, disjoint merge, conflict protection, backup restore, duplicate prevention, account separation');
})()`);
run(assert,structuredClone,require('node:crypto').webcrypto).catch(e=>{console.error(e);process.exitCode=1});

require('./pdf-pricing.cjs');
