const $=id=>document.getElementById(id),cats=['Toutes','Écrans','Connecteurs de charge','Batteries','Chargeurs','Caméras','Autres pièces','Vitres tactiles','Cartes mères','Haut-parleurs','Microphones','Nappes','Châssis','Coques','Vitres arrière','Accessoires']
const phonePaths=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M6 2h12v20H6zM10 19h4','M6 8h12a4 4 0 0 1 0 8H6a4 4 0 0 1 0-8M8 12h8','M6 5h12v17H6zM10 2h4M12 9v7M9 12h6','M6 7h12v11H6zM9 2v5M15 2v5M12 18v4','M3 6h18v15H3zM8 6l2-3h4l2 3M16 13a4 4 0 1 0-8 0 4 4 0 1 0 8 0','M3 12h18M12 3v18','M5 2h14v20H5zM8 11l6-6M9 15l7-7','M4 4h16v16H4zM9 9h6v6H9z','M3 9h5l6-5v16l-6-5H3zM18 7q6 5 0 10','M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4','M5 2v11h9v9M10 2v6h9v14','M4 2h16v20H4zM7 5h10v14H7z','M5 2h14v20H5zM8 5h4v5H8z','M5 2h14v20H5zM9 5v4M12 15h1','M3 14v-3a9 9 0 0 1 18 0v3M3 13h4v7H3zM17 13h4v7h-4z']
function icon(i){return '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="'+phonePaths[i]+'"/></svg>'}

















































const demo=[]
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),money=n=>n.toLocaleString('fr-FR')+' DA',norm=s=>s.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f\s_-]/g,'')
const art=phonePaths.map(path=>'<rect width="80" height="60" rx="12" fill="#edf3fa"/><path transform="translate(16 6) scale(2)" fill="none" stroke="#26394f" stroke-width="1.6" stroke-linejoin="round" d="'+path+'"/>')

let mine=[],official=[],data=[],cart={},filter=0,db,editing,ready=false,sales=[]
const key=p=>norm(p[1]), source=p=>official.find(x=>norm(x.ref)===key(p))
const valid=p=>Array.isArray(p)&&p.length>=5&&p.length<=11&&validDetails(p)&&p[9]==null&&validStock(p)&&typeof p[3]==="string"&&p[3].length<=2000&&[0,1].every(i=>typeof p[i]==='string'&&norm(p[i])&&p[i].length<=2000)&&Number.isInteger(p[2])&&cats[p[2]]&&p[2]>0&&[p[4],p[5]??0].every(v=>Number.isInteger(v)&&v>=0&&v<=999999999)
function storage(write,sale){
 if(lpSession)return write?lpWrite(write,sale):lpRead()
 return new Promise((resolve,reject)=>{
 const t=db.transaction('local',write?'readwrite':'readonly'),s=t.objectStore('local')
 const r=s.get('parts')
 if(write)r.onsuccess=()=>{
 if(JSON.stringify(r.result??[])!==JSON.stringify(mine)){reject(Error('stale'));t.abort();return}
 s.put(write,'parts')
 if(sale){const sr=s.get('sales');sr.onsuccess=()=>{try{s.put(Array.isArray(sale)?mergeRecords(sr.result||[],sale):[sale,...(sr.result||[])],'sales')}catch(err){reject(err);t.abort()}}}
 }
 t.oncomplete=()=>resolve(r.result);t.onabort=()=>reject(t.error)
 })
}
function readSales(){if(lpSession)return Promise.resolve(sales);
 return new Promise((ok,fail)=>{const t=db.transaction('local','readonly'),r=t.objectStore('local').get('sales');t.oncomplete=()=>ok(r.result||[]);t.onabort=()=>fail(t.error)})
}
async function start(){
 try{
 db=await new Promise((ok,fail)=>{let r=indexedDB.open('LouestPhoneParts',1);r.onupgradeneeded=()=>r.result.createObjectStore('local');r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})
 let saved=await storage()
 if(!saved){saved=JSON.parse(localStorage.getItem('lp.phone.parts')||'[]');if(!Array.isArray(saved)||!saved.every(valid))throw Error();await storage(saved)}
 mine=saved;sales=await readSales();ready=true
 }catch{alert('Stockage local indisponible. Vos données existantes restent intactes.')}

 rebuild()
}
function rebuild(){
 const items=Object.entries(cart).map(([i,k])=>[key(data[i]),k])
 data=[...mine]
 cart={};for(const [id,n] of items){let i=data.findIndex(p=>key(p)===id);if(i>=0&&data[i][4]!=null)cart[i]=n}
 $('suggestions').replaceChildren(...[...new Set(data.flatMap(p=>[p[1],...p[3].split(',').map(x=>x.trim())]))].map(s=>new Option(s,s)))
 deskRefresh();render();calc();fastRefresh()
}
function searchPart(p,term,words){
 const fields=[p[0],p[1],specsText(p),...Object.values(infoOf(p)),cats[p[2]],['','écran afficheur display','port usb fiche dock','batterie battery','chargeur secteur','appareil photo caméra','','tactile digitizer','carte mère','écouteur speaker','micro','flex','cadre','protection','dos cache arrière','accessoire'][p[2]]].map(norm)
 const models=p[3].split(',').map(m=>m.trim())
 const remaining=words.filter(w=>!fields.some(f=>f.includes(w)))
 const score=m=>norm(m)===term?3:norm(m).includes(term)?2:remaining.every(w=>norm(m).includes(w))?1:0
 const ranked=models.map(m=>[m,score(m)]).sort((a,b)=>b[1]-a[1])
 if(!fields.some(f=>f.includes(term))&&!ranked[0][1])return null
 return {models:ranked.map(x=>x[0]),rank:term===fields[1]?4:ranked[0][1]}
}
function render(){
 const demoMode=data===demo
 $('notice').hidden=!demoMode
 stockSummary()
 $('filters').innerHTML=cats.map((c,i)=>'<button class="'+(i===filter?'active':'')+'" onclick="filter='+i+';render()">'+icon(i)+c+'</button>').join('')

 const term=norm($('q').value)
 const words=$('q').value.split(/\s+/).map(norm).filter(Boolean)
 const order=Number($('sort').value)
 let list=[]
 data.forEach((p,i)=>{
   const a=$('availability').value,n=p[6]||0
   if(a==="in"&&!n||a==="out"&&n||a==="low"&&(!n||n>(p[7]||0)))return
   if(filter&&p[2]!==filter)return
   const match=searchPart(p,term,words)
   if(match)list.push({p,i,...match})
 })
 list.sort((a,b)=>(order?0:b.rank-a.rank)||Number(a.p[4]==null)-Number(b.p[4]==null)||(a.p[4]-b.p[4])*order)
 $('matches').textContent=list.length+' pièce'+(list.length===1?'':'s')
 $('results').innerHTML=list.map(({p,i,models})=>{
 let o=source(p)
 let confirmed=!demoMode&&o&&p[3]===o.models.join(', ')&&p[2]===o.category&&p[0]===o.name
 let tag='<small>'+esc(specsText(p))+'</small>'
 let more=models.length>2?'<details><summary>Voir les '+models.length+' modèles</summary><div>'+models.map(m=>modelBadge(p,m)).join('<br>')+'</div></details>':''
 return '<div class=row><svg class=pic viewBox="0 0 80 60" fill="#26394f">'+(art[p[2]]||art[6])+'</svg><div class=info><span class=ref>'+esc(p[1])+'</span><b>'+esc(p[0])+'</b>'+tag+'<small>'+(p[3]?models.slice(0,2).map(m=>modelBadge(p,m)).join('<br>'):'Modèle non renseigné')+'</small>'+more+stockLine(p,i)+'</div>'+(!demoMode?'<button class="'+(p[4]==null?'primary':'edit')+'" onclick="edit('+i+')">'+(p[4]==null?'Saisir le prix':'Modifier')+'</button>':'')+(p[4]==null?'':'<span class=price>'+money(p[4])+'</span><button class=add aria-label="Ajouter au devis" onclick="change('+i+',1)">+</button>')+'</div>'
 }).join('')||'<div class=empty>Aucune pièce trouvée. Vérifiez le modèle ou ajoutez une référence.</div>'
}
function stockError(p,wanted){return 'Stock insuffisant : '+(p?.[1]||'pièce inconnue')+' — Disponible : '+(p?.[6]??0)+' ; Demandé : '+wanted+'. '+((p?.[6]??0)===0?'Enregistrez une Entrée de stock si vous avez réellement la pièce.':'Réduisez la quantité du devis.')}
function change(i,d){if(!data[i]||busy)return;const n=(cart[i]||0)+d;if(n>0)cart[i]=n;else delete cart[i];calc()}
function quickSale(i){
 const p=data[i];if(!p||busy)return;
 if(!(p[6]>0))return alert(stockError(p,1));
 const entries=Object.entries(cart);
 if(entries.length&&(entries.length!==1||Number(entries[0][0])!==i||entries[0][1]!==1)&&!confirm('Remplacer le devis actuel par une vente de 1 × '+p[1]+' ?'))return;
 reset();cart[i]=1;calc();openView('sale');$('quote').scrollIntoView({behavior:'smooth'});$('checkout').focus({preventScroll:true});
}
function renderMargin(valid,total){
 let box=$('privateMargin')
 if(!box){
   box=document.createElement('details')
   box.id='privateMargin'
   box.className='tools'
   box.style.display='block'
   box.innerHTML='<summary style="cursor:pointer;color:#086556;font-weight:bold">Marge interne · hors impression</summary><p aria-live="polite"></p>'
   $('records').before(box)
 }
 const items=Object.entries(cart)
 box.hidden=!items.length||data===demo
 if(box.hidden){box.style.display='none';return}
 box.style.display='block'
 const missing=items.filter(([i])=>data[i][5]==null).map(([i])=>data[i][1])
 const cost=items.reduce((v,[i,k])=>v+(data[i][5]??0)*k,0)
 const margin=total-cost-Number($('discount').value)
 const info=box.lastChild
 info.style.color=valid&&!missing.length&&margin<0?'#ad3022':'#42556b'
 info.textContent=!valid?'Vérifiez les montants.':missing.length?'Prix d’achat à compléter · '+missing.join(', '):
 'Achats · '+money(cost)+' — Marge sur pièces après remise, hors main-d’œuvre · '+money(margin)
}
function calc(){
$('printhead').textContent='Louest Parts Mobile · '+new Date().toLocaleDateString('fr-FR')+(data===demo?' — Démonstration, prix fictifs':'')
let total=0,n=0
$('basket').innerHTML=Object.entries(cart).map(([i,k])=>{let p=data[i];total+=p[4]*k;n+=k;return '<div class=item>'+esc(p[0])+'<br><small>'+esc(p[1])+' · '+k+' × '+money(p[4])+'</small><div class=line><button onclick="change('+i+',-1)">−</button>'+k+'<button onclick="change('+i+',1)">+</button><b class=end>'+money(p[4]*k)+'</b></div></div>'}).join('')||'<div class=empty><svg width="52" height="56" fill="none" stroke="#8093aa" stroke-width="2"><rect x="8" y="3" width="36" height="49" rx="6"/><path d="M16 15H36M16 23H36M16 31H28M25 36V47M20 41H30"/></svg>Votre devis est vide<br><small>Utilisez le bouton + pour ajouter une pièce.</small></div>'
$('qty').textContent=n;if($('mobileBasketQty'))$('mobileBasketQty').textContent=n;$('count').textContent=data===demo?'Démo':n;$('sub').textContent=money(total)
let t=total+Number($('labor').value)-Number($('discount').value),valid=t>=0&&$('labor').validity.valid&&$('discount').validity.valid
renderMargin(valid,total);$('sum').textContent=valid?money(t):'À corriger';$('printbtn').disabled=!valid||!n
}
function reset(){cart={};$('labor').value=$('discount').value=0;calc()}

$('mode').onchange=()=>{
 if(($('mode').value==='demo')!==(data===demo)){
 if(Object.keys(cart).length&&!confirm('Vider le devis pour changer de catalogue ?')){$('mode').value=data===demo?'demo':'all';return}
 reset()
 }
 filter=0;$('q').value='';rebuild()
}
$('clear').onclick=reset;$('labor').oninput=$('discount').oninput=calc;$('q').oninput=$('sort').onchange=render
$('editor').innerHTML=`
<div class=line><h2 id=heading></h2><button type=button class=end aria-label="Fermer" onclick="$('modal').close()">✕</button></div>
<div class=dzgrid>
<label>Famille<select id=category></select></label>
<label>Marque (facultatif)<input id=spec0 list=brands maxlength=100 placeholder="Ex. Samsung"></label></div>
<datalist id=brands></datalist>
<div id="cameraFields" class="dzgrid" style="display:none;background:#eef5fc;padding:12px;border-radius:12px;margin:10px 0"></div>
<label>Référence unique *<div class=line><input id=code maxlength=55 required placeholder="Ex. BAT-A36"><button id=makeRef type=button>Auto</button></div></label>
<small id=refHint>Utilisez la référence de la pièce ou générez un code interne.</small>
<div id="phoneWarning" role="alert" hidden style="color:#922b14;background:#fff2e7;padding:10px;border-radius:8px"></div><button type="button" id="applyPhoneRef" hidden style="width:100%;color:#06594c;background:#def6ed;white-space:normal;margin:6px 0"></button><label>Désignation (nom de la pièce) *<input required id=part maxlength=90 placeholder="Proposée automatiquement, modifiable"></label>
<label>Modèles de téléphone (facultatif)<input id=models maxlength=2000></label><div id=checks></div>
<div class=dzgrid><label>Prix d’achat (DA)<input type=number min=0 max=999999999 id=buy></label><label>Prix de vente (DA) *<input required type=number min=0 max=999999999 id=cost></label></div>
<p id=gain class=muted></p>
<details id=moreInfo><summary>Fiche technique, code-barres et majoration</summary>
<label>Majoration (%)<input type=number min=0 max=10000 step=any id=rate></label>
<div id=specs></div></details>
<button class="primary wide">Enregistrer</button><button id=remove type=button class="wide edit">Supprimer cette pièce</button>
<style>
#modal{width:min(96%,570px);padding:20px}
#editor .dzgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
#editor .line label{flex:1}
#editor input,#editor select{min-width:0;padding:9px}
#editor #moreInfo{margin:12px 0;background:#f1f6fa;border-radius:10px;padding:12px}
#moreInfo summary{color:#075f52;cursor:pointer;font-weight:600}
#editor #specs{padding:0}
#editor #gain:empty,#checks:empty{display:none}
#editor #gain{margin:4px 0;color:#086556}
#editor #code{flex:1}
#editor #makeRef{margin-top:5px}
#editor #refHint{display:block;margin-top:-5px}
#editor #heading{margin:0}
</style>`
let autoTitle=true,generatedCode=false
const singular=['','Écran','Connecteur de charge','Batterie','Chargeur','Caméra','Pièce','Vitre tactile','Carte mère','Haut-parleur','Microphone','Nappe','Châssis','Coque','Vitre arrière','Accessoire']
function suggestTitle(){
 if(!autoTitle)return
 const id=selectedType(),code=$('code').value.trim()
 const attrs=detailsForEditor().details

 const name=[singular[id],$('spec0').value.trim(),modelList().find(m=>!partAsModel(m)),attrs.Technologie,attrs.Position,attrs['Référence fabricant']||code].filter(Boolean).join(' ')
 $('part').value=code?name.slice(0,90):''
}
const a36Model='Samsung Galaxy A36 5G (SM-A366B)'
const phoneRefs=new Map([
 ['gh9619121a',[5,'Caméra principale Samsung Galaxy A36 5G 50 MP',[a36Model],{Position:'Arrière','Résolution (MP)':'50'}]],
 ['gh9619348a',[2,'Carte de charge Samsung Galaxy A36 5G USB-C',[a36Model],{Connectique:'USB-C',Montage:'Carte de charge'}]],
 ['gh8236843a',[3,'Batterie Samsung Galaxy A36 / A56 5G',[a36Model,'Samsung Galaxy A56 5G (SM-A566B)'],{'Capacité (mAh)':'5000'}]],
 ['gh8236841a',[1,'Écran Samsung Galaxy A36 5G Super AMOLED',[a36Model],{Technologie:'Super AMOLED',Montage:'Avec châssis',Couleur:'Noir','Taille (pouces)':'6.7'}]]
])
const knownPhoneRef=()=>phoneRefs.get(norm($('code').value))
function partAsModel(m,ignoreCode=false){
 const s=m.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
 return /\b(camera|batteries?|ecrans?|afficheur|display|screen|battery|connecteurs?|chargeurs?|coques?|chassis|nappes?|vitres?|microphones?|haut.parleur|carte (de charge|mere)|lcd|amoled|oled|charging port)\b|كاميرا|بطارية|شاشة|شاحن|^GH\d{2}-?\d{5}[A-Z]$/i.test(s)||!!(!ignoreCode&&norm(m)&&norm(m)===norm($('code').value))
}
function checkPhoneFields(){
 const ref=knownPhoneRef(),wrong=ref&&selectedType()!==ref[0]
 const bad=modelList().some(partAsModel)
 const msg=wrong?'Cette référence appartient à la famille « '+cats[ref[0]]+' ».':bad?'Retirez le nom de la pièce. Saisissez uniquement les modèles de téléphone.':''
 $('phoneWarning').textContent=msg
 $('phoneWarning').hidden=!msg
 $('applyPhoneRef').hidden=!ref
 if(ref)$('applyPhoneRef').textContent=(wrong||bad?'Corriger':'Remplir')+' · '+ref[1]
 return !msg
}
$('applyPhoneRef').onclick=()=>{
 const ref=knownPhoneRef()
 if(!ref)return
 if(editing&&!confirm('Remplacer famille, marque, désignation et modèles par la fiche Samsung ? Les prix et le stock seront conservés.'))return
 $('category').value=String(ref[0]);generatedCode=false;autoTitle=false
 $('models').value=ref[2].join(', ')
 confirmedModels=new Set(ref[2].filter(m=>confirmedModels.has(m)))
 drawSpecs()
 visibleFields.forEach((f,i)=>{const k=titleOf(f);if(Object.hasOwn(ref[3],k))$('spec'+i).value=ref[3][k]})
 $('spec0').value='Samsung';$('part').value=ref[1]
 drawChecks();checkRef()
}
function checkRef(){
 checkPhoneFields()
 const code=norm($('code').value)
 const used=code&&mine.some(p=>p!==editing&&key(p)===code)
 $('refHint').textContent=used?'Référence existante. Ouvrez la fiche et choisissez Entrée pour réapprovisionner.':'Utilisez la référence de la pièce ou générez un code interne.'
 $('refHint').style.color=used?'#ae331e':''
 $('code').setCustomValidity?.(used?'Référence déjà utilisée':'')
 suggestTitle()
}
$('makeRef').onclick=()=>{
 const prefix=['','ECR','USB','BAT','CHG','CAM','ART','TAC','CM','HAP','MIC','NAP','CHA','COQ','VAR','ACC'][selectedType()]
 let n=0,code
 do{code=prefix+'-'+String(++n).padStart(3,'0')}while(mine.some(p=>key(p)===norm(code)))
 if($('code').value.trim()&&!generatedCode&&!$('spec1').value)$('spec1').value=$('code').value.trim()
 $('code').value=code;generatedCode=true;checkRef()
}
$('part').oninput=()=>{autoTitle=!$('part').value.trim()}
$('code').oninput=()=>{generatedCode=false;checkRef()}
$('spec0').oninput=$('specs').oninput=suggestTitle

$('category').innerHTML=cats.slice(1).map((c,i)=>'<option value="'+(i+1)+'">'+c+'</option>').join('')
$('category').onchange=()=>{drawSpecs();checkPhoneFields();if(generatedCode)$('makeRef').click()}






let fields=['part','code','category','models','cost']

function edit(i){
 if(!ready)return alert('Stockage local indisponible. Réessayez après le chargement.')
 editing=data[i]
 autoTitle=!editing;generatedCode=false;$('moreInfo').open=false
 $('brands').replaceChildren(...[...new Set(['Samsung','Apple','Xiaomi','Redmi','POCO','Oppo','Realme','Huawei','Honor','Infinix','Tecno','Vivo','OnePlus','Google','Nokia','Motorola','Itel','Condor',...mine.map(p=>infoOf(p).Marque).filter(Boolean)])].map(v=>new Option(v,v)))
 const p=editing||['','',filter||1,'',''],fixed=source(p)
 $('heading').textContent=!editing?'Ajouter une pièce':p[4]==null?'Définir le prix':'Modifier la pièce'
 fields.forEach((f,j)=>{$(f).value=p[j]??'';$(f).disabled=!!fixed&&j<4&&p[3]===fixed.models.join(', ')&&p[0]===fixed.name&&p[2]===fixed.category})
 $('buy').value=p[5]??'';$('rate').value='';$('remove').hidden=!mine.includes(editing)







 visibleFields=[];draft={...infoOf(p)};confirmedModels=new Set(p[10]?.checked||[]);drawChecks()
 $('category').onchange()
 $('initial').value=editing?(p[6]??0):1;$('initial').disabled=!!editing;$('entryFromEditor').hidden=!editing;$('initialHint').textContent=editing?'Quantité actuelle. Pour un achat ou un réapprovisionnement, utilisez Entrée de stock.':'Une nouvelle pièce ajoute automatiquement 1 unité au stock. Modifiez le nombre si nécessaire (0 si aucune).';
 $('threshold').value=p[7]??0
 checkRef();margin();$('modal').showModal();$('modal').scrollTop=0
}
function margin(){
 let diff=+$('cost').value-+$('buy').value
 $('gain').textContent=$('buy').value&&$('cost').value?'Marge brute unitaire : '+money(diff):''
}
$('rate').oninput=$('buy').oninput=()=>{
 if($('buy').value&&$('rate').value)$('cost').value=Math.round(+$('buy').value*(1+$('rate').value/100))
 margin()
}
$('cost').oninput=()=>{$('rate').value='';margin()}
let busy=false
async function save(next,sale){
 if(busy)return
 if(!ready)return alert('Stockage indisponible.')
 if(data===demo&&Object.keys(cart).length&&!confirm('Quitter la démo et vider le devis fictif ?'))return
 busy=true
 try{await storage(next,sale)}catch(err){return alert(err?.message==='stale'?'Stock modifié. Actualisez le cloud ou rechargez le stock local avant de réessayer.':(err?.message||'Enregistrement impossible. Exportez une sauvegarde.'))}finally{busy=false}
 $('movement').close()
 if(data===demo)reset()
 mine=lpSession&&lpState?lpState.current.parts:next;if(lpSession&&lpState)sales=lpState.current.sales;else if(sale)sales=Array.isArray(sale)?mergeRecords(sales,sale):[sale,...sales];$('availability').value='';$('mode').value='all';filter=0;$('q').value='';$('modal').close();rebuild();return true
}
$('editor').onsubmit=e=>{
 e.preventDefault()
 if(!checkPhoneFields()){ $('phoneWarning').scrollIntoView({block:'center'});return }
 let p=fields.map(f=>$(f).value.trim());p[2]=+p[2];p[4]=+p[4];p[5]=$('buy').value?+$('buy').value:null
 if(!editing&&$('initial').value.trim()==='')return alert('Indiquez la quantité réelle en stock.');
 p[6]=editing?.[6]??+$('initial').value;p[7]=+$('threshold').value
 p[8]=editing?.[8]??(p[6]?[[Date.now(),p[6],'Stock initial']]:[])

 p[3]=modelList().join(', ');p[10]=detailsForEditor()
 if(!valid(p))return alert('Vérifiez les champs et les modèles.')
 const barcode=infoOf(p)['Code-barres']
 if(barcode&&mine.some(r=>r!==editing&&infoOf(r)['Code-barres']===barcode))return alert('Ce code-barres est déjà utilisé.')
 if(mine.some(r=>r!==editing&&key(r)===key(p))||(source(p)&&(!editing||key(editing)!==key(p))))return alert('Cette référence existe déjà. Modifiez sa fiche.')
 let next=mine.slice(),i=next.indexOf(editing);next[i<0?next.length:i]=p;save(next)
}
$('remove').onclick=()=>{if(confirm('Supprimer cette fiche, sa quantité et son historique, et la retirer du devis ?'))save(mine.filter(p=>p!==editing))}
$('backup').onclick=()=>{
 if(!ready)return alert('Stockage indisponible.')
 try{downloadBackup({format:'phones-v2',createdAt:new Date().toISOString(),parts:mine,sales,quotes:quoteRead(),pending:lpState?.pending?{base:lpState.base,revision:lpState.revision,conflict:lpState.conflict||null}:null})}catch(e){alert(e.message||'Sauvegarde impossible.')}
}

function downloadBackup(record){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));a.download='Louest-Parts-Sauvegarde-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
const quoteLegacy='louest-phones.quotes.v1';
function quoteSlot(){return lpSession?.user?.id?quoteLegacy+'.'+lpSession.user.id:quoteLegacy}
function validQuote(q){return q&&typeof q.id==='string'&&typeof q.date==='string'&&typeof q.name==='string'&&typeof q.sub==='string'&&typeof q.total==='string'&&Number.isFinite(Number(q.labor))&&Number.isFinite(Number(q.discount))&&Array.isArray(q.rows)&&q.rows.every(r=>Array.isArray(r)&&r.length===4&&typeof r[0]==='string'&&typeof r[1]==='string'&&Number.isSafeInteger(r[2])&&r[2]>0&&Number.isFinite(r[3])&&r[3]>=0)}
function readLegacyQuotes(slot){const saved=JSON.parse(localStorage.getItem(slot)||'[]');if(!Array.isArray(saved)||!saved.every(validQuote)||new Set(saved.map(x=>x.id)).size!==saved.length)throw Error('Devis locaux illisibles. Données conservées.');return saved}
function validQuoteRecord(q){return q?.deleted===true?typeof q.id==='string'&&q.id.length>0&&q.id.length<200:validQuote(q)}
function validQuotes(rows){return Array.isArray(rows)&&rows.every(validQuoteRecord)&&new Set(rows.map(q=>q.id)).size===rows.length}
function mergeQuoteRecords(a,b){
 const map=new Map(a.map(q=>[q.id,q]));
 for(const q of b){const old=map.get(q.id);if(old?.deleted)continue;if(q.deleted||!old)map.set(q.id,q);else if(!same(old,q))throw Error('Conflit de devis : '+q.id)}
 return [...map.values()].sort((a,b)=>a.id.localeCompare(b.id));
}
function quoteRead(){return lpSession?((lpState?.current?.quotes||[]).filter(q=>!q.deleted)):readLegacyQuotes(quoteSlot())}
function notifyQuotes(){if(typeof window.dispatchEvent==='function')window.dispatchEvent(new Event('lpquotes'))}
async function quoteWrite(rows){
 if(!Array.isArray(rows)||!rows.every(validQuote)||new Set(rows.map(q=>q.id)).size!==rows.length)throw Error('Devis invalides');
 if(!lpSession){localStorage.setItem(quoteSlot(),JSON.stringify(rows));notifyQuotes();return}
 if(!ready||busy||lpSyncing||!lpState||lpState.conflict)throw Error('Cloud occupé ou en conflit. Réessayez.');
 busy=true;
 try{
  const current=lpState.current.quotes||[],wanted=new Set(rows.map(q=>q.id)),deletions=current.filter(q=>!q.deleted&&!wanted.has(q.id)).map(q=>({id:q.id,deleted:true}));
  const quotes=mergeQuoteRecords(mergeQuoteRecords(current,rows),deletions);
  await lpStore({...lpState,stamp:uid(),current:{...lpState.current,quotes},pending:true});
  try{await lpSync()}catch(e){lpConnection='offline';console.warn('Synchronisation des devis différée',e.message)}
  notifyQuotes();lpStatus();
 }finally{busy=false}
}
async function importLegacyQuotes(slot){
 if(!lpSession||!lpState||lpState.conflict||busy||lpSyncing)return;
 const old=readLegacyQuotes(slot),known=new Set((lpState.current.quotes||[]).map(q=>q.id)),missing=old.filter(q=>!known.has(q.id));
 if(!missing.length)return;
 if(!confirm('Copier '+missing.length+' ancien(s) devis de cet appareil vers '+lpSession.user.email+' ? Les originaux restent conservés.'))return;
 await quoteWrite([...quoteRead(),...missing]);
}
function importPlan(parts,records,quotes,file){
 if(!['phones-v1','phones-v2'].includes(file.format)||!Array.isArray(file.parts)||!file.parts.every(valid)||new Set(file.parts.map(key)).size!==file.parts.length)throw Error('Fichier de sauvegarde invalide.');
 const incomingSales=file.format==='phones-v2'?file.sales:[],incomingQuotes=file.format==='phones-v2'?file.quotes:[];
 if(!Array.isArray(incomingSales)||!incomingSales.every(validSale)||new Set(incomingSales.map(x=>x.id)).size!==incomingSales.length||!Array.isArray(incomingQuotes)||!incomingQuotes.every(validQuote)||new Set(incomingQuotes.map(x=>x.id)).size!==incomingQuotes.length)throw Error('Ventes ou devis invalides.');
 const map=new Map(parts.map(p=>[key(p),p]));let duplicates=0;
 for(const p of file.parts){if(map.has(key(p))){duplicates++;continue}map.set(key(p),p)}
 return {parts:[...map.values()],sales:mergeRecords(records,incomingSales),quotes:mergeRecords(quotes,incomingQuotes),duplicates};
}
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value='';
 if(busy||!ready)return alert('Stockage indisponible.');
 try{
  if(f.size>50000000)throw Error('Fichier trop volumineux.');
  const file=JSON.parse(await f.text());
  if(file.pending)throw Error('Cette sauvegarde contient des opérations cloud non synchronisées. Conservez le fichier et réconciliez les transactions avant de restaurer.');
  const latest=await storage();if(!Array.isArray(latest))throw Error('Stockage indisponible.');
  if(!same(latest,mine)){mine=latest;rebuild()}
  if(!lpSession)sales=await readSales();
  const currentQuotes=quoteRead(),plan=importPlan(mine,sales,currentQuotes,file);
  if(!confirm('Restaurer '+(plan.parts.length-mine.length)+' nouvelles références, '+(plan.sales.length-sales.length)+' ventes et '+(plan.quotes.length-currentQuotes.length)+' devis ? '+plan.duplicates+' références déjà présentes seront conservées. Les ventes restaurées ne déduisent pas le stock une deuxième fois.'))return;
  if(!await save(plan.parts,plan.sales))return;
  try{await quoteWrite(mergeRecords(quoteRead(),plan.quotes))}catch(e){return alert('Stock et ventes restaurés. Devis non restaurés : conservez la sauvegarde et réessayez.')}
  alert('Sauvegarde restaurée. Les références existantes sont conservées.');
 }catch(e){alert(e.message||'Sauvegarde JSON invalide.')}
};

function validStock(p){
 return [p[6]??0,p[7]??0].every(n=>Number.isInteger(n)&&n>=0&&n<=999999999)&&
 (p[8]===undefined||Array.isArray(p[8])&&p[8].every(m=>Array.isArray(m)&&Number.isSafeInteger(m[0])&&Number.isSafeInteger(m[1])&&typeof m[2]==='string'))
}
$('mode').replaceChildren(new Option('Catalogue','all'))
$('mode').hidden=true
$('notice').textContent=''
$('status').insertAdjacentHTML('beforebegin',`
<style>
#overview{padding:16px;background:#173650;color:white;border-radius:13px;margin:14px 0;line-height:1.65}
#overview div{display:flex;gap:8px 20px;flex-wrap:wrap}
#overview b{color:#ffba80}
.stockActions{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-top:9px;font-size:13px}
.stockActions button{padding:6px 9px;font-size:13px}
#movement,#modal{max-height:92dvh;overflow:auto}
#journal{max-height:190px;overflow:auto;font-size:14px;overflow-wrap:anywhere}
#journal div{border-bottom:1px solid #dee5ec;padding:9px 0}
@media print{#overview,.stockActions{display:none}}
</style><div id=overview aria-live=polite></div>`)
const numberField=(id,label)=>'<label>'+label+'<input required type=number min=0 max=999999999 step=1 id='+id+'></label>'
$('gain').insertAdjacentHTML('beforebegin','<div class=line>'+numberField('initial','Quantité réelle en stock *')+numberField('threshold','Seuil d’alerte')+'</div><small id=initialHint></small><button type=button class="wide primary" id=entryFromEditor hidden>＋ Entrée de stock (achat)</button>')
$('entryFromEditor').onclick=()=>{const i=data.indexOf(editing);if(i<0)return alert('Référence introuvable.');$('modal').close();moveStock(i,1)}
document.body.insertAdjacentHTML('beforeend',`
<dialog id=movement><form id=moveForm>
<div class=line><h2 id=direction></h2><button type=button class=end onclick="$('movement').close()">✕</button></div>
<p id=balance></p>
<label>Quantité<input id=units type=number min=1 step=1 required></label>
<div id="purchaseFields" hidden>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:10px">
${numberField('entryBuy','Prix d’achat unitaire (DA) *')}
${numberField('entrySell','Prix de vente unitaire (DA) *')}
</div>
<small>Ces prix remplacent ceux de la fiche pour tout le stock de cette référence. Les ventes passées restent inchangées.</small>
<div style="background:#eef7f5;color:#13584d;border-radius:12px;padding:12px;margin:12px 0;overflow-wrap:anywhere" aria-live="polite">
Total d’achat · <b id="entryTotal"></b><br>
Marge brute prévisionnelle du lot · <b id="entryMargin"></b>
</div></div>
<label>Motif (facultatif)<input id=reason maxlength=120 placeholder="Achat, vente, retour…"></label>
<button class="wide primary">Valider le mouvement</button>
<h3>Historique de la pièce</h3><div id=journal></div></form></dialog>`)
function stockSummary(){
 const units=mine.reduce((n,p)=>n+(p[6]??0),0)
 const empty=mine.filter(p=>!p[6]).length
 const low=mine.filter(p=>p[6]>0&&p[6]<=p[7]).length
 $('overview').innerHTML='<strong>Gestion du stock</strong><div><span>Références <b>'+mine.length+'</b></span><span>Unités <b>'+units+'</b></span><span>Stock faible <b>'+low+'</b></span><span>Ruptures <b>'+empty+'</b></span></div>'
 const missing=mine.filter(p=>p[6]&&p[5]==null).length
 $('overview').innerHTML+='<details><summary>Valeur du stock au prix d’achat</summary>'+money(mine.reduce((sum,p)=>sum+(p[6]||0)*(p[5]||0),0))+(missing?' · Hors '+missing+' référence(s) sans prix d’achat':'')+'</details>'
 renderSalesSummary()
 if($('initialiseStock')){$('initialiseStock').hidden=!uninitialisedParts(mine).length;$('initialiseStock').textContent='Initialiser le stock ('+uninitialisedParts(mine).length+')'}
 $('status').textContent=ready?(lpSession?'Cloud':'Stock local')+' · Seule une vente validée ou un mouvement modifie les quantités.':'Stockage indisponible.'
}
function stockLine(p,i){
 const n=p[6]??0
 return '<div class=stockActions><strong style="color:'+(!n?'#b33526':n<=p[7]?'#995400':'#086556')+'">'+(!n?'Rupture · 0':(n<=p[7]?'Stock faible · ':'En stock · ')+n)+'</strong><button onclick="moveStock('+i+',1)">＋ Entrée (achat)</button><button '+(!n?'disabled':'')+' onclick="moveStock('+i+',-1)">Sortie</button><button class="primary" '+(!n?'disabled':'')+' onclick="quickSale('+i+')">Vendre</button></div>'
}
let moving,sign
function stockQuantity(p){
 const n=Number(p?.[6]??0);
 if(!Number.isSafeInteger(n)||n<0||n>999999999)throw Error('Quantité enregistrée invalide : '+(p?.[1]||''));
 return n;
}
function applyMovement(parts,ref,delta,note,now){
 if(!Number.isSafeInteger(delta)||!delta)throw Error('Saisissez une quantité entière supérieure à zéro.');
 const i=parts.findIndex(p=>key(p)===ref);
 if(i<0)throw Error('Cette référence est introuvable. Rechargez la page.');
 const old=parts[i],balance=stockQuantity(old)+delta;
 if(!Number.isSafeInteger(balance)||balance<0||balance>999999999)throw Error('Quantité incorrecte. Disponible : '+stockQuantity(old));
 const p=old.slice();p[6]=balance;
 if(p[7]==null)p[7]=0;
 if(p[8]!=null&&!Array.isArray(p[8]))throw Error('Historique invalide. Exportez une sauvegarde avant toute modification.');
 p[8]=[...(p[8]||[]),[now,delta,note]];
 if(!validStock(p))throw Error('La quantité ou le journal de stock existant est invalide.');
 const next=parts.slice();next[i]=p;return {next,balance,ref:old[1]};
}
let movementSnapshot
function purchaseValues(){
 const read=(id,min)=>{
  const input=$(id),value=Number(input.value)
  return input.value.trim()!==''&&Number.isSafeInteger(value)&&value>=min&&value<=Number(input.max)?value:null
 }
 const qty=read('units',1),buy=read('entryBuy',0),sell=read('entrySell',0)
 const total=qty==null||buy==null?null:BigInt(qty)*BigInt(buy)
 const margin=total==null||sell==null?null:BigInt(qty)*BigInt(sell)-total
 return {qty,buy,sell,total,margin}
}
function previewPurchase(){
 if(sign!==1)return
 const {total,margin}=purchaseValues()
 $('entryTotal').textContent=total==null?'—':money(total)
 $('entryMargin').textContent=margin==null?'—':money(margin)
 $('entryMargin').style.color=margin<0?'#ad3021':'inherit'
}
function moveStock(i,d){
 const item=data[i];if(!ready||!item)return alert('Stock indisponible.');
 moving=key(item);sign=d;
 let n;try{n=stockQuantity(item)}catch(e){return alert(e.message)}
 $('direction').textContent=d>0?'Entrée en stock · Achat':'Sortie de stock'
 $('balance').textContent=item[1]+' · '+item[0]+' · Disponible : '+n
 $('units').max=d>0?999999999-n:n
 $('units').value=1;$('reason').value=''
 movementSnapshot=JSON.stringify(item)
 $('purchaseFields').hidden=d!==1
 $('entryBuy').disabled=$('entrySell').disabled=d!==1
 $('entryBuy').value=d===1?(item[5]??''):''
 $('entrySell').value=d===1?(item[4]??''):''
 previewPurchase()
 $('journal').innerHTML=[...(Array.isArray(item[8])?item[8]:[])].reverse().map(([date,delta,note])=>'<div>'+new Date(date).toLocaleString('fr-FR')+' · <b>'+(delta>0?'+':'')+delta+'</b> '+esc(note)+'</div>').join('')||'Aucun mouvement.'
 $('movement').showModal()
}
for(const id of ['units','entryBuy','entrySell'])$(id).addEventListener('input',previewPurchase)
let movingBusy=false;
$('moveForm').onsubmit=async e=>{
 e.preventDefault();
 if(movingBusy||busy)return;
 movingBusy=true;
 const btn=$('moveForm').querySelector('button.primary');btn.disabled=true;
 try{
  if(!ready)throw Error('Stockage indisponible.');
  const ref=moving,snapshot=movementSnapshot,delta=sign*Number($('units').value)
  const purchase=sign===1?purchaseValues():null
  let note=$('reason').value.trim()||(delta>0?'Entrée stock':'Sortie stock')
  if(purchase){
   const {buy,sell,total,margin}=purchase
   if(margin==null)throw Error('Vérifiez la quantité et les deux prix unitaires.')
   note+=' · Achat/u '+money(buy)+' · Vente/u '+money(sell)+' · Total achat '+money(total)+' · Marge prévue '+money(margin)
  }
  const latest=await storage();
  if(!Array.isArray(latest))throw Error('Stockage indisponible.');
  if(JSON.stringify(latest)!==JSON.stringify(mine)){mine=latest;rebuild()}
  if(JSON.stringify(mine.find(p=>key(p)===ref))!==snapshot)throw Error('Fiche modifiée. Fermez puis rouvrez le mouvement pour vérifier les prix et le stock.')
  const result=applyMovement(mine,ref,delta,note,Date.now())
  if(purchase){
   const part=result.next.find(p=>key(p)===ref)
   part[5]=purchase.buy;part[4]=purchase.sell
  }
  if(await save(result.next)){
   $('feedback').textContent='Mouvement enregistré : '+result.ref+' — Disponible : '+result.balance;
   alert('Mouvement enregistré : '+result.ref+' — Disponible : '+result.balance);
  }
 }catch(err){alert(err.message||'Enregistrement impossible.')}finally{btn.disabled=false;movingBusy=false;}
}

const specs={
1:['Technologie|LCD|Incell|OLED|AMOLED|Super AMOLED','Montage|Avec châssis|Sans châssis','Couleur','Taille (pouces)'],
2:['Connectique|USB-C|Lightning|Micro-USB','Montage|À souder|Nappe|Carte de charge'],
3:['Capacité (mAh)','Tension (V)'],4:['Puissance (W)','Connectique','Charge rapide'],
5:['Position|Avant|Arrière','Résolution (MP)','Objectif'],7:['Couleur','Taille (pouces)'],
8:['Stockage (Go)','Mémoire (Go)','Réseau|4G|5G'],9:['Position|Interne|Externe'],
10:['Position|Haut|Bas'],11:['Fonction|Volume|Power|Charge|Écran|Empreinte|Interconnexion|Autre'],
12:['Couleur','Matière'],13:['Couleur','Matière'],14:['Couleur','Avec lentilles|Oui|Non'],15:['Type','Couleur','Connectique']}








const schema=id=>['Marque','Référence fabricant','Code-barres','Emplacement','État|Neuf|Occasion|Reconditionné','Qualité|Original|Service Pack|Compatible|Premium','Variante du téléphone',...(specs[id]||[])]
const titleOf=f=>f.split('|')[0]
const infoOf=p=>p[10]?.details||{}
function validDetails(p){
 const x=p[10]
 if(x==null)return true
 return x.details&&typeof x.details==='object'&&!Array.isArray(x.details)&&Object.entries(x.details).every(([k,v])=>schema(p[2]).some(f=>titleOf(f)===k)&&typeof v==='string'&&v.length<=100)&&Array.isArray(x.checked)&&x.checked.every(m=>typeof m==='string'&&p[3].split(',').map(t=>t.trim()).includes(m))
}
const selectedType=()=>+$('category').value
let draft={},visibleFields=[],confirmedModels=new Set()
function drawSpecs(){
 visibleFields.forEach((f,i)=>draft[titleOf(f)]=$('spec'+i).value)
 visibleFields=schema(selectedType())
 const camera=selectedType()===5
 const top=[]
 $('cameraFields').innerHTML=''
 $('cameraFields').style.display=camera?'grid':'none'
 $('cameraFields').oninput=()=>suggestTitle()
 $('specs').innerHTML=visibleFields.map((f,i)=>{
 if(!i)return ''
 const [name,...choices]=f.split('|')
 if(camera&&name==='Position'){
 top.push('<label>Position de la caméra<select id=spec'+i+'><option value="">Choisir la position</option><option value="Arrière">Arrière · خلفية</option><option value="Avant">Avant / Selfie · أمامية</option></select></label>')
 return ''
 }
 if(camera&&name==='Résolution (MP)'){
 top.push('<label>Résolution (MP)<input id=spec'+i+' maxlength=100 placeholder="Ex. 50" inputmode="decimal"></label>')
 return ''
 }
 return '<label>'+name+(choices.length?'<select id=spec'+i+'><option value="">—</option>'+choices.map(v=>'<option>'+v+'</option>').join('')+'</select>':'<input id=spec'+i+' maxlength=100 '+(i===1?'placeholder="Si différente du code interne"':'')+'>')+'</label>'
 }).join('')
 $('cameraFields').innerHTML=top.join('')
 visibleFields.forEach((f,i)=>$('spec'+i).value=draft[titleOf(f)]||'')
 suggestTitle()
}
function modelList(){return [...new Set($('models').value.split(/[,،;؛]/).map(t=>t.trim()).filter(Boolean))]}
function drawChecks(){
 checkPhoneFields()
 $('checks').replaceChildren()
}
function detailsForEditor(){
 let details={}
 visibleFields.forEach((f,i)=>{const v=$('spec'+i).value.trim();if(v)details[titleOf(f)]=v})

 return {details,checked:modelList().filter(m=>confirmedModels.has(m))}
}
function modelBadge(p,m){return esc(m)}
function specsText(p){
 return Object.entries(infoOf(p)).map(([k,v])=>k+' : '+v).join(' · ')
}
$('models').required=false
$('models').placeholder='Facultatif · ex. Galaxy A36 5G (SM-A366B)'


$('models').oninput=()=>{drawChecks();suggestTitle()}
$('q').placeholder='Référence, modèle, code-barres, iPhone, Galaxy…'
$('overview').insertAdjacentHTML('afterend',`<div class="stocknav"><select id=availability aria-label="Disponibilité"><option value="">Tout le stock</option><option value=in>Disponible</option><option value=low>Stock faible</option><option value=out>Rupture</option></select><button id=history>Journal du stock</button></div><dialog id=logbook><div class=line><h2>Mouvements</h2><button class=end onclick="$('logbook').close()">Fermer</button></div><input id=logQuery placeholder="Référence, motif ou date"><div id=logRows></div></dialog>
<style>
.filters button{display:inline-flex;align-items:center;gap:6px}
.drives{display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:10px;align-items:end;background:#eef4fa;padding:14px;border-radius:12px;flex:1 0 100%;margin-top:8px}
.drives label{margin:0;font-size:13px;font-weight:600;min-width:0}
.drives select{display:block;width:100%;min-width:0;background:white;padding:10px 6px;margin-top:5px}
#driveEditor{grid-template-columns:repeat(2,minmax(0,1fr))}
#specs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 12px;padding:12px;background:#f1f6fa;border-radius:10px;margin:14px 0}
#specs label{min-width:0;margin:5px 0;font-size:13px}
#specs input,#specs select{min-width:0;background:white}
#checks input{width:auto}
#checks{max-height:145px;overflow:auto}
#logRows section{padding:12px 0;border-bottom:1px solid #dae3ec;overflow-wrap:anywhere}
.stocknav{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
#overview summary{cursor:pointer;font-size:13px}
#logbook{max-height:85dvh}
@media print{.stocknav{display:none!important}}
</style>`)
$('availability').onchange=render
function listMoves(){
 const q=norm($('logQuery').value)
 const rows=mine.flatMap(p=>(p[8]||[]).map(([t,d,n])=>[t,d,n,p[1],p[0]])).sort((a,b)=>b[0]-a[0])
 $('logRows').innerHTML=rows.map(([t,d,n,r,name])=>{
 const date=new Date(t).toLocaleString('fr-FR')
 return norm([r,name,n,date].join(' ')).includes(q)?'<section><strong>'+esc(r)+' · '+(d>0?'+':'')+d+'</strong> '+esc(name)+'<br><small>'+date+' · '+esc(n)+'</small></section>':''
 }).join('')||'Aucun mouvement.'
}
$('history').onclick=()=>{$('logQuery').value='';listMoves();$('logbook').showModal()}
$('logQuery').oninput=listMoves

// Sales are stored in the same IndexedDB transaction as stock movements.
function dayKey(t){const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function makeSale(parts,basket,name,labor,discount,now,id){
 const entries=Object.entries(basket);
 if(!entries.length||![labor,discount].every(x=>Number.isFinite(x)&&x>=0))throw Error('Vérifiez le devis.');
 let rows=[];
 for(const [i,qty] of entries){
  const p=parts[i];if(!p||!Number.isSafeInteger(qty)||qty<=0||qty>(p[6]??0))throw Error(stockError(p,qty));
  rows.push({ref:p[1],name:p[0],qty,price:p[4],cost:p[5]??null});
 }
 const subtotal=rows.reduce((v,r)=>v+r.price*r.qty,0),total=subtotal+labor-discount;
 if(!Number.isFinite(total)||total<0)throw Error('Montant incorrect.');
 const purchase=rows.every(r=>r.cost!==null)?rows.reduce((v,r)=>v+r.cost*r.qty,0):null;
 const sale={id,time:now,day:dayKey(now),name:name||'Comptoir',rows,subtotal,labor,discount,total,purchase};
 if(!validSale(sale))throw Error('Montant incorrect ou hors limite.');
 const next=parts.map((p,i)=>{const qty=basket[i];if(!qty)return p;const copy=p.slice();copy[6]-=qty;copy[8]=[...(p[8]||[]),[now,-qty,'Vente '+id]];return copy;});
 return {sale,next};
}
function salesStats(day){const rows=sales.filter(s=>s.day===day);
 return {count:rows.length,total:rows.reduce((v,s)=>v+s.total,0),units:rows.reduce((v,s)=>v+s.rows.reduce((a,r)=>a+r.qty,0),0),gross:rows.every(s=>s.purchase!==null)?rows.reduce((v,s)=>v+s.subtotal-s.discount-s.purchase,0):null};
}
function marginPeriods(records,today){
 return [['Aujourd’hui',today],['Ce mois',today.slice(0,7)+'-01'],['Cette année',today.slice(0,4)+'-01-01']].map(([label,from])=>{
  let gross=0,net=0,missing=0
  for(const sale of records){
   if(sale.day<from||sale.day>today)continue
   const amount=grossSale(sale)
   if(amount===null)missing++
   else gross+=amount
   net+=sale.subtotal-sale.discount
  }
  return {label,from,gross:missing?null:gross,missing,rate:!missing&&net>0?100*gross/net:null}
 })
}
function showMarginPeriod(from){
 openView('history')
 $('salesSearch').value=''
 setSalesPeriod(from,dayKey(Date.now()))
}
function renderSalesSummary(){
 const box=$('saleOverview');if(!box)return;const today=dayKey(Date.now()),s=salesStats(today);
 box.innerHTML='<strong>Ventes du jour</strong><div class="saleNumbers"><span>Chiffre d’affaires <b>'+money(s.total)+'</b></span><span>Ventes <b>'+s.count+'</b></span><span>Pièces vendues <b>'+s.units+'</b></span></div>';
 const cards=marginPeriods(sales,today).map(({label,from,gross,missing,rate})=>{
  const caption=missing?missing+' vente(s) sans coût':rate===null?'—':rate.toLocaleString('fr-FR',{maximumFractionDigits:2})+' %'
  return '<button type="button" onclick="showMarginPeriod(\''+from+'\')" style="min-width:0;text-align:left;background:#f1f6fa;color:#223a50;padding:12px;overflow-wrap:anywhere">'+label+'<b style="color:'+(missing?'#905800':gross<0?'#ad3021':'#086556')+'">'+(missing?'Incomplète':money(gross))+'</b><small>'+caption+'</small></button>'
 }).join('')
 box.insertAdjacentHTML('beforeend','<strong>Marge brute sur les pièces</strong><div class="saleNumbers">'+cards+'</div><small>Après remises, hors main-d’œuvre et frais. Pourcentage sur les ventes nettes de pièces. Cliquez pour voir les ventes.</small>')
}
$('overview').insertAdjacentHTML('afterend',`<section id="salesPanel"><div id="saleOverview"></div><button id="salesHistory">Historique des ventes</button></section>
<dialog id="salesDialog"><div class="salesTitle"><div><small>LOUEST PARTS · TÉLÉPHONIE</small><h2>Historique des ventes</h2><p>Consultez vos transactions et les résultats de la période.</p></div><button class="end" onclick="$('salesDialog').close()">Fermer ✕</button></div>
<div class="salesFilters"><label>Rechercher<input type="search" id="salesSearch" placeholder="Client, référence, pièce, n° de vente"></label><label>Du<input type="date" id="salesFrom"></label><label>Au<input type="date" id="salesTo"></label></div>
<div class="salesActions"><button id="todaySales">Aujourd’hui</button><button id="monthSales">Ce mois</button><button id="yearSales">Cette année</button><button id="allSales">Toutes les dates</button><button id="exportSales" class="primary end">Exporter CSV</button></div>
<div id="salesKPIs" class="salesKPIs"></div>
<div class="salesTableWrap"><table class="salesTable"><thead><tr><th>Vente</th><th>Date / heure</th><th>Client</th><th>Pièces</th><th>Total (DA)</th><th>Marge pièces (DA)</th><th></th></tr></thead><tbody id="salesRows"></tbody></table></div><p id="salesTotal" role="status"></p></dialog>
<style>
#salesPanel{background:#fff;border:1px solid #e0e5ed;border-radius:13px;padding:16px;margin:12px 0}#saleOverview strong{font-size:19px}.saleNumbers{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:12px;margin:12px 0}.saleNumbers span{font-size:12px;color:#596b82}.saleNumbers b{display:block;font-size:19px;color:#086556;margin-top:5px}#salesDialog{width:min(96vw,1120px);max-height:92dvh;overflow:auto;padding:24px;background:#f7f9fc}.salesTitle{display:flex;align-items:flex-start;gap:12px}.salesTitle small{font-size:11px;font-weight:800;letter-spacing:1px;color:#b94a00}.salesTitle h2{margin-top:6px;font-size:27px}.salesTitle p{margin:6px 0;color:#596b82;font-size:14px}.salesFilters{display:grid;grid-template-columns:minmax(180px,2fr) repeat(2,minmax(130px,1fr));gap:10px}.salesFilters label{min-width:0;margin:12px 0 6px}.salesActions{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 14px}.salesKPIs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:14px 0}.salesKPIs>div{background:#fff;border:1px solid #dce2ea;border-radius:12px;padding:13px}.salesKPIs small{display:block;font-size:12px}.salesKPIs b{display:block;font-size:21px;color:#183650;margin-top:6px;overflow-wrap:anywhere}.salesTableWrap{overflow:auto;max-height:45dvh;border:1px solid #dce2ea;border-radius:12px;background:#fff}.salesTable{border-collapse:collapse;width:100%;min-width:760px;font-size:14px}.salesTable th{position:sticky;top:0;background:#183650;color:#fff;text-align:left;font-size:12px;padding:13px;white-space:nowrap}.salesTable td{padding:13px;border-bottom:1px solid #e7ebf1;vertical-align:top}.salesTable td:nth-child(5),.salesTable td:nth-child(6){white-space:nowrap;font-weight:bold}.salesTable td button{padding:7px 10px;font-size:12px}.salesDetail td{background:#f0f5fa}.saleLines{width:100%;font-size:13px}.saleLines td{padding:8px;border-bottom:1px solid #dce2ea;white-space:normal!important;font-weight:normal!important}.salesTable tbody tr:nth-child(4n+1){background:#fbfcfe}#salesTotal{font-size:13px;color:#596b82}#checkout{margin:8px 0}@media(max-width:650px){#salesDialog{padding:14px}.salesTitle h2{font-size:22px}.salesFilters{grid-template-columns:repeat(2,minmax(0,1fr))}.salesFilters label:first-child{grid-column:1/-1}.salesKPIs{grid-template-columns:repeat(2,minmax(0,1fr))}.salesKPIs b{font-size:17px}}@media print{#salesPanel,#checkout,#salesDialog{display:none!important}}</style>`);
let filteredSales=[];
function filterSalesRecords(records,query,from,to){
 const words=query.trim().split(/\s+/).map(norm).filter(Boolean);
 if(from&&to&&from>to)return [];
 return records.filter(s=>(!from||s.day>=from)&&(!to||s.day<=to)&&words.every(q=>norm([s.id,s.name,...s.rows.flatMap(r=>[r.ref,r.name])].join(' ')).includes(q))).sort((a,b)=>b.time-a.time);
}
function grossSale(s){return s.purchase==null?null:s.subtotal-s.discount-s.purchase;}
function summarizeSales(rows){return {total:rows.reduce((v,s)=>v+s.total,0),count:rows.length,units:rows.reduce((v,s)=>v+s.rows.reduce((a,r)=>a+r.qty,0),0),gross:rows.every(s=>grossSale(s)!==null)?rows.reduce((v,s)=>v+grossSale(s),0):null};}
function renderSalesHistory(){
 const from=$('salesFrom').value,to=$('salesTo').value;
 filteredSales=filterSalesRecords(sales,$('salesSearch').value,from,to);
 const totals=summarizeSales(filteredSales);
 $('salesKPIs').innerHTML=[['Chiffre d’affaires',money(totals.total)],['Ventes',totals.count],['Pièces vendues',totals.units],['Marge brute pièces',totals.gross===null?'Incomplète':money(totals.gross)]].map(([k,v])=>'<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>').join('');
 $('salesRows').innerHTML=filteredSales.map((s,i)=>{
 const margin=grossSale(s),date=new Date(s.time),quantity=s.rows.reduce((a,r)=>a+r.qty,0);
 return '<tr><td><b>'+esc(s.id)+'</b></td><td>'+esc(date.toLocaleDateString('fr-FR'))+'<br><small>'+esc(date.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}))+'</small></td><td>'+esc(s.name)+'</td><td>'+quantity+'</td><td>'+money(s.total)+'</td><td>'+(margin===null?'Non disponible':money(margin))+'</td><td><button aria-expanded="false" onclick="toggleSaleDetail('+i+',this)">Détails</button></td></tr><tr class="salesDetail" id="saleDetail'+i+'" hidden><td colspan="7"><table class="saleLines">'+s.rows.map(r=>'<tr><td><b>'+esc(r.ref)+'</b><br>'+esc(r.name)+'</td><td>'+r.qty+' × '+money(r.price)+'</td><td>'+money(r.qty*r.price)+'</td></tr>').join('')+'</table><p><b>Pièces :</b> '+money(s.subtotal)+' · <b>Main-d’œuvre :</b> '+money(s.labor)+' · <b>Remise :</b> '+money(s.discount)+' · <b>Total :</b> '+money(s.total)+'</p></td></tr>';
 }).join('')||'<tr><td colspan="7" class="empty">Aucune vente pour ces critères.</td></tr>';
 $('salesTotal').textContent=from&&to&&from>to?'La date de début doit précéder la date de fin.':totals.count+' vente(s) · '+money(totals.total)+' · Marge brute pièces hors main-d’œuvre (prix d’achat requis).';
 $('exportSales').disabled=!filteredSales.length;
}
function toggleSaleDetail(i,btn){const row=$('saleDetail'+i);row.hidden=!row.hidden;btn.setAttribute('aria-expanded',String(!row.hidden));btn.textContent=row.hidden?'Détails':'Masquer'}
async function listSales(){try{if(lpSession&&!busy&&!Object.keys(cart).length)await lpDashboard();sales=await readSales()}catch{return alert('Historique indisponible.')};renderSalesSummary();renderSalesHistory()}
function setSalesPeriod(from,to){$('salesFrom').value=from;$('salesTo').value=to;renderSalesHistory()}
$('salesHistory').onclick=()=>openView('history');
$('salesSearch').oninput=renderSalesHistory;$('salesFrom').onchange=$('salesTo').onchange=renderSalesHistory;
$('todaySales').onclick=()=>setSalesPeriod(dayKey(Date.now()),dayKey(Date.now()));
$('monthSales').onclick=()=>setSalesPeriod(dayKey(Date.now()).slice(0,7)+'-01',dayKey(Date.now()));
$('yearSales').onclick=()=>setSalesPeriod(dayKey(Date.now()).slice(0,4)+'-01-01',dayKey(Date.now()));
$('allSales').onclick=()=>setSalesPeriod('','');
$('exportSales').onclick=()=>{
 const cell=x=>{let s=String(x??'');if(typeof x==='string'&&/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const lines=[['Vente','Date','Client','Articles','Quantité totale','Sous-total pièces DA','Main-d’œuvre DA','Remise DA','Total vente DA','Marge brute pièces DA'],...filteredSales.map(s=>[s.id,s.day,s.name,s.rows.map(r=>r.ref+' × '+r.qty+' ('+r.name+')').join(' | '),s.rows.reduce((a,r)=>a+r.qty,0),s.subtotal,s.labor,s.discount,s.total,grossSale(s)])].map(r=>r.map(cell).join(';')).join('\n');
 const url=URL.createObjectURL(new Blob(['\uFEFF'+lines],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='Louest-Phones-ventes-'+dayKey(Date.now())+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
};
$('archive').insertAdjacentHTML('afterend','<button id=checkout class="wide dark">Valider la vente · Déduire du stock</button>');
$('checkout').onclick=async()=>{
 if(busy||!ready)return;
 calc();
 if($('printbtn').disabled)return alert('Vérifiez le devis.');
 $('checkout').disabled=true;
 // Refresh the stock before validation; IndexedDB still protects the atomic write from races.
 try{
  const latest=await storage();
  if(!Array.isArray(latest))throw Error('Stock indisponible.');
  if(JSON.stringify(latest)!==JSON.stringify(mine)){mine=latest;rebuild();$('checkout').disabled=false;return alert('Le stock a changé. Vérifiez les quantités actualisées et confirmez à nouveau.')}
 }catch(e){$('checkout').disabled=false;return alert('Impossible de relire le stock. Rechargez la page.')}
 const now=Date.now(),id='V-'+now+'-'+Math.random().toString(36).slice(2,8);
 let result;try{result=makeSale(mine,cart,$('client').value.trim(),Number($('labor').value),Number($('discount').value),now,id)}catch(e){
 $('checkout').disabled=false;
 const shortage=Object.entries(cart).find(([i,n])=>mine[i]&&n>(mine[i][6]??0));
 if(shortage&&confirm(e.message+'\n\nAvez-vous réellement cette pièce et souhaitez-vous enregistrer une entrée de stock maintenant ?'))moveStock(Number(shortage[0]),1);
 else if(!shortage)alert(e.message);
 return;
 }
 if(!confirm('Confirmer la vente de '+money(result.sale.total)+' ? Les pièces seront déduites du stock.'+(lpSession&&(lpConnection==='offline'||lpState?.pending)?'\nVente provisoire hors ligne : elle sera synchronisée au retour du réseau, sauf conflit avec un autre appareil.':''))){$('checkout').disabled=false;return;}
 try{if(await save(result.next,result.sale)){reset();$('client').value='';$('feedback').textContent='Vente '+id+(lpState?.pending?' enregistrée sur cet appareil · synchronisation en attente.':' enregistrée. Stock et ventes du jour actualisés.')}}finally{$('checkout').disabled=false;}
};
// Existing catalogue cards which never had a stock movement can be initialized explicitly.
function uninitialisedParts(parts){return parts.filter(p=>(p[6]??0)===0&&(p[8]==null||Array.isArray(p[8])&&!p[8].length))}
$('history').insertAdjacentHTML('afterend','<button class="primary" id="initialiseStock">Initialiser le stock</button>');
document.body.insertAdjacentHTML('beforeend',`<dialog id="initialiseDialog"><form id="initialiseForm"><div class="line"><h2>Initialiser les pièces existantes</h2><button type="button" class="end" onclick="$('initialiseDialog').close()">Fermer</button></div><p>Uniquement les fiches à zéro sans aucun mouvement. Cochez les pièces réellement présentes et indiquez leur quantité.</p><div id="initialiseRows"></div><button type="submit" class="wide primary">Enregistrer les quantités sélectionnées</button></form></dialog><style>#initialiseDialog{max-height:90dvh;overflow:auto}#initialiseRows .initialiseRow{display:grid;grid-template-columns:auto 1fr 90px;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #e8edf3}#initialiseRows input[type=checkbox]{width:auto}#initialiseRows input[type=number]{width:90px}</style>`);
let initialRefs=[];
$('initialiseStock').onclick=()=>{
 const rows=uninitialisedParts(mine);if(!rows.length)return alert('Aucune fiche à initialiser.');
 initialRefs=rows.map(key);
 $('initialiseRows').innerHTML=rows.map((p,i)=>'<div class="initialiseRow"><input type="checkbox" id="initCheck'+i+'" checked aria-label="Sélectionner '+esc(p[1]).replaceAll('"','&quot;')+'"><div><b>'+esc(p[1])+'</b><br><small>'+esc(p[0])+'</small></div><input type="number" min="1" max="999999999" step="1" value="1" id="initQty'+i+'" aria-label="Quantité"></div>').join('');
 $('initialiseDialog').showModal();
};
$('initialiseForm').onsubmit=async e=>{
 e.preventDefault();if(busy||movingBusy)return;
 const selected=initialRefs.map((ref,i)=>({ref,qty:Number($('initQty'+i).value),selected:$('initCheck'+i).checked})).filter(x=>x.selected);
 if(!selected.length)return alert('Sélectionnez au moins une pièce.');
 if(!confirm('Confirmez que les '+selected.length+' référence(s) sélectionnée(s) sont réellement disponibles ? Les quantités seront enregistrées.'))return;
 movingBusy=true;
 try{
  const latest=await storage();if(!Array.isArray(latest))throw Error('Stock indisponible.');
  if(JSON.stringify(latest)!==JSON.stringify(mine)){mine=latest;rebuild();}
  const ok=new Set(uninitialisedParts(mine).map(key));
  if(selected.some(x=>!ok.has(x.ref)))throw Error('Le stock a changé. Fermez puis rouvrez cette fenêtre.');
  let next=mine;
  for(const x of selected)next=applyMovement(next,x.ref,x.qty,'Stock initial confirmé',Date.now()).next;
  if(await save(next)){$('initialiseDialog').close();alert('Stock initial enregistré : '+selected.length+' référence(s).')}
 }catch(e){alert(e.message||'Initialisation impossible.')}finally{movingBusy=false;}
};
window.addEventListener('focus',()=>{if(!ready)return;if(lpSession){lpDashboard();return}
 readSales().then(x=>{if(!lpSession){sales=x;renderSalesSummary()}}).catch(()=>{})});
// Workspaces keep the same catalogue, basket and local IndexedDB data.
const workspace=document.querySelector('main'), catalogue=workspace.querySelector('section');
workspace.id='appWorkspace';catalogue.id='catalogWorkspace';
const header=document.querySelector('header');
header.insertAdjacentHTML('beforeend',`<div class="workspaceNav"><button aria-label="Tableau de bord" data-view="dashboard" aria-current="page" onclick="openView('dashboard')"><span class="navIcon" aria-hidden="true">▦</span> <span class="navFull">Tableau de bord</span><span class="navShort" aria-hidden="true">Accueil</span></button><button aria-label="Gestion du stock" data-view="stock" onclick="openView('stock')"><span class="navIcon" aria-hidden="true">▤</span> <span class="navFull">Gestion du stock</span><span class="navShort" aria-hidden="true">Stock</span></button><button aria-label="Vente / Devis" data-view="sale" onclick="openView('sale')"><span class="navIcon" aria-hidden="true">＋</span> <span class="navFull">Vente / Devis</span><span class="navShort" aria-hidden="true">Vente</span></button><button aria-label="Historique" data-view="history" onclick="openView('history')"><span class="navIcon" aria-hidden="true">◷</span> <span class="navFull">Historique</span><span class="navShort" aria-hidden="true">Historique</span></button></div>`);
header.querySelector('button.primary').onclick=()=>{openView('stock');edit()};
header.querySelector('nav button:last-child').onclick=()=>{openView('sale');$('quote').scrollIntoView({behavior:'smooth'})};
workspace.insertAdjacentHTML('beforebegin',`<section id="dashboardWorkspace"><div class="dashboardHeading"><div><small>LOUEST PARTS · TÉLÉPHONIE</small><h1>Tableau de bord</h1><p>Vue d’ensemble de votre activité et du stock.</p></div><button class="primary" onclick="openView('sale')">＋ Nouvelle vente</button></div><div id="dashboardGrid"></div><div class="dashboardShortcuts"><button onclick="openView('stock')"><b>Gestion du stock</b><small>Pièces, entrées, sorties et alertes</small></button><button onclick="openView('sale')"><b>Ventes et devis</b><small>Rechercher, préparer et valider</small></button><button onclick="openView('history')"><b>Historique des ventes</b><small>Transactions, recherche et export CSV</small></button></div></section>`);
$('dashboardGrid').append($('overview'),$('salesPanel'));
const oldHistory=$('salesDialog'),historyPage=document.createElement('section');historyPage.id='salesDialog';historyPage.className='historyWorkspace';
while(oldHistory.firstChild)historyPage.append(oldHistory.firstChild);
oldHistory.replaceWith(historyPage);
workspace.insertAdjacentElement('afterend',historyPage);
historyPage.querySelector('.salesTitle button').textContent='Retour au tableau de bord';historyPage.querySelector('.salesTitle button').onclick=()=>openView('dashboard');
const catalogTitle=catalogue.querySelector('h1'),catalogIntro=catalogue.querySelector('.muted');
let historyStarted=false;
function openView(view){
 if(!['dashboard','stock','sale','history'].includes(view))view='dashboard';
 document.body.dataset.view=view;
 if(ready){if(view==='dashboard')renderSalesSummary();lpDashboard();}
 document.querySelectorAll('.workspaceNav button').forEach(b=>{if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 catalogTitle.textContent=view==='sale'?'Nouvelle vente / Devis':'Gestion du stock';
 catalogIntro.textContent=view==='sale'?'Recherchez une pièce, ajoutez-la au devis, puis confirmez la vente.':'Gérez les pièces, leurs références et les quantités disponibles.';
 if(view==='history'&&ready){
  if(!historyStarted){$('salesSearch').value='';$('salesFrom').value=dayKey(Date.now());$('salesTo').value=dayKey(Date.now());historyStarted=true;}
  listSales()
 }
 window.scrollTo({top:0,behavior:'instant'});
}
document.head.insertAdjacentHTML('beforeend',`<style>
body[data-view] header nav{max-width:1310px;padding:0 4%}
.workspaceNav{display:flex;gap:7px;max-width:1310px;margin:0 auto;padding:0 4% 14px;overflow-x:auto;scrollbar-width:thin}
.workspaceNav button{background:transparent!important;border:1px solid #3b4c61!important;color:#e5edf5!important;white-space:nowrap;font-size:14px;padding:11px 15px}
.workspaceNav button[aria-current=page]{background:#ff7932!important;color:#182537!important;border-color:#ff7932!important}
#dashboardWorkspace,.historyWorkspace{max-width:1310px;margin:0 auto;padding:30px 4% 60px}
.dashboardHeading{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:20px}
.dashboardHeading small{color:#b94a00;font-size:11px;font-weight:800;letter-spacing:1px}
.dashboardHeading h1{margin:9px 0}
.dashboardHeading p{margin:0;color:#596b82}
.dashboardHeading button{white-space:nowrap}
#dashboardGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
#dashboardGrid #overview,#dashboardGrid #salesPanel{margin:0;min-width:0;padding:20px;height:100%;box-shadow:0 5px 20px #162d3808}
#dashboardGrid #overview div{margin-top:16px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
#dashboardGrid #overview div span{color:#e6eef6;font-size:13px}
#dashboardGrid #overview div b{display:block;font-size:25px}
#dashboardGrid #overview details{margin-top:14px}
.dashboardShortcuts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:18px}
.dashboardShortcuts button{text-align:left;background:#fff;border:1px solid #dce2ea;padding:18px;border-radius:14px;min-height:90px}
.dashboardShortcuts b{display:block;font-size:18px;margin-bottom:6px}
.dashboardShortcuts small{display:block;font-weight:400}
body:not([data-view=dashboard]) #dashboardWorkspace,body:not([data-view=history]) .historyWorkspace,body[data-view=dashboard] #appWorkspace,body[data-view=history] #appWorkspace{display:none!important}
body[data-view=stock] #appWorkspace{grid-template-columns:minmax(0,1fr)}
body[data-view=stock] #quote,body[data-view=stock] #results .add{display:none!important}
body[data-view=sale] #catalogWorkspace>.tools,body[data-view=sale] #results .edit,body[data-view=sale] #results .stockActions button,body[data-view=sale] #history,body[data-view=sale] #initialiseStock{display:none!important}
body[data-view=sale] #results .stockActions{font-size:13px}
.historyWorkspace#salesDialog{position:static;width:100%;max-height:none;overflow:visible;padding:28px 4% 60px;border:none;background:transparent;box-shadow:none}
.historyWorkspace .salesTableWrap{max-height:none}
body.review #dashboardWorkspace,body.review .historyWorkspace,body.review #mobileBasketShortcut{display:none!important}
@media(max-width:760px){#dashboardGrid,.dashboardShortcuts{grid-template-columns:1fr}.workspaceNav{padding-bottom:10px}.workspaceNav button{padding:9px 10px;font-size:13px}.dashboardHeading{align-items:flex-start;flex-wrap:wrap}.dashboardHeading h1{font-size:26px}.dashboardHeading button{white-space:normal}.historyWorkspace#salesDialog{padding:18px 4% 40px}}
@media print{#dashboardWorkspace,.historyWorkspace,.workspaceNav{display:none!important}}
</style>`);
openView('dashboard');
// Touch-first small-screen layout. All desktop views and data stay unchanged.
document.body.insertAdjacentHTML('beforeend','<button id="mobileBasketShortcut" type="button" onclick="openView(\'sale\');$(\'quote\').scrollIntoView({behavior:\'smooth\',block:\'start\'})">Mon devis <span id="mobileBasketQty">0</span></button>');
document.head.insertAdjacentHTML('beforeend',`<style>
#mobileBasketShortcut{display:none}
@media screen and (max-width:930px){
html{max-width:100%;-webkit-text-size-adjust:100%}
body{max-width:100%;margin:0}
header{width:100%}
body[data-view] header nav{display:grid;grid-template-columns:30px minmax(0,1fr) minmax(0,1fr);gap:8px;height:auto;max-width:100%;padding:12px 14px 8px}
header nav svg{width:28px;height:32px;grid-column:1;grid-row:1}
header nav strong{grid-column:2/4;grid-row:1;font-size:23px;line-height:1.2;letter-spacing:-.6px}
header nav button{min-height:42px;font-size:13px;padding:9px 8px;white-space:normal;overflow-wrap:anywhere;margin:0}
header nav button.primary{grid-column:1/3;grid-row:2}
header nav button:last-child{grid-column:3;grid-row:2}
.workspaceNav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));padding:6px 14px 12px;gap:7px;overflow:visible;width:100%}
.workspaceNav button{min-height:44px;font-size:13px;line-height:1.2;padding:9px 7px;white-space:normal;text-align:center}
#dashboardWorkspace,.historyWorkspace#salesDialog,#appWorkspace{width:100%;max-width:100%;padding:18px 12px 80px;margin:0}
#appWorkspace{grid-template-columns:minmax(0,1fr)!important;gap:18px}
#catalogWorkspace,#dashboardWorkspace,#quote,#dashboardGrid,#salesPanel,#overview,#results{min-width:0;max-width:100%}
h1{font-size:24px;line-height:1.2;overflow-wrap:anywhere}
.dashboardHeading{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.dashboardHeading button{width:100%;min-height:44px}
#dashboardGrid,.dashboardShortcuts{grid-template-columns:minmax(0,1fr);gap:12px}
#dashboardGrid #overview,#dashboardGrid #salesPanel{padding:16px}
#dashboardGrid #overview div{gap:10px}
#dashboardGrid #overview div b{font-size:23px}
.saleNumbers{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.saleNumbers span{font-size:12px;overflow-wrap:anywhere}
.saleNumbers b{font-size:19px;line-height:1.2;overflow-wrap:anywhere}
#salesHistory{width:100%;min-height:44px}
.dashboardShortcuts button{min-height:72px;padding:14px}
.search{margin:16px 0 12px;padding:6px 8px;min-width:0}
.search input{min-width:0;font-size:16px;padding:10px 5px}
.search svg{flex:0 0 23px}
.filters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-bottom:12px}
.filters button{min-height:42px;justify-content:flex-start;text-align:left;border-radius:10px;padding:8px 10px;white-space:normal;font-size:13px;overflow-wrap:anywhere}
.filters .drives{grid-column:1/-1;grid-template-columns:repeat(2,minmax(0,1fr));margin:3px 0 0;padding:10px}
.stocknav{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
.stocknav select{grid-column:1/-1;width:100%;min-height:44px;font-size:16px}
.stocknav button{min-height:44px;font-size:13px;padding:9px 7px;white-space:normal;overflow-wrap:anywhere}
#catalogWorkspace>.line{display:flex;flex-wrap:wrap;gap:8px}
#sort{max-width:100%;min-height:40px;font-size:14px;padding:8px}
#results{border:none;background:transparent;box-shadow:none;overflow:visible}
#results .row{display:grid;grid-template-columns:52px minmax(0,1fr);gap:9px;position:relative;background:#fff;border:1px solid #e0e5ed!important;border-radius:13px;margin:0 0 10px;padding:12px;min-width:0;box-shadow:0 2px 10px #18253708}
#results .row .pic{width:52px;height:52px;grid-column:1;grid-row:1}
#results .row .info{grid-column:2;grid-row:1;min-width:0;width:auto;overflow-wrap:anywhere}
#results .row .info>b{font-size:15px;line-height:1.3}
#results .row .info small{font-size:12px}
#results .row .ref{font-size:12px}
#results .row .price{grid-column:1/-1;grid-row:auto;justify-self:end;font-size:17px;margin:0}
#results .row>.edit{grid-column:1/-1;margin:0;min-height:42px;border:1px solid #dce2ea;border-radius:9px;width:100%;text-align:center}
#results .row>.primary{grid-column:1/-1;min-height:44px}
#results .stockActions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:10px}
#results .stockActions strong{grid-column:1/-1;font-size:13px;letter-spacing:0}
#results .stockActions button{white-space:normal;font-size:12px;min-height:40px;padding:7px 4px;overflow-wrap:anywhere}
#results .stockActions button.primary{grid-column:1/-1}
body[data-view=sale] #results .row{grid-template-columns:minmax(0,1fr) 54px;align-items:center}
body[data-view=sale] #results .row .pic{display:none}
body[data-view=sale] #results .row .info{grid-column:1/-1;grid-row:1}
body[data-view=sale] #results .row .price{grid-column:1;grid-row:2;justify-self:start}
body[data-view=sale] #results .row .add{grid-column:2;grid-row:2;min-height:44px;width:54px;padding:7px;font-size:25px}
body[data-view=sale] #results .stockActions{display:block}
#catalogWorkspace>.tools{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#catalogWorkspace>.tools button{min-height:44px;font-size:12px;padding:9px 6px;white-space:normal;overflow-wrap:anywhere}
#quote{width:100%;padding:16px;position:static;scroll-margin-top:12px}
#quote h2{font-size:20px}
#quote input{font-size:16px}
#quote .item .line{gap:8px}
#quote .item .line button{width:44px;min-height:42px;padding:8px}
#quote .item .line b{min-width:0;overflow-wrap:anywhere}
#quote footer{gap:10px;min-width:0}
#quote footer label{flex:1;line-height:1.2}
#quote footer input{width:100px;max-width:42%}
#quote .wide{min-height:44px}
#mobileBasketShortcut{display:none}
body[data-view=sale] #mobileBasketShortcut{display:flex;align-items:center;justify-content:space-between;position:fixed;bottom:max(10px,env(safe-area-inset-bottom));left:12px;right:12px;width:calc(100% - 24px);min-height:49px;padding:11px 17px;background:#152941;color:#fff;border:0;border-radius:12px;box-shadow:0 5px 24px #10243b55;z-index:8;font-size:15px}
#mobileBasketQty{background:#ff7932;color:#181e2b;border-radius:16px;min-width:28px;padding:4px 8px;font-weight:800}
#salesDialog .salesTitle{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
#salesDialog .salesTitle button{width:100%;min-height:44px;margin:0}
.salesFilters{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.salesFilters input{font-size:16px;min-width:0;width:100%;padding:10px 7px}
.salesActions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.salesActions button{min-height:44px;font-size:13px;margin:0;white-space:normal}
.salesKPIs{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.salesKPIs>div{padding:12px;min-width:0}
.salesKPIs b{font-size:18px}
.salesTableWrap{overflow:visible;border:none;background:transparent;max-width:100%}
.salesTable{width:100%;min-width:0;display:block;font-size:14px}
.salesTable>thead{display:none}
.salesTable>tbody{display:block;width:100%}
.salesTable>tbody>tr:not(.salesDetail){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 10px;padding:12px;margin:0 0 8px;border:1px solid #dce2ea;border-radius:12px;background:#fff}
.salesTable>tbody>tr:not(.salesDetail)>td{display:block;border:0;padding:7px 0;min-width:0;white-space:normal;overflow-wrap:anywhere}
.salesTable>tbody>tr:not(.salesDetail)>td:nth-child(1){grid-column:1/-1;font-size:13px;border-bottom:1px solid #e0e5ed}
.salesTable>tbody>tr:not(.salesDetail)>td:nth-child(2)::before{content:'Date / heure'}
.salesTable>tbody>tr:not(.salesDetail)>td:nth-child(3)::before{content:'Client'}
.salesTable>tbody>tr:not(.salesDetail)>td:nth-child(4)::before{content:'Pièces'}
.salesTable>tbody>tr:not(.salesDetail)>td:nth-child(5)::before{content:'Total'}
.salesTable>tbody>tr:not(.salesDetail)>td:nth-child(6)::before{content:'Marge brute'}
.salesTable>tbody>tr:not(.salesDetail)>td:nth-child(n+2):nth-child(-n+6)::before{display:block;color:#596b82;font-size:12px;font-weight:400;margin-bottom:3px}
.salesTable>tbody>tr:not(.salesDetail)>td:nth-child(7){grid-column:1/-1}
.salesTable>tbody>tr:not(.salesDetail)>td:nth-child(7)>button{width:100%;min-height:42px}
.salesTable>tbody>tr:not(.salesDetail)>td[colspan]{grid-column:1/-1;text-align:center}
.salesTable>tbody>tr.salesDetail:not([hidden]){display:block;background:#eaf1f8;border-radius:10px;padding:10px;margin:0 0 10px}
.salesTable>tbody>tr.salesDetail>td{display:block;width:100%;padding:0;min-width:0;overflow-wrap:anywhere}
.salesTable>tbody>tr.salesDetail[hidden]{display:none!important}
.saleLines,.saleLines tbody,.saleLines tr,.saleLines td{display:block;width:100%;min-width:0;text-align:left;overflow-wrap:anywhere}
.saleLines td{padding:5px 3px!important;border-bottom:0!important}
dialog,#modal,#movement,#logbook,#initialiseDialog{width:calc(100vw - 20px);max-width:calc(100vw - 20px);padding:16px;max-height:90dvh;margin:auto;overflow:auto}
dialog input,dialog select,dialog textarea{font-size:16px;min-width:0}
#editor .dzgrid,#specs,#driveEditor{grid-template-columns:minmax(0,1fr)!important;gap:8px}
#editor .line:not(:first-child){flex-wrap:wrap}
#editor .line label{flex:1 1 100%;width:100%}
#editor #code{flex:1;min-width:0}
#editor #makeRef{flex:0 0 auto}
#initialiseRows .initialiseRow{grid-template-columns:22px minmax(0,1fr) 68px;gap:8px}
#initialiseRows input[type=number]{width:68px;min-width:0;padding:8px 4px}
#receipt{max-width:100%;padding:15px;overflow-wrap:anywhere}
}
@media screen and (max-width:360px){header nav strong{font-size:20px}.workspaceNav button{font-size:12px}.dashboardHeading h1{font-size:23px}#dashboardGrid #overview,#dashboardGrid #salesPanel{padding:12px}#results .row{grid-template-columns:42px minmax(0,1fr);padding:9px;gap:7px}#results .row .pic{width:42px;height:42px}#quote{padding:12px}.salesKPIs b{font-size:16px}}
@media print{#mobileBasketShortcut{display:none!important}}
</style>`);

// One private inventory per Supabase Auth identity. Keep credentials scoped to this tab.
const lpUrl='https://jfyisxycvmzofbqxjjrg.supabase.co', lpKey='sb_publishable_3hAsu_mU4YsVVb72nq6Bzg_IVRUX7Yr'
let lpSession=null,lpVersion=0
async function lpRequest(path,body,session,method='POST'){
 const headers={apikey:lpKey,'Content-Type':'application/json'}
 if(session){headers.Authorization='Bearer '+session.access_token;headers.Prefer='return=representation'}
 let response;try{response=await fetch(lpUrl+path,{method,headers,body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(12000)})}catch(e){throw Object.assign(Error('Connexion indisponible'),{network:true})}
 if(response.status>=500||response.status===429)throw Object.assign(Error('Service cloud temporairement indisponible'),{network:true})
 if(response.status===409)throw Error('stale')
 if(!response.ok){
  const err=await response.json().catch(()=>({}))
  if(path.includes('grant_type=refresh_token')&&[400,401,403].includes(response.status)&&!['over_request_rate_limit','request_timeout'].includes(err.error_code))throw Object.assign(Error('Session expirée'),{expired:true})
  if(path.startsWith('/rest/')&&response.status===401)throw Object.assign(Error('Session expirée'),{renew:true})
  if(err.error_code==='invalid_credentials')throw Error('E-mail ou mot de passe incorrect. Première visite ? Cliquez sur « Créer un compte ».')
  if(err.error_code==='email_not_confirmed')throw Error('Confirmez votre e-mail avant de vous connecter.')
  if(response.status===429)throw Error('Trop de tentatives. Patientez avant de réessayer.')
  if(path.startsWith('/rest/'))throw Error('Accès au stock impossible. Reconnectez-vous.')
  throw Error(response.status===401?'Session expirée. Reconnectez-vous.':'Demande refusée. Vérifiez votre e-mail et votre mot de passe.')
 }
 return response.status===204?null:response.json()
}
const lpTable='/rest/v1/lp_phone_inventory'
const lpSlot='louest.phone.refresh'
async function tokenHash(token){const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));return Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('')}
async function lpRemember(session){
 try{
  if(session?.refresh_token){
   sessionStorage.setItem(lpSlot,session.refresh_token)
   sessionStorage.setItem(lpSlot+'.cache',JSON.stringify({access_token:session.access_token,expires_at:session.expires_at,user:{email:session.user.email,id:session.user.id}}))
  }else{
   sessionStorage.removeItem(lpSlot)
   sessionStorage.removeItem(lpSlot+'.cache')
  }
 }catch{}
 // A local account identifier is only usable with its matching persisted refresh token.
 try{if(session?.refresh_token&&session.user?.id){
 localStorage.setItem(lpSlot+'.identity',JSON.stringify({hash:await tokenHash(session.refresh_token),user:{id:session.user.id,email:session.user.email}}))
 }else localStorage.removeItem(lpSlot+'.identity')}catch{}
}
async function lpRenew(token){
 const session=await lpRequest('/auth/v1/token?grant_type=refresh_token',{refresh_token:token})
 await lpRemember(session)
 return session
}
async function lpEnsure(){
 if(Date.now()>=lpSession.expires_at*1000-60000)lpSession=await lpRenew(lpSession.refresh_token)
}

/* One durable journal per authenticated account. No cloud write is sent until
   its complete local snapshot is committed. CAS protects against other devices. */
let lpState=null,lpSyncing=false,lpDBPromise=null,lpConnection='online',lpConfirmedAt=0;
function canonical(x){if(x===undefined)return undefined;if(x===null||typeof x!=='object')return JSON.stringify(x);if(Array.isArray(x))return '['+x.map(v=>canonical(v)??'null').join(',')+']';return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'}
const same=(a,b)=>canonical(a)===canonical(b);
function uid(){return crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2)}
const safeMoney=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER;
const moneyEqual=(a,b)=>safeMoney(a)&&safeMoney(b)&&Math.abs(a-b)<=0.005;
function validSale(s){
 if(!(s&&typeof s.id==='string'&&s.id.length<200&&typeof s.name==='string'&&typeof s.day==='string'&&Number.isSafeInteger(s.time)&&Array.isArray(s.rows)&&s.rows.length>0&&s.rows.every(r=>r&&typeof r.ref==='string'&&typeof r.name==='string'&&Number.isSafeInteger(r.qty)&&r.qty>0&&safeMoney(r.price)&&(r.cost===null||safeMoney(r.cost)))&&['subtotal','labor','discount','total'].every(k=>safeMoney(s[k]))&&(s.purchase===null||safeMoney(s.purchase))))return false;
 const subtotal=s.rows.reduce((a,r)=>a+r.qty*r.price,0),purchase=s.rows.every(r=>r.cost!==null)?s.rows.reduce((a,r)=>a+r.qty*r.cost,0):null;
 return moneyEqual(s.subtotal,subtotal)&&moneyEqual(s.total,subtotal+s.labor-s.discount)&&(purchase===null?s.purchase===null:moneyEqual(s.purchase,purchase));
}
function mergeRecords(current, incoming){
 const map=new Map(current.map(x=>[x.id,x]));
 for(const x of incoming){if(map.has(x.id)&&!same(map.get(x.id),x))throw Error('Conflit de transaction : '+x.id);map.set(x.id,x)}
 return [...map.values()].sort((a,b)=>(b.time||0)-(a.time||0));
}
function validSnapshot(x){return x&&Array.isArray(x.parts)&&x.parts.every(valid)&&new Set(x.parts.map(key)).size===x.parts.length&&Array.isArray(x.sales)&&x.sales.every(validSale)&&new Set(x.sales.map(s=>s.id)).size===x.sales.length&&(x.quotes===undefined||validQuotes(x.quotes))}
function cloudDB(){
 if(!lpDBPromise)lpDBPromise=new Promise((resolve,reject)=>{
  const r=indexedDB.open('LouestPartsCloudJournal',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('accounts');
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('Sauvegarde locale cloud indisponible'));r.onblocked=()=>reject(Error('Stockage cloud local bloqué'));
 }).catch(e=>{lpDBPromise=null;throw e});
 return lpDBPromise;
}
async function cacheRead(owner){
 if(window.lpDesktopStorage?.cloudRead)return window.lpDesktopStorage.cloudRead(owner);
 const db=await cloudDB();
 return new Promise((resolve,reject)=>{const t=db.transaction('accounts','readonly'),r=t.objectStore('accounts').get(owner);t.oncomplete=()=>resolve(r.result||null);t.onabort=()=>reject(t.error||Error('Lecture locale impossible'))});
}
async function cachePut(owner,expected,value){
 if(window.lpDesktopStorage?.cloudPut){try{return await window.lpDesktopStorage.cloudPut(owner,expected?.stamp||null,value)}catch(e){if(String(e.message).includes('stale'))throw Error('stale');throw e}}
 const db=await cloudDB();
 return new Promise((resolve,reject)=>{
  const t=db.transaction('accounts','readwrite'),os=t.objectStore('accounts'),r=os.get(owner);let error;
  r.onsuccess=()=>{if((r.result?.stamp||null)!==(expected?.stamp||null)){error=Error('stale');t.abort();return}os.put(value,owner)};
  t.oncomplete=()=>resolve(value);t.onabort=()=>reject(error||t.error||Error('Sauvegarde locale impossible : espace insuffisant'));
 });
}
const snapshot=row=>({parts:row?.parts||[],sales:row?.sales||[],quotes:row?.quotes||[]});
function stateFor(row){return {stamp:uid(),revision:row?.revision||0,base:snapshot(row),current:snapshot(row),pending:false}}
function lpBadge(kind,message,detail=''){
 const badge=$('lpSyncBadge');badge.className='syncBadge sync-'+kind;badge.textContent=message;
 $('lpSyncDetail').textContent=detail;
}
function lpSyncIndicator(state,connection,syncing,confirmed){
 const when=confirmed?'Dernière confirmation : '+new Date(confirmed).toLocaleTimeString('fr-DZ'):'';
 if(state?.conflict)return {kind:'error',message:'✕ Conflit de synchronisation',detail:'Opérations conservées · résolvez le conflit.'};
 if(state?.pending)return {kind:'wait',message:'⏳ À synchroniser',detail:'Opérations locales conservées. '+when};
 if(connection==='offline')return {kind:'wait',message:'● Hors ligne',detail:'Copie locale · '+(when||'pas encore confirmée')};
 if(syncing||!confirmed)return {kind:'wait',message:'⏳ Vérification Cloud',detail:'Confirmation du serveur en cours.'};
 if(!state?.revision)return {kind:'local',message:'☁ Cloud vide',detail:'Serveur accessible · aucune donnée enregistrée.'};
 return {kind:'ok',message:'✓ Synchronisé avec le Cloud',detail:state.current.parts.length+' référence(s) · '+state.current.sales.length+' vente(s) · '+(state.current.quotes||[]).filter(q=>!q.deleted).length+' devis · '+when};
}
function lpStatus(){
 if(!lpSession)return;
 $('lpConflict').hidden=!lpState?.conflict;
 $('lpLocalImport').hidden=false;$('lpPriceCompare').hidden=false;
 $('lpLabel').textContent='Cloud · '+lpSession.user.email;
 const {kind,message,detail}=lpSyncIndicator(lpState,lpConnection,lpSyncing,lpConfirmedAt);
 lpBadge(kind,message,detail);
}
function mergeCloud(base,local,remote){
 // The entire transaction is rejected if the same reference changed on two devices.
 const b=new Map(base.parts.map(p=>[key(p),p])),l=new Map(local.parts.map(p=>[key(p),p])),r=new Map(remote.parts.map(p=>[key(p),p]));
 for(const k of new Set([...b.keys(),...l.keys()])){
  if(same(b.get(k),l.get(k)))continue;
  if(!same(b.get(k),r.get(k))&&!same(l.get(k),r.get(k)))throw Error('Conflit sur la référence '+k);
  if(l.has(k))r.set(k,l.get(k));else r.delete(k);
 }
 return {parts:[...r.values()],sales:mergeRecords(remote.sales,local.sales),quotes:mergeQuoteRecords(remote.quotes||[],local.quotes||[])};
}
async function remoteRow(){
 if(navigator.onLine===false)throw Object.assign(Error('Hors ligne'),{network:true});
 await lpEnsure();
 let rows;
 try{rows=await lpRequest(lpTable+'?select=parts,sales,quotes,revision',null,lpSession,'GET')}
 catch(e){if(!e.renew)throw e;lpSession=await lpRenew(lpSession.refresh_token);rows=await lpRequest(lpTable+'?select=parts,sales,quotes,revision',null,lpSession,'GET')}
 if(!Array.isArray(rows)||rows.length>1||rows[0]&&!validSnapshot(rows[0]))throw Error('Format cloud incompatible');
 return rows[0]||null;
}
async function lpStore(next){lpState=await cachePut(lpSession.user.id,lpState,next);lpVersion=lpState.revision;return lpState}
async function lpSync(){
 if(lpSyncing)return;
 lpSyncing=true;lpStatus();
 try{
  const row=await remoteRow(),remote=snapshot(row);
  lpConnection='online';
  if(!lpState?.pending){if(!row&&lpState?.revision)throw Error('Stock cloud absent. Données locales conservées.');await lpStore(stateFor(row));notifyQuotes();lpConfirmedAt=Date.now();return}
  if(!row&&lpState.revision)throw Error('Stock cloud absent. Données locales conservées.');
  let target;
  try{target=mergeCloud(lpState.base,lpState.current,remote)}catch(e){
   await lpStore({...lpState,stamp:uid(),conflict:e.message});
   return;
  }
  if(!same(target,remote)){
   const revision=row?.revision||0;
   // Save the precise retry base before issuing a potentially uncertain request.
   await lpStore({...lpState,stamp:uid(),revision,base:remote,current:target,conflict:null});
   const rows=await lpRequest(lpTable+(revision?'?revision=eq.'+revision+'&select=parts,sales,quotes,revision':'?select=parts,sales,quotes,revision'),target,lpSession,revision?'PATCH':'POST');
   if(!Array.isArray(rows)||rows.length!==1||!validSnapshot(rows[0]))throw Error('stale');
   await lpStore(stateFor(rows[0]));
  }else await lpStore(stateFor(row));
  lpConfirmedAt=Date.now();notifyQuotes();
 }catch(e){
  if(e.network){lpConnection='offline';if(!lpState)throw e}
  else if(e.message==='stale'&&lpState?.pending){lpConnection='offline'} // next poll safely retries
  else {lpConnection='offline';throw e;}
 }finally{lpSyncing=false;lpStatus()}
}
async function lpRead(){
 if(!lpState)throw Error('Copie locale non initialisée');
 // Current UI must adopt returned parts before another write.
 await lpSync();
 sales=lpState.current.sales;
 return lpState.current.parts;
}
async function lpWrite(parts,sale){
 if(!lpState)throw Error('Stock cloud non initialisé');
 if(lpState.conflict)throw Error(lpState.conflict+' — exportez les opérations et vérifiez les stocks avant de réessayer.');
 if(!same(lpState.current.parts,mine))throw Error('stale');
 const next={parts,sales:Array.isArray(sale)?mergeRecords(sales,sale):sale?[sale,...sales]:sales,quotes:lpState.current.quotes||[]};
 if(!validSnapshot(next))throw Error('Données invalides');
 await lpStore({...lpState,stamp:uid(),current:next,pending:true});
 // Once persisted, report the sale as saved locally, even if the response is lost.
 try{await lpSync()}catch(e){lpConnection='offline';console.warn('Synchronisation différée',e.message)}
 lpStatus();
}
document.querySelector('header').insertAdjacentHTML('afterend',`
<style>
#lpBar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 4%;background:#e6edf5;font-size:13px;overflow-wrap:anywhere}
#lpBar button{padding:8px 12px}
#lpSyncStatus{flex:1 1 100%;display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}.syncBadge{display:inline-flex;gap:5px;align-items:center;padding:6px 11px;border-radius:20px;font-size:13px;font-weight:750;max-width:100%;white-space:normal}.sync-ok{background:#d9f7e9;color:#086343}.sync-wait{background:#fff0ce;color:#845200}.sync-error{background:#ffe4e2;color:#9d2620}.sync-local{background:#d7e0eb;color:#394c63}#lpSyncDetail{color:#435770;font-size:12px;min-width:0;overflow-wrap:anywhere}#lpPriceDialog{width:min(780px,94vw);max-height:88dvh;overflow:auto;border:0;border-radius:16px;padding:18px;color:#18283b}#lpPriceRows{display:grid;gap:8px;margin:12px 0}#lpPriceRows label{display:flex;align-items:flex-start;gap:9px;flex-wrap:wrap;border:1px solid #dce5ef;border-radius:10px;padding:12px}#lpPriceRows input{width:20px;height:20px;flex:none}#lpPriceRows small{display:block;color:#53657a;overflow-wrap:anywhere}#lpPriceRows span{flex:1;min-width:0}#lpPriceDialog button{min-height:44px}#lpPriceDialog .line{flex-wrap:wrap}
#lpLogin{width:min(94vw,410px);border:0;border-radius:16px;padding:24px;color:#182537}
#lpLogin::backdrop{background:#101f3299}
#lpLogin form{display:grid;gap:12px}
#lpLogin p{margin:0;line-height:1.45;font-size:14px}
@media print{#lpBar{display:none}}
</style>
<div id="lpBar"><span id="lpLabel" style="flex:1">Téléphones · Stock local</span><button id="lpConnect" disabled>Connexion cloud</button><button id="lpConflict" hidden>Résoudre le conflit</button><button id="lpExit" hidden>Déconnexion</button><button id="lpLocalImport" hidden>Importer le stock local</button><button id="lpPriceCompare" hidden>Comparer les prix locaux</button><div id="lpSyncStatus" role="status" aria-live="polite"><span id="lpSyncBadge" class="syncBadge sync-local">● Stock local</span><small id="lpSyncDetail">Non synchronisé avec le Cloud.</small></div></div>
<dialog id="lpPriceDialog" aria-labelledby="lpPriceTitle"><div class="line"><h2 id="lpPriceTitle">Comparer les prix locaux et Cloud</h2><button id="lpPriceClose" type="button">Fermer</button></div><p>Choisissez les prix locaux à appliquer. Les stocks, mouvements et anciennes ventes restent inchangés.</p><div class="line"><button id="lpPriceAll" type="button">Tout sélectionner</button><button id="lpPriceNone" type="button">Désélectionner</button></div><div id="lpPriceRows"></div><button class="primary" id="lpPriceApply" type="button">Mettre à jour les prix sélectionnés</button></dialog><dialog id="lpLogin"><form id="lpForm"><strong>Louest Parts Mobile · Cloud</strong>
<p>Première visite ? Cliquez sur « Créer un compte ». Compte existant ? Cliquez sur « Se connecter ». Les devis, les ventes et le stock se synchronisent. Connexion Internet requise pour la première connexion.</p>
<input type="email" id="lpEmail" aria-label="E-mail" placeholder="E-mail" autocomplete="username" required>
<input type="password" id="lpPass" aria-label="Mot de passe" autocomplete="current-password" placeholder="Mot de passe" minlength="8" required>
<button class="primary">Se connecter</button><button value="register">Créer un compte</button>
<p id="lpMsg" role="status"></p><button type="button" id="lpCancel">Annuler</button></form></dialog>`)
$('lpConnect').onclick=async()=>{
 if(busy||Object.keys(cart).length)return alert('Terminez le devis en cours avant de changer de stock.')
 if(lpRetry)return lpBoot()
 if(!lpSession){$('lpLogin').showModal();return}
 busy=true
 document.querySelector('main').inert=true
 try{await lpRead();mine=lpState.current.parts;sales=lpState.current.sales;rebuild();renderSalesHistory();lpStatus()}catch(e){alert(e.message||'Actualisation impossible. Les données locales sont conservées.')}finally{busy=false;document.querySelector('main').inert=false}
}
// Read the independent local catalogue without switching the active Cloud account.
async function readLocalSnapshotForCloud(){
 let parts,records=[];
 if(window.lpDesktopStorage?.read){
  const native=await window.lpDesktopStorage.read();
  if(native!=null){if(!Array.isArray(native.parts))throw Error('Stock Windows illisible.');parts=native.parts;records=native.sales||[]}
 }
 if(parts===undefined){
  const database=await new Promise((resolve,reject)=>{
   const req=indexedDB.open('LouestPhoneParts',1);
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('local'))req.result.createObjectStore('local')};
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Stock local bloqué.'));
  });
  try{
   const saved=await new Promise((resolve,reject)=>{
    const tx=database.transaction('local','readonly'),store=tx.objectStore('local'),req=store.get('parts'),sr=store.get('sales');
    tx.oncomplete=()=>resolve({parts:req.result,sales:sr.result||[]});tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
   });parts=saved.parts;records=saved.sales;
  }finally{database.close()}
  if(parts===undefined)parts=JSON.parse(localStorage.getItem('lp.phone.parts')||'[]');
 }
 if(!Array.isArray(parts)||!parts.every(valid)||new Set(parts.map(key)).size!==parts.length)throw Error('Stock local invalide. Exportez une sauvegarde depuis le stock local.');
 if(!Array.isArray(records)||!records.every(validSale)||new Set(records.map(x=>x.id)).size!==records.length)throw Error('Historique local invalide. Conservez une sauvegarde.');
 return {parts,sales:records};
}
async function readLocalCatalogueForCloud(){return (await readLocalSnapshotForCloud()).parts}
function planLocalCatalogue(cloud,local){
 const current=new Map(cloud.map(p=>[key(p),p])),missing=[],existing=[],barcodes=new Set(cloud.map(p=>infoOf(p)['Code-barres']?.trim().toLowerCase()).filter(Boolean)),barcodeConflicts=[];
 for(const part of local){const barcode=infoOf(part)['Code-barres']?.trim().toLowerCase();if(current.has(key(part)))existing.push(part);else if(barcode&&barcodes.has(barcode))barcodeConflicts.push(part);else {missing.push(part);if(barcode)barcodes.add(barcode)}}
 return {parts:[...cloud,...missing],missing,existing,barcodeConflicts};
}
$('lpLocalImport').onclick=async()=>{
 if(!lpSession||!ready||busy||lpSyncing||Object.keys(cart).length)return alert('Terminez les opérations en cours avant de transférer le stock.');
 if(lpState?.pending||lpState?.conflict||navigator.onLine===false)return alert('Synchronisez d’abord les opérations Cloud. Aucun transfert effectué.');
 let local,plan,localSales,mergedSales,newSales;busy=true;
 try{
  const latest=await lpRead();
  if(lpConnection==='offline'||lpState?.pending||lpState?.conflict)throw Error('Cloud indisponible. Aucun transfert effectué.');
  mine=latest;sales=lpState.current.sales;rebuild();
  const snapshot=await readLocalSnapshotForCloud();local=snapshot.parts;localSales=snapshot.sales;plan=planLocalCatalogue(mine,local);mergedSales=mergeRecords(sales,localSales);newSales=mergedSales.length-sales.length;
 }catch(e){alert(e.message||'Lecture du stock impossible.');return}finally{busy=false}
 if(!local.length&&!localSales.length)return alert('Aucune donnée locale sur cet appareil. Ouvrez le PC d’origine ou importez une sauvegarde.');
 if(!plan.missing.length&&!newSales)return alert('Aucune référence ou vente nouvelle à importer. Les données Cloud sont conservées.');
 if(!confirm('Importer '+plan.missing.length+' référence(s) manquante(s) et '+newSales+' vente(s) historiques depuis ce PC vers '+lpSession.user.email+' ?\n'+plan.existing.length+' référence(s) déjà dans Cloud seront conservées sans modifier leur quantité. '+plan.barcodeConflicts.length+' code(s)-barres en double ignoré(s).\nLe stock local reste intact ; les ventes historiques ne déduisent pas le stock une deuxième fois. Les anciens devis peuvent être transférés séparément.'))return;
 if(await save(plan.parts,mergedSales)){
  alert(lpState?.pending?'Import enregistré localement. La synchronisation reste à confirmer.':plan.missing.length+' référence(s) et '+newSales+' vente(s) importée(s). Contrôlez la confirmation Cloud.');
 }
}
function priceDifferences(cloud,local){
 const indexed=new Map(local.map(p=>[key(p),p]));
 return cloud.flatMap(p=>{
  const l=indexed.get(key(p));if(!l||l[2]!==p[2])return [];
  const sell=l[4],buy=l[5]??p[5];
  return sell!==p[4]||buy!==p[5]?[{ref:p[1],name:p[0],category:p[2],oldSell:p[4],oldBuy:p[5],sell,buy}]:[];
 })
}
let cloudPrices=[];
const priceText=v=>v==null?'Non renseigné':money(v);
function showPriceComparison(rows){
 cloudPrices=rows;$('lpPriceRows').replaceChildren();
 rows.forEach((r,i)=>{
  const label=document.createElement('label'),check=document.createElement('input'),details=document.createElement('span');
  check.type='checkbox';check.value=String(i);details.innerHTML='<b>'+esc(r.ref)+' · '+esc(r.name)+'</b><small>Achat : '+esc(priceText(r.oldBuy))+' → '+esc(priceText(r.buy))+'</small><small>Vente : '+esc(priceText(r.oldSell))+' → '+esc(priceText(r.sell))+'</small>';
  label.append(check,details);$('lpPriceRows').append(label)
 });
 if(!$('lpPriceDialog').open)$('lpPriceDialog').showModal();
}
$('lpPriceClose').onclick=()=>$('lpPriceDialog').close();
$('lpPriceAll').onclick=()=>{$('lpPriceRows').querySelectorAll('input').forEach(x=>x.checked=true)};
$('lpPriceNone').onclick=()=>{$('lpPriceRows').querySelectorAll('input').forEach(x=>x.checked=false)};
$('lpPriceCompare').onclick=async()=>{
 if(!lpSession||!ready||busy||lpSyncing||Object.keys(cart).length)return alert('Terminez les opérations en cours.');
 if(lpState?.pending||lpState?.conflict||navigator.onLine===false)return alert('Synchronisez d’abord le Cloud.');
 let rows;busy=true;
 try{
  mine=await lpRead();sales=lpState.current.sales;if(lpConnection==='offline'||lpState.pending||lpState.conflict)throw Error('Cloud indisponible.');
  rebuild();rows=priceDifferences(mine,await readLocalCatalogueForCloud());
 }catch(e){alert(e.message||'Comparaison impossible.');return}finally{busy=false}
 if(!rows.length)return alert('Aucun prix local différent pour les références Cloud.');showPriceComparison(rows)
};
$('lpPriceApply').onclick=async()=>{
 if(busy||lpSyncing||!lpSession||lpState?.pending||lpState?.conflict||navigator.onLine===false)return alert('Synchronisez d’abord le Cloud.');
 const selected=[...$('lpPriceRows').querySelectorAll('input:checked')].map(x=>cloudPrices[+x.value]);
 if(!selected.length)return alert('Sélectionnez les prix à modifier.');
 let next;busy=true;
 try{
  mine=await lpRead();sales=lpState.current.sales;if(lpConnection==='offline'||lpState.pending||lpState.conflict)throw Error('Cloud indisponible.');
  const changes=new Map(selected.map(r=>[norm(r.ref),r]));
  for(const r of selected){const current=mine.find(p=>key(p)===norm(r.ref));if(!current||current[2]!==r.category||current[4]!==r.oldSell||current[5]!==r.oldBuy)throw Error('Un prix Cloud a changé. Fermez et recommencez la comparaison.')}
  next=mine.map(p=>{const r=changes.get(key(p));if(!r)return p;const n=[...p];n[4]=r.sell;n[5]=r.buy;return n});
 }catch(e){alert(e.message);return}finally{busy=false}
 if(!confirm('Appliquer les prix locaux de '+selected.length+' référence(s) à ce compte Cloud ? Les quantités et anciennes ventes sont conservées.'))return;
 if(await save(next)){$('lpPriceDialog').close();alert(lpState?.pending?'Prix enregistrés localement, synchronisation en attente.':'Prix mis à jour dans Cloud.')}
};
async function offerLocalCatalogueTransfer(){
 if(!lpSession||!ready||busy||lpSyncing||lpConnection==='offline'||!lpState?.revision||lpState.pending||lpState.conflict)return;
 try{
  const snap=await readLocalSnapshotForCloud(),local=snap.parts,plan=planLocalCatalogue(mine,local);
  if(plan.missing.length||mergeRecords(sales,snap.sales).length>sales.length)await $('lpLocalImport').onclick();
  if(!lpState?.pending&&!lpState?.conflict){const diffs=priceDifferences(mine,local);if(diffs.length)showPriceComparison(diffs)}
 }catch(e){console.warn('Vérification du stock local différée',e.message)}
}
$('lpExit').onclick=async()=>{
 if(busy)return;
 if(lpState?.pending)return alert('Des opérations attendent la synchronisation. Réessayez en ligne. En cas de conflit, utilisez Résoudre le conflit.');
 if(!confirm('Revenir au stock local ? Le panier en cours sera vidé.'))return
 busy=true
 await lpRemember(null)
 try{if(lpSession)await lpRequest('/auth/v1/logout?scope=local',null,lpSession)}catch{}finally{location.reload()}
}
$('lpConflict').onclick=async()=>{
 if(busy||!lpState?.conflict)return;
 if(!confirm(lpState.conflict+'\nLes opérations locales sont conservées. Télécharger un fichier de récupération avant toute décision ?'))return;
 try{downloadBackup({format:'phones-v2',createdAt:new Date().toISOString(),parts:lpState.current.parts,sales:lpState.current.sales,quotes:quoteRead(),pending:{base:lpState.base,revision:lpState.revision,conflict:lpState.conflict}})}catch(e){return alert('Export impossible : '+e.message)}
 alert('Le fichier contient vos opérations locales. Comparez-le avec le stock cloud et ne ressaisissez pas une vente déjà enregistrée.');
 if(!confirm('Revenir au stock cloud en abandonnant les opérations locales en conflit ? Faites-le UNIQUEMENT après avoir enregistré le fichier et vérifié les transactions.'))return;
 busy=true;
 try{
  const row=await remoteRow();if(!row&&lpState.revision)throw Error('Stock cloud absent');
  await lpStore(stateFor(row));lpConfirmedAt=Date.now();lpConnection='online';mine=lpState.current.parts;sales=lpState.current.sales;rebuild();renderSalesHistory();lpStatus();
 }catch(e){alert(e.message+' — Les opérations locales restent conservées.')}finally{busy=false}
};
$('lpCancel').onclick=()=>{if(!busy)$('lpLogin').close()}
$('lpLogin').oncancel=e=>{if(busy)e.preventDefault()}
$('lpLogin').onclose=()=>{$('lpPass').value=''}
async function lpOpen(session,first){
 if(!session.user?.id){
  const u=await lpRequest('/auth/v1/user',null,session,'GET');session.user=u;
 }
 const cached=await cacheRead(session.user.id);
 if(cached&&(!validSnapshot(cached.base)||!validSnapshot(cached.current)))throw Error('Sauvegarde locale cloud illisible. Données conservées.');
 const localParts=mine,localSales=sales;
 lpSession=session;lpState=cached;lpVersion=cached?.revision||0;lpConfirmedAt=0;lpConnection='online';lpStatus();
 try{
  if(first&&!cached){
   const row=await remoteRow();
   await lpStore(stateFor(row));
   if(!row&&(localParts.length||localSales.length)&&confirm('Compte vide. Copier '+localParts.length+' références et '+localSales.length+' ventes locales vers '+session.user.email+' ?')){
    await lpStore({...lpState,stamp:uid(),pending:true,current:{parts:localParts,sales:localSales,quotes:[]}});
   }
  }
  await lpSync();
 }catch(e){if(!lpState){lpSession=null;throw e}if(!e.network&&e.message!=='stale'){lpSession=null;throw e}}
 await lpRemember(lpSession);
 mine=lpState.current.parts;sales=lpState.current.sales;ready=true;
 if(first){reset();$('client').value=''}
 rebuild();renderSalesSummary();renderSalesHistory();lpStatus();notifyQuotes();
 $('lpConnect').textContent='Actualiser';$('lpExit').hidden=false;
 $('lpLogin').close();
}
$('lpForm').onsubmit=async e=>{
 e.preventDefault()
 if(busy)return
 busy=true
 let signedIn=false
 const signup=e.submitter?.value==='register'
 if(signup&&$('lpPass').value.length<12){$('lpMsg').textContent='Choisissez un mot de passe d’au moins 12 caractères.';busy=false;return}
 $('lpMsg').textContent='Connexion…'
 try{
 const result=await lpRequest(signup?'/auth/v1/signup?redirect_to='+encodeURIComponent(location.origin+location.pathname):'/auth/v1/token?grant_type=password',{email:$('lpEmail').value.trim(),password:$('lpPass').value})
 if(!result.access_token){$('lpMsg').textContent='Vérifiez votre boîte e-mail pour confirmer votre compte puis revenez vous connecter.';return}
 await lpOpen(result,true)
 signedIn=true
 $('lpMsg').textContent=''
 }catch(err){$('lpMsg').textContent=err.message==='stale'?'Stock déjà créé. Reconnectez-vous.':err.message}
 finally{busy=false;$('lpPass').value=''}
 if(signedIn){await offerLocalCatalogueTransfer();try{await importLegacyQuotes(quoteSlot());await importLegacyQuotes(quoteLegacy)}catch(e){console.warn('Import de devis différé',e.message)}}
}

// Stock dashboard: restocking and barcode sales remain available.
$('dashboardGrid').insertAdjacentHTML('beforebegin',`
<div class="deskSearch"><button onclick="openView('sale');$('q').focus();$('q').select()">▥ &nbsp; Vente par code-barres</button></div>`)
$('dashboardGrid').insertAdjacentHTML('afterend',`
<div class="deskGrid">
<section><div class="deskLine"><b>À réapprovisionner</b><select id="restockType" aria-label="Alerte"><option value="">Tout</option><option value="out">Ruptures</option><option value="low">Stock faible</option></select></div><div id="restockList"></div></section>
</div>`)
$('filters').insertAdjacentHTML('beforebegin','<div class="deskLine deskTools"><button onclick="clearDeskFilters()">Effacer les filtres</button></div>')
function clearDeskFilters(){
 filter=0;$('q').value='';$('availability').value='';$('sort').value='0';render()
}
function deskRefresh(){restock()}
function deskRow(p,i,desc,action,label){
 return '<div class="deskLine deskRow"><div><b>'+esc(p[1])+' · '+esc(p[0])+'</b><small>'+esc(desc)+'</small></div><button onclick="'+action+'('+i+',1)">'+label+'</button></div>'
}
function restock(){
 const type=$('restockType').value
 const rows=data.map((p,i)=>({p,i})).filter(({p})=>!p[6]?type!=='low':type!=='out'&&p[6]<=p[7]).sort((a,b)=>(a.p[6]||0)-(b.p[6]||0))
 $('restockList').innerHTML=rows.map(({p,i})=>deskRow(p,i,(p[6]||0)+' en stock · seuil '+(p[7]||0),'moveStock','＋ Entrée')).join('')||'<p>Aucune alerte pour cette sélection.</p>'
}
$('restockType').onchange=restock
$('q').addEventListener('keydown',e=>{
 if(e.key!=='Enter'||e.isComposing||e.repeat||!$('q').value.trim())return
 e.preventDefault()
 const code=$('q').value.trim().toLowerCase()
 const hits=data.map((p,i)=>({p,i})).filter(({p})=>[p[1],infoOf(p)['Code-barres']].some(v=>v&&v.trim().toLowerCase()===code))
 if(hits.length!==1||document.body.dataset.view!=='sale')return
 const {p,i}=hits[0]
 if(p[4]==null||!((p[6]||0)>(cart[i]||0)))return alert('Prix absent ou quantité disponible insuffisante.')
 change(i,1);$('q').value='';render();$('q').focus()
})

document.head.insertAdjacentHTML('beforeend',`<style>
#devicePanel,.deskGrid,.deskSearch,#deviceNav,.deskTools{font:15px/1.45 system-ui,sans-serif}
#devicePanel{box-sizing:border-box;width:min(680px,96vw);max-height:90dvh;padding:22px;border:0;border-radius:20px;color:#14283f;background:#f4f7fb;overflow-wrap:anywhere}
#devicePanel::backdrop{background:#081d36aa}
#devicePanel[open]{display:block}
#devicePanel [hidden]{display:none!important}
.deskLine,.deviceChoice,.deviceOptions{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.deskHint,#deviceCount,.deskGrid p,.deskRow small,.deviceChoice small{color:#536981;font-size:13px}
#deviceFind{width:100%;font-size:16px;padding:15px;margin:0 0 14px}
.deviceChoice{width:100%;margin:5px 0;text-align:left;padding:15px;border-radius:12px;white-space:normal}
.deviceOptions{margin:14px 0;font-size:14px}
.deviceOptions label{display:flex;align-items:center;gap:6px}
.deviceOptions input{width:18px;height:18px;accent-color:#077263}
.devicePart{display:grid;gap:7px;padding:16px;background:white;border:1px solid #dee6ef;border-radius:14px;margin-top:10px}
.devicePart .yes{color:#056858}.devicePart .pending{color:#985000}
.devicePart summary{cursor:pointer;color:#486886}
.deskSearch,.deskGrid{display:grid;grid-template-columns:1fr;gap:14px;margin:16px 0}
.deskSearch button{text-align:left;background:#142c46;color:white;border:none;border-radius:13px;padding:18px;font-size:15px}
.deskSearch button+button{background:#08665f}
.deskSearch button:hover{filter:brightness(1.14)}
.deskGrid section{background:white;border:1px solid #dfe6ef;border-radius:15px;padding:18px;min-width:0}
.deskGrid .deskLine>b{font-size:17px}.deskGrid select,.deskGrid button{padding:10px;font-size:13px}
#restockList,#reviewList{max-height:260px;overflow:auto;margin-top:10px}
.deskRow{border-top:1px solid #edf1f6;padding:10px 0;font-size:13px;flex-wrap:nowrap}
.deskRow div{min-width:0;overflow-wrap:anywhere}.deskRow small{display:block}.deskRow button{flex:none;color:#08665f}
#coverage{margin:12px 0;color:#52667c;font-size:13px}#coverage strong{font-size:18px;color:#14283f}
#coverage progress{display:block;width:100%;accent-color:#087c70;margin-top:8px;height:10px}
.deskTools{margin-bottom:10px}.deskTools button:first-child{background:#e3f4ee;color:#075f52;border-color:#c5e4da}
#catalogWorkspace .filters{display:flex;overflow:auto;flex-wrap:nowrap;padding-bottom:6px;gap:7px}
#catalogWorkspace .filters button{flex:none;border-radius:24px;white-space:nowrap}
#reuseDevice{width:100%;margin:6px 0}
@media(max-width:760px){
.deskGrid,.deskSearch{grid-template-columns:1fr;gap:9px}
.deskGrid section,#devicePanel{padding:14px}
.workspaceNav{grid-template-columns:repeat(2,minmax(0,1fr))}
#deviceNav{grid-column:1/-1;font-weight:700;font-size:14px}
.deviceOptions select{width:100%}
.deskTools button{padding:10px 8px;font-size:13px}
}
@media print{#devicePanel,.deskTools,.deskGrid,.deskSearch{display:none!important}}
</style>`)
async function lpDashboard(){
 if(!lpSession||busy||movingBusy||document.querySelector('dialog[open]')||Object.keys(cart).length)return
 busy=true
 try{
  const latest=await lpRead();
  if(!same(mine,latest)){mine=latest;rebuild()}
  renderSalesSummary();renderSalesHistory();notifyQuotes()
 }catch(e){lpConnection='offline';lpStatus()}finally{busy=false}
}
let lpRetry=false
async function lpBoot(){
 let token,cached
 try{
  token=sessionStorage.getItem(lpSlot)
  cached=JSON.parse(sessionStorage.getItem(lpSlot+'.cache'))
 }catch{}
 if(!token)return start()
 if(!cached?.user?.id){try{const identity=JSON.parse(localStorage.getItem(lpSlot+'.identity'));if(identity?.hash===await tokenHash(token))cached={user:identity.user,expires_at:0}}catch{}}
 busy=true
 const main=document.querySelector('main')
 main.inert=true
 $('lpLabel').textContent='Connexion au cloud…';lpBadge('wait','⏳ Vérification Cloud')
 try{
  if(cached?.user?.id&&(cached.access_token&&cached.expires_at*1000>Date.now()+60000||navigator.onLine===false)){
   try{await lpOpen({...cached,refresh_token:token},false);return}
   catch(err){if(!err.renew)throw err}
  }
  try{await lpOpen(await lpRenew(token),false)}catch(e){if(!e.network||!cached?.user?.id)throw e;await lpOpen({...cached,refresh_token:token,expires_at:0},false)}
 }catch(err){
  lpSession=null;lpState=null;lpVersion=0;mine=[];sales=[];ready=false
  if(err.expired){
   lpRetry=false
   $('lpConnect').textContent='Connexion cloud';$('lpExit').hidden=true
   await lpRemember(null)
   await start()
   $('lpLabel').textContent='Session expirée · Stock local';lpBadge('local','● Stock local','Non synchronisé avec le Cloud.')
  }else{
   lpRetry=true
   $('lpLabel').textContent='Cloud indisponible · Session conservée';lpBadge('error','✕ Cloud indisponible','Session et copie locale conservées.')
   $('lpConnect').textContent='Réessayer'
   $('lpExit').hidden=false
   return
  }
 }finally{
  if(lpSession)lpRetry=false
  main.inert=lpRetry
  busy=false
  if(lpSession)setTimeout(async()=>{try{await importLegacyQuotes(quoteSlot())}catch(e){console.warn('Anciens devis conservés',e.message)}},0)
 }
}
window.addEventListener('online',()=>lpRetry&&!busy?lpBoot():lpDashboard())
window.addEventListener('offline',()=>{lpConnection='offline';lpStatus()});
setInterval(()=>{if(!document.hidden){if(lpRetry&&!busy&&navigator.onLine)lpBoot();else lpDashboard()}},12000);
// Dashboard lookup stays independent of catalogue filters.
$('dashboardWorkspace').querySelector('.dashboardHeading').insertAdjacentHTML('afterend',`
<style>
#fastParts{background:white;border:1px solid #dce2ea;border-radius:16px;padding:16px;margin-bottom:16px;color:#182b40}
#fastParts .quickTools{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
#fastParts input{flex:3 1 230px;min-width:0}
#fastParts select{flex:1 1 145px;min-width:0}
#fastParts button,#fastParts select,#fastParts input{min-height:44px;width:auto;max-width:100%}
#fastRows button{display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;width:100%;background:white;color:#182b40;border-top:1px solid #e5ebef;border-radius:0;padding:12px 6px;overflow-wrap:anywhere}
#fastRows button:hover,#fastRows button:focus-visible{background:#eef9f6}
#fastRows small{display:block;margin-top:4px;font-weight:400}
#fastRows span:last-child{text-align:right;flex-shrink:0;max-width:45%}
#fastCount:not(:empty){display:block;padding:12px 0;color:#53657a}
</style>
<div id="fastParts" role="search">
<label for="fastQuery"><b>Recherche rapide du stock</b></label>
<div class="quickTools"><input id="fastQuery" type="search" dir="auto" autocomplete="off" placeholder="Modèle, pièce, référence, code-barres…">
<select id="fastStatus" aria-label="Disponibilité du stock"><option value="">Tout le stock</option><option value="in">En stock</option><option value="low">Stock faible</option><option value="out">Rupture</option></select>
<button type="button" id="fastReset">Effacer</button></div>
<small role="status" id="fastCount"></small><div id="fastRows"></div><button type="button" hidden id="fastMore">Voir plus</button>
</div>`)
const fastAliases={'شاشة':'ecran','شاشه':'ecran','بطارية':'batterie','بطاريه':'batterie','باطري':'batterie','شاحن':'chargeur','كاميرا':'camera','كامرا':'camera','خلفية':'arriere','أمامية':'avant','امامية':'avant','سيلفي':'avant','selfie':'avant','سامسونج':'samsung','سامسونغ':'samsung','ايفون':'iphone','آيفون':'iphone','كابل':'cable','ميكروفون':'micro','شاسي':'chassis','كوك':'coque'}
function fastMatches(raw,status){
 const term=norm(raw)
 const words=raw.split(/\s+/).map(norm).filter(Boolean).map(w=>Object.hasOwn(fastAliases,w)?fastAliases[w]:w)
 const hits=[]
 data.forEach((p,i)=>{
  const n=p[6]||0
  if(status==='out'&&n||status==='in'&&!n||status==='low'&&(!n||n>p[7]))return
  const exact=term&&[p[1],infoOf(p)['Code-barres']].some(v=>v&&norm(String(v))===term)
  const hit=exact?{rank:10,models:[p[3].split(',')[0]]}:searchPart(p,term,words)
  if(hit)hits.push({i,p,n,...hit})
 })
 return hits.sort((a,b)=>b.rank-a.rank||Number(!a.n)-Number(!b.n))
}
let fastLimit=6,fastTimer
function fastRefresh(){
 clearTimeout(fastTimer)
 const raw=$('fastQuery').value.trim(),status=$('fastStatus').value
 const rows=$('fastRows'),count=$('fastCount')
 rows.replaceChildren();count.textContent='';$('fastMore').hidden=true
 if(!raw&&!status)return
 if(!ready){count.textContent='Stock indisponible ou en cours de chargement.';return}
 const hits=fastMatches(raw,status)
 count.textContent=hits.length?hits.length+' résultat(s) · Sélectionnez une pièce pour ouvrir sa fiche':'Aucun résultat. Vérifiez la recherche ou la disponibilité.'
 for(const {i,p,n,models} of hits.slice(0,fastLimit)){
  const row=document.createElement('button')
  row.type='button'
  row.innerHTML='<span>'+esc(p[0])+'<small>'+esc(p[1])+' · '+esc(models[0]||cats[p[2]])+'</small></span><span>'+(p[4]==null?'Prix à saisir':money(p[4]))+'<small style="color:'+(!n?'#b33526':n<=p[7]?'#995400':'#086556')+'">'+(!n?'Rupture':(n<=p[7]?'Stock faible · ':'En stock · ')+n)+'</small></span>'
  row.onclick=()=>{if(data[i]===p)edit(i);else fastRefresh()}
  rows.append(row)
 }
 $('fastMore').hidden=hits.length<=fastLimit
}
$('fastQuery').oninput=()=>{clearTimeout(fastTimer);fastLimit=6;fastTimer=setTimeout(fastRefresh,100)}
$('fastStatus').onchange=()=>{fastLimit=6;fastRefresh()}
$('fastMore').onclick=()=>{fastLimit+=12;fastRefresh()}
$('fastReset').onclick=()=>{$('fastQuery').value=$('fastStatus').value='';fastLimit=6;fastRefresh();$('fastQuery').focus()}
$('fastParts').onkeydown=e=>{
 const q=$('fastQuery'),rows=$('fastRows')
 if(e.key==='Escape')$('fastReset').click()
 if(e.target===q&&['Enter','ArrowDown'].includes(e.key)){
  e.preventDefault();fastRefresh()
  if(e.key==='ArrowDown')rows.firstElementChild?.focus()
  else if(rows.childElementCount===1)rows.firstElementChild.click()
  else rows.firstElementChild?.focus()
 }else if(rows.contains(e.target)&&['ArrowDown','ArrowUp'].includes(e.key)){
  e.preventDefault()
  if(e.key==='ArrowUp')(e.target.previousElementSibling||q).focus()
  else e.target.nextElementSibling?.focus()
 }
}

// Supplier lists: extract text locally and review before any stock write.
async function priceReader(){
 if(window.lpPriceReader)return window.lpPriceReader
 async function moduleFile(name,hash){
  const url='https://cdn.jsdelivr.net/npm/pdfjs-dist@5.6.205/legacy/build/'+name+'.min.mjs'
  const res=await fetch(url,{integrity:'sha384-'+hash,credentials:'omit',referrerPolicy:'no-referrer'})
  if(!res.ok)throw Error('PDF.js')
  const file=URL.createObjectURL(new Blob([await res.arrayBuffer()],{type:'text/javascript'}))
  try{return await import(file)}finally{URL.revokeObjectURL(file)}
 }
 const [api,worker]=await Promise.all([moduleFile('pdf','6zU5bB1wEqUZzeK01BDZ2dc5AOrAbcMxbx0gu7x6eWz9+hNR0VYhfWaI/AkN+F++'),moduleFile('pdf.worker','QGrM6l+AboyGtbJadvQyoqHfn1ZWsw9wVXdUeqpGwaUGgXwageydCHusHcD4no2i')])
 window.pdfjsWorker=worker
 return window.lpPriceReader=api
}
async function supplierText(api,bytes){
 const task=api.getDocument({data:bytes,isEvalSupported:false,useWorkerFetch:false,disableFontFace:true})
 task.onPassword=()=>task.destroy()
 const lines=[]
 try{
  const pdf=await task.promise
  if(pdf.numPages>150)throw Error('Limite de 150 pages.')
  for(let n=1;n<=pdf.numPages;n++){
   const page=await pdf.getPage(n),content=await page.getTextContent()
   const items=content.items.filter(x=>x.str?.trim()).sort((a,b)=>b.transform[5]-a.transform[5])
   const groups=[]
   for(const item of items){
    let row=groups.at(-1)
    if(!row||Math.abs(row.y-item.transform[5])>2.5){row={y:item.transform[5],items:[]};groups.push(row)}
    row.items.push(item)
   }
   for(const row of groups)lines.push(row.items.sort((a,b)=>a.transform[4]-b.transform[4]).map(x=>x.str.trim()).join(' '))
   page.cleanup()
  }
  return lines.join('\n')
 }finally{await task.destroy()}
}
function tariffModel(text){
 return text.match(/\b(?:Galaxy\s+)?(?:[ASMF]\d{2,3}|Note\s*\d+|iPhone\s*\d+)(?:\s*(?:Pro Max|Pro\s*\+|Ultra|Plus|Pro|FE|Mini|Max))?(?:\s*[45]G)?(?![A-Za-z0-9])/i)?.[0]?.trim()||''
}
// Parse trailing numeric columns without treating separated thousands as separate prices.
function tariffAmounts(line,count){
 const money=/^(?:\d{1,3}(?:[ .]\d{3})+|\d+)(?:[,.]00)?\s*(?:DA|DZD|دج)?$/i
 const parseMoney=v=>Number(v.replace(/\s*(DA|DZD|دج)$/i,'').trim().replace(/[,.]00$/,'').replace(/[ .]/g,''))
 const candidates=[]
 function scan(text,remaining,values){
  if(!remaining){if(text.trim())candidates.push({name:text.trim(),values});return}
  const floor=Math.max(0,text.length-80)
  for(const m of text.matchAll(/[\s;|]+/g)){
   if(m.index<floor||m.index===0)continue
   const value=text.slice(m.index+m[0].length).trim(),isQty=count===3&&remaining===1
   if(!(isQty?/^\d+$/:money).test(value))continue
   const n=isQty?Number(value):parseMoney(value)
   if(!Number.isSafeInteger(n)||n<0||n>999999999)continue
   scan(text.slice(0,m.index).trim(),remaining-1,[n,...values])
  }
 }
 scan(line,count,[])
 const withoutRef=s=>s.replace(/^(?:Ref[.: ]+)?([A-Z0-9]+[-_/][A-Z0-9_/-]+|GH\d{7}[A-Z]|\d{4,})\s/i,"")
 const fullModel=tariffModel(withoutRef(line))
 const viable=candidates.filter(c=>{
  if(fullModel&&tariffModel(withoutRef(c.name)).toLowerCase()!==fullModel.toLowerCase())return false
  // Any extra bare numeric tail is ambiguous unless it belongs to the actual model.
  return !/\s\d+\s*$/.test(c.name)||Boolean(fullModel&&c.name.toLowerCase().endsWith(fullModel.toLowerCase()))
 })
 const unique=[...new Map(viable.map(c=>[JSON.stringify(c),c])).values()]
 if(unique.length===1)return unique[0]
 if(unique.length>1)return null
 return null
}
function tariffRows(text){
 const rules=[[14,/vitre arriere|cache dos/],[7,/vitre tactile/],[11,/nappe|flex/],[2,/connecteur|carte de charge|port usb/],[3,/batter|بطارية/],[4,/chargeur|شاحن/],[5,/camera|selfie|كاميرا/],[8,/carte mere/],[9,/haut.parleur|speaker/],[10,/microphone/],[13,/coque|كوك/],[1,/ecran|afficheur|display|screen|oled|lcd|شاشة/],[12,/chassis/],[15,/cable|accessoire/]]
 let context=0,make="",dual=false,quantities=false
 const rows=[]
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trim().replace(/[\u00a0\u202f]/g,' ')
  const label=line.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  if(/achat|vente|designation|prix unitaire/.test(label)&&!/\d$/.test(label)){
   dual=/achat.*vente/.test(label)
   quantities=dual&&/(?:quantite|qte).*achat.*vente/.test(label)
   continue
  }
  if(!/\d/.test(line)){
   const heading=line.match(/\b(Samsung|Oppo|Apple|Huawei|Xiaomi|Redmi|Realme|Honor|Infinix|Vivo|Tecno|Motorola|Nokia)\b/i)
   if(heading){make=heading[0];context=0}
   context=rules.find(([,re])=>re.test(label))?.[0]||context
   continue
  }
  if(/^(?:total|sous.total|page|tva|remise)\b/i.test(line))continue
  const parsed=tariffAmounts(line,quantities?3:dual?2:1)
  // If a row is unclear, leave all numeric fields for explicit manual verification.
  const fallback=line.match(/^(.+?)[\s;|]+(\d{1,3}(?:[ .]\d{3})+|\d+)(?:[,.]00)?\s*(DA|DZD|دج)?$/i)
  if(!parsed&&!fallback)continue
  const name=(parsed?.name||fallback[1]).trim(),plain=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  const family=rules.find(([,re])=>re.test(plain))?.[0]||context
  const brand=name.match(/\b(Samsung|Oppo|Apple|Huawei|Xiaomi|Redmi|Realme|Honor|Infinix|Vivo|Tecno|Motorola|Nokia)\b/i)?.[0]||make
  const ref=name.match(/^(?:Ref[.: ]+)?([A-Z0-9]+[-_/][A-Z0-9_/-]+|GH\d{7}[A-Z]|\d{4,})\s/i)?.[1]||''
  const model=tariffModel(ref?name.slice(name.indexOf(ref)+ref.length):name)
  const values=parsed?.values
  rows.push({line,qty:quantities?(values?values[0]:""):0,name,ref,sell:values&&dual?values.at(-1):"",brand,model:model?[brand,model].filter(Boolean).join(' '):'',family,buy:values?values[quantities?1:0]:""})
 }
 return rows
}
function tariffPart(row){
 const {name,ref,brand,model,family,buy,sell}=row
 const qty=row.qty
 const p=[name,ref,family,model,sell,buy,qty,0,qty?[[Date.now(),qty,"Stock initial PDF"]]:[],null,{details:brand?{Marque:brand}:{},checked:[]}]
 if(buy===''||sell==='')throw Error('Complétez les prix achat et vente après vérification de la ligne.')
 if(!ref||!name||!family||!valid(p)||model&&partAsModel(model,true)||phoneRefs.has(norm(ref))&&phoneRefs.get(norm(ref))[0]!==family)throw Error('Vérifiez la famille, la référence, les prix et le modèle : '+name)
 return p
}
catalogIntro.insertAdjacentHTML('afterend','<button id="tariffOpen" type="button" class="primary" style="margin:12px 0">＋ Importer un PDF de prix</button>')
document.body.insertAdjacentHTML('beforeend',`
<style>
body:not([data-view=stock]) #tariffOpen{display:none!important}
#tariffDialog{width:min(1150px,96vw);max-width:96vw;max-height:92dvh;overflow:auto;padding:18px}
#tariffDialog summary{cursor:pointer;padding:10px 0}
#tariffList{display:grid;gap:12px;margin:14px 0}
#tariffList article{border:1px solid #cfdde4;border-radius:12px;padding:12px;overflow-wrap:anywhere}
#tariffList article:has(:checked){border-color:#087663;background:#f2faf7}
#tariffList input[type=checkbox]{width:20px;height:20px;vertical-align:middle}
.tariffGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(185px,100%),1fr));gap:10px;margin:10px 0}
.tariffGrid label{min-width:0;margin:0}
#tariffDialog textarea{width:100%;min-height:115px}
#tariffDialog .line{flex-wrap:wrap}
#tariffList small{color:#92420b}
</style>
<dialog id="tariffDialog" aria-labelledby="tariffHeading">
<div class="line"><h2 id="tariffHeading">Importer un tarif PDF</h2><button class="end" id="tariffClose">Fermer</button></div>
<p>PDF avec texte · 15 Mo maximum. Lecture locale, connexion requise pour charger le lecteur. Vérifiez chaque ligne avant de l’ajouter.</p>
<label>Liste de prix du fournisseur<input id="tariffFile" type="file" accept=".pdf,application/pdf"></label>
<details id="tariffDetails"><summary>Texte extrait ou saisie manuelle</summary>
<textarea id="tariffText" placeholder="BAT-A36 Batterie Samsung Galaxy A36 5G  2500 DA"></textarea>
<button id="tariffParse">Analyser le texte</button></details>
<p>Un prix seul est proposé comme prix d’achat en DA. Pour deux prix, indiquez Achat puis Vente dans l’en-tête. Quantité par défaut : 0. Colonne facultative Quantité avant Achat et Vente. Aucune fiche existante remplacée.</p>
<div class="line"><label>Majoration (%) <input id="tariffRate" type="number" min="0" max="10000" placeholder="Ex. 25"></label><button id="tariffApply">Calculer les prix de vente manquants</button></div>
<p id="tariffStatus" role="status"></p>
<div class="line"><button id="tariffCheck">Sélectionner les lignes complètes</button><button id="tariffNone">Désélectionner</button><button class="primary" id="tariffSave">Ajouter la sélection</button></div>
<div id="tariffList"></div></dialog>`)
let tariffBusy=false
$('tariffOpen').onclick=()=>{if(!ready||busy)return alert('Stock en chargement. Réessayez.');$('tariffDialog').showModal()}
$('tariffClose').onclick=()=>$('tariffDialog').close()
function tariffReview(){
 const rows=tariffRows($('tariffText').value)
 const box=$('tariffList');box.replaceChildren()
 if(!rows.length||rows.length>500){
  $('tariffDetails').open=true
  $('tariffStatus').textContent=rows.length?'Plus de 500 lignes. Scindez le texte en plusieurs lots.':'Aucune ligne de prix reconnue. Pour un scan, collez le texte ou utilisez un PDF avec texte.'
  return
 }
 const seen=new Set(mine.map(key))
 for(const row of rows)if(row.ref)seen.add(norm(row.ref))
 let serial=1
 for(const row of rows){
  const auto=!row.ref
  if(auto){while(seen.has(norm('PDF-'+serial)))serial++;row.ref='PDF-'+serial++;seen.add(norm(row.ref))}
  const card=document.createElement('article')
  card.innerHTML='<label><input type="checkbox"> '+esc(row.line)+'</label><div class="tariffGrid"></div><small></small>'
  const grid=card.querySelector('div')
  for(const [id,label] of Object.entries({ref:'Référence'+(auto?' proposée':''),name:'Désignation',family:'Famille',brand:'Marque',model:'Modèle de téléphone',qty:'Quantité initiale',buy:'Achat (DA)',sell:'Vente (DA)'})){
   const field=document.createElement('label');field.textContent=label
   const input=document.createElement(id==='family'?'select':'input')
   if(id==='family')cats.forEach((name,i)=>input.add(new Option(i?name:'Choisir…',i)))
   if(id==='buy'||id==='sell'||id==='qty'){input.type='number';input.min=0;input.max=999999999}
   input.dataset.field=id;input.value=row[id];field.append(input);grid.append(field)
  }
  box.append(card)
 }
 tariffValidate()
}
function tariffValidate(){
 const refs=new Set(mine.map(key)),names=new Set(mine.map(p=>norm(p[0]))),picked=[]
 let count=0,blocked=0
 for(const card of $('tariffList').children){
  count++
  const row={}
  for(const input of card.querySelectorAll('[data-field]')){
   const id=input.dataset.field,v=input.value.trim()
   row[id]=['buy','sell','family','qty'].includes(id)&&v!==''?Number(v):v
  }
  const check=card.querySelector('input'),msg=card.querySelector('small')
  try{
   if(refs.has(norm(row.ref)))throw Error('Référence existante ou répétée. Vérifiez la fiche.')
   if(names.has(norm(row.name)))throw Error('Désignation déjà présente. Précisez la variante.')
   const p=tariffPart(row)
   refs.add(key(p));names.add(norm(row.name))
   check.disabled=false
   msg.textContent=row.sell<row.buy?'Attention : vente à perte.':!row.sell||!row.buy?'Attention : prix nul.':'Stock initial '+row.qty
   if(check.checked)picked.push(p)
  }catch(e){check.checked=false;check.disabled=true;msg.textContent=e.message;blocked++}
 }
 $('tariffStatus').textContent=count+' proposition(s) · '+blocked+' à corriger · '+picked.length+' sélectionnée(s). Comparez avec le PDF original.'
 return picked
}
$('tariffList').oninput=tariffValidate
$('tariffParse').onclick=tariffReview
$('tariffCheck').onclick=()=>{tariffValidate();for(const c of $('tariffList').querySelectorAll('input[type=checkbox]:enabled'))c.checked=true;tariffValidate()}
$('tariffNone').onclick=()=>{for(const c of $('tariffList').querySelectorAll('input[type=checkbox]'))c.checked=false;tariffValidate()}
$('tariffApply').onclick=()=>{
 const rate=$('tariffRate')
 if(!rate.value||!rate.checkValidity())return alert('Indiquez une majoration valide.')
 for(const card of $('tariffList').children){
  const buy=card.querySelector('[data-field=buy]'),sell=card.querySelector('[data-field=sell]')
  if(buy.value&&!sell.value)sell.value=Math.round(Number(buy.value)*(1+Number(rate.value)/100))
 }
 tariffValidate()
}
$('tariffFile').onchange=async e=>{
 const file=e.target.files[0];if(!file||tariffBusy)return
 e.target.value='';$('tariffText').value='';$('tariffList').replaceChildren()
 if(file.size>15*1024*1024)return $('tariffStatus').textContent='Fichier trop volumineux (15 Mo maximum).'
 tariffBusy=true;$('tariffStatus').textContent='Lecture du PDF…'
 $('tariffParse').disabled=$('tariffFile').disabled=true
 try{
  const api=await priceReader()
  $('tariffText').value=await supplierText(api,new Uint8Array(await file.arrayBuffer()))
  tariffReview()
 }catch(err){
  $('tariffStatus').textContent='Lecture impossible. Vérifiez la connexion et utilisez un PDF texte non protégé de 150 pages maximum, ou collez les lignes.'
  $('tariffDetails').open=true
 }finally{tariffBusy=false;$('tariffParse').disabled=$('tariffFile').disabled=false}
}
$('tariffSave').onclick=async()=>{
 if(tariffBusy||busy||!ready)return alert('Traitement en cours ou stockage indisponible.')
 const rows=tariffValidate()
 if(!rows.length)return alert('Sélectionnez les lignes à ajouter.')
 if(!confirm('Ajouter '+rows.length+' références avec ces prix et '+rows.reduce((n,p)=>n+p[6],0)+' unités en stock initial ?'))return
 tariffBusy=true;$('tariffSave').disabled=true
 try{
  if(await save([...mine,...rows])){
   $('tariffDialog').close();$('tariffText').value='';$('tariffList').replaceChildren()
   $('tariffStatus').textContent=''
   alert(rows.length+' référence(s) ajoutée(s).')
  }
 }finally{tariffBusy=false;$('tariffSave').disabled=false}
}

lpBoot().finally(()=>$('lpConnect').disabled=false)
