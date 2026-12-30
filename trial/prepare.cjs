const fs=require('node:fs'),path=require('node:path');
const file=path.resolve(process.argv[2]||'desktop/phones.js'),html=path.join(path.dirname(file),'index.html');
let src=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n'),h=fs.readFileSync(html,'utf8');
const patch=(needle,replacement)=>{if(!src.includes(needle))throw Error('Missing trial patch: '+needle.slice(0,80));src=src.replace(needle,replacement)};
const a=src.indexOf('function storage(write,sale){'),b=src.indexOf('\nfunction rebuild(){',a);if(a<0||b<0)throw Error('Storage anchors');
src=src.slice(0,a)+`const trialBridge=window.lpTrial;
let trialState=null,trialNotified=false;
function storage(write,sale){return write?trialBridge.commit(mine,write,sale).then(x=>x.parts):trialBridge.read().then(x=>x.parts)}
function readSales(){return trialBridge.read().then(x=>x.sales)}
async function start(){
 try{const state=await trialBridge.read();if(!Array.isArray(state.parts)||!state.parts.every(valid)||!Array.isArray(state.sales)||!Array.isArray(state.quotes))throw Error('Données locales invalides.');mine=state.parts;sales=state.sales;ready=true}
 catch(e){alert('Stockage local indisponible. Données existantes conservées. '+e.message)}
 rebuild()
}`+src.slice(b);
const q=src.indexOf('function quoteRead(){'),qend=src.indexOf('function importPlan(',q);if(q<0||qend<0)throw Error('Quote anchors');
src=src.slice(0,q)+`function quoteRead(){const result=trialBridge.quotesRead();if(!result.ok)throw Error(result.error);if(!Array.isArray(result.quotes)||!result.quotes.every(validQuote))throw Error('Devis locaux invalides.');return result.quotes}
function quoteWrite(rows){if(!Array.isArray(rows)||!rows.every(validQuote))throw Error('Devis invalides');const result=trialBridge.quotesWrite(rows);if(!result.ok)throw Error(result.error)}
`+src.slice(qend);
patch("if(busy)return\n if(!ready)return alert('Stockage indisponible.')","if(busy)return\n if(!(await trialBridge.status()).active){await trialUpdate();return alert('Activation requise. Activez une licence pour modifier les données.')}\n if(!ready)return alert('Stockage indisponible.')");
patch("lpBoot().finally(()=>$('lpConnect').disabled=false)",`
function trialFormat(ms){
 if(ms==null)return 'Sans expiration';
 const seconds=Math.ceil(ms/1000);
 if(seconds>86400)return Math.ceil(seconds/86400)+' jour(s)';
 return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
async function trialUpdate(){
 try{trialState=await trialBridge.status()}catch{trialState={active:false,kind:'locked',remaining:0,reason:'Licence indisponible',device:'—'}}
 const state=trialState,label=state.kind==='permanent'?'Licence permanente':state.kind==='annual'?'Licence annuelle':state.kind==='evaluation'?'Évaluation · 30 jours':state.kind==='timed'?'Licence temporaire':'Activation requise';
 $('trialStatus').textContent=state.active?label+' · '+trialFormat(state.remaining):'Activation requise · Données conservées';
 $('trialStatus').style.color=state.active?'#ffffff':'#ffe1cc';$('trialDevice').value=state.device||'—';$('trialReason').textContent=state.reason||'Entrez votre code de licence Louest Tech.';
 document.body.classList.toggle('trial-expired',!state.active);
 if(!state.active&&!trialNotified){trialNotified=true;document.querySelectorAll('dialog[open]').forEach(d=>{if(d.id!=='trialDialog')d.close()});if(!$('trialDialog').open)$('trialDialog').showModal()}
 if(state.active)trialNotified=false;
}
function trialSetup(){
 document.querySelector('header').insertAdjacentHTML('afterend',\`<section id="trialBanner"><div><small>LOUEST PARTS · ÉDITION LOCALE</small><strong id="trialStatus">Vérification de la licence…</strong></div><button id="trialOpen">Activer une licence</button></section>
 <dialog id="trialDialog"><div class="line"><h2>Licence Louest Parts</h2><button id="trialClose" type="button" class="end">Fermer</button></div><p id="trialReason"></p><label>Code de votre ordinateur<input id="trialDevice" readonly></label><button id="trialCopy" type="button" class="wide">Copier le code ordinateur</button><p>Envoyez le code ordinateur à Louest Tech pour obtenir une licence temporaire, annuelle ou permanente.</p><label>Code de licence<textarea id="trialToken" rows="5" placeholder="LP1.…"></textarea></label><button id="trialActivate" class="wide primary" type="button">Activer hors ligne</button><p id="trialMessage" role="status"></p><small>Vos données restent disponibles en lecture et sauvegarde après expiration.</small></dialog><style>
 #lpBar{display:none!important}#trialBanner{background:#173650;color:white;padding:12px 4%;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}#trialBanner small{color:#d5dfeb;font-size:11px;display:block}#trialStatus{font-size:16px;letter-spacing:0;display:block;margin-top:4px}#trialOpen{background:#ff7932;border:0;color:#142033;min-height:42px}#trialDialog{width:min(94vw,520px);max-height:90dvh;overflow:auto}#trialDialog textarea{width:100%;resize:vertical;font:14px monospace;padding:10px}#trialDialog p{line-height:1.45}#trialMessage{color:#b43d00;font-weight:bold}
 .trial-expired #checkout,.trial-expired #archive,.trial-expired #remove,.trial-expired #entryFromEditor,.trial-expired #initialiseStock,.trial-expired #editor button.primary,.trial-expired #moveForm button.primary,.trial-expired #initialiseForm button.primary,.trial-expired #results .stockActions button,.trial-expired header nav button.primary,.trial-expired #results .edit,.trial-expired #file{pointer-events:none;opacity:.5}
 @media print{#trialBanner,#trialDialog{display:none!important}}
 </style>\`);
 $('trialOpen').onclick=async()=>{await trialUpdate();if(!$('trialDialog').open)$('trialDialog').showModal()};
 $('trialClose').onclick=()=>$('trialDialog').close();
 $('trialCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('trialDevice').value);$('trialMessage').textContent='Code copié.'}catch{$('trialDevice').select();$('trialMessage').textContent='Copiez le code sélectionné.'}};
 $('trialActivate').onclick=async()=>{const button=$('trialActivate');button.disabled=true;try{const state=await trialBridge.activate($('trialToken').value.trim());if(!state.active)throw Error('Licence non active.');$('trialToken').value='';$('trialMessage').textContent='Licence activée.';await trialUpdate();$('trialDialog').close();alert('Licence activée. Vos données sont conservées.')}catch(e){$('trialMessage').textContent=e.message||'Code invalide.'}finally{button.disabled=false}};
 trialUpdate();setInterval(trialUpdate,1000);
}
start().then(trialSetup);
`);
h=h.replace('<title>Louest Parts Mobile</title>','<title>Louest Parts · Édition locale</title>');
h=h.replace("if('serviceWorker' in navigator)","if(window.lpTrial)return;\n if('serviceWorker' in navigator)");
new Function(src);fs.writeFileSync(file,src);fs.writeFileSync(html,h);
console.log('Local trial renderer prepared.');
