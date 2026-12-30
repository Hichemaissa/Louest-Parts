const $=id=>document.getElementById(id),cats=['Toutes','Écrans','Claviers','Batteries','Chargeurs','Mémoire','Autres','SSD','Cartes mères','Ventilateurs','Charnières','Nappes','Connecteurs','Coques'],A='Atlas Pro 14',B='Nova Book 15',C='Atlas Air 14'
const demo=[['Écran 14″ Full HD IPS','LCD-140',1,A+', '+C,8500],['Clavier AZERTY rétroéclairé','KEY-14',2,A,2500],['Batterie à 3 cellules · 42 Wh','BAT-42',3,A+', '+B,5000],['Chargeur USB-C · 65 W','AC-65',4,A+', '+B+', '+C,2000],['Mémoire RAM DDR4 de 8 Go','RAM-08',5,B+', '+C,3500],['Écran 15,6″ Full HD','LCD-156',1,B,9800]]
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),money=n=>n.toLocaleString('fr-FR')+' DA',norm=s=>s.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f\s_-]/g,'')
const art=['','<rect x="5" y="6" width="70" height="46" rx="3"/><path fill="#7ec0ee" d="M9 10H71V47H9Z"/><path fill="#366394" d="M9 46 40 19 53 33 71 21V47H9"/>','<rect x="1" y="12" width="78" height="35" rx="4"/>'+Array.from({length:30},(_,i)=>'<rect fill="#a5b9cf" x="'+(5+i%10*7.2)+'" y="'+(16+Math.floor(i/10)*8)+'" width="5" height="5"/>').join('')+'<rect x="23" y="40" width="34" height="3" fill="white"/>','<path d="M5 15H26V9H50V15H75V48H5Z"/><path fill="#ff934d" d="M43 17 31 33H39L36 44 50 27H41Z"/>','<path fill="none" stroke="#24374a" stroke-width="4" d="M41 25C84 -12 77 56 57 50L46 49"/><rect x="5" y="10" width="39" height="34" rx="6"/><path stroke="#abc" stroke-width="3" d="M13 19H35M13 25H26"/>','<rect x="2" y="14" width="76" height="32" fill="#298473"/><path stroke="#ffbe44" stroke-width="5" d="M5 45H75"/><path stroke="#162d36" stroke-width="12" d="M14 21V38M31 21V38M48 21V38M65 21V38"/>','<path d="M40 4 72 20V42L40 58 8 42V20Z"/><path fill="none" stroke="white" d="M8 20 40 36 72 20M40 36V58"/>']

let mine=[],official=[],data=[],cart={},filter=0,db,editing,ready=false
const key=p=>norm(p[1]), source=p=>official.find(x=>norm(x.ref)===key(p))
const valid=p=>Array.isArray(p)&&p.length>=5&&p.length<=6&&[0,1,3].every(i=>typeof p[i]==='string'&&norm(p[i])&&p[i].length<=2000)&&Number.isInteger(p[2])&&cats[p[2]]&&p[2]>0&&[p[4],p[5]??0].every(v=>Number.isInteger(v)&&v>=0&&v<=999999999)
function storage(write){
 return new Promise((resolve,reject)=>{
 const t=db.transaction('local',write?'readwrite':'readonly'),s=t.objectStore('local')
 const r=write?s.put(write,'parts'):s.get('parts')
 t.oncomplete=()=>resolve(r.result);t.onabort=()=>reject(t.error)
 })
}
async function start(){
 try{
 db=await new Promise((ok,fail)=>{let r=indexedDB.open('LouestParts',1);r.onupgradeneeded=()=>r.result.createObjectStore('local');r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})
 let saved=await storage()
 if(!saved){saved=JSON.parse(localStorage.getItem('lp.parts')||'[]');if(!Array.isArray(saved)||!saved.every(valid))throw Error();await storage(saved)}
 mine=saved;ready=true
 }catch{alert('Stockage local indisponible. Vos données existantes restent intactes.')}
 try{const res=await fetch('./catalog.json',{cache:'no-cache'});if(!res.ok)throw Error();official=await res.json()}catch{official=[]}
 rebuild()
}
function rebuild(){
 const items=Object.entries(cart).map(([i,k])=>[key(data[i]),k])
 data=$('mode').value==='demo'?demo:$('mode').value==='user'?[...mine]:[...mine,...official.filter(o=>!mine.some(p=>key(p)===norm(o.ref))).map(o=>[o.name,o.ref,o.category,o.models.join(', '),null])]
 cart={};for(const [id,n] of items){let i=data.findIndex(p=>key(p)===id);if(i>=0&&data[i][4]!=null)cart[i]=n}
 $('suggestions').replaceChildren(...[...new Set(data.flatMap(p=>[p[1],...p[3].split(',').map(x=>x.trim())]))].map(s=>new Option(s,s)))
 render();calc()
}
function searchPart(p,term,words){
 const fields=[p[0],p[1],cats[p[2]]].map(norm)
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
 $('status').textContent=demoMode?'':$('mode').value==='user'?'Pièces enregistrées sur cet appareil uniquement.':(official.length?'Catalogue Dell et pièces personnelles. Vérifiez la variante exacte du PC avant commande.':'Catalogue Dell indisponible. Seules vos pièces locales sont affichées.')
 $('filters').innerHTML=cats.map((c,i)=>!i||data.some(p=>p[2]===i)?'<button class="'+(i===filter?'active':'')+'" onclick="filter='+i+';render()">'+c+'</button>':'').join('')
 const term=norm($('q').value)
 const words=$('q').value.split(/\s+/).map(norm).filter(Boolean)
 const order=Number($('sort').value)
 let list=[]
 data.forEach((p,i)=>{
   if(filter&&p[2]!==filter)return
   const match=searchPart(p,term,words)
   if(match)list.push({p,i,...match})
 })
 list.sort((a,b)=>(order?0:b.rank-a.rank)||Number(a.p[4]==null)-Number(b.p[4]==null)||(a.p[4]-b.p[4])*order)
 $('matches').textContent=list.length+' pièce'+(list.length===1?'':'s')
 $('results').innerHTML=list.map(({p,i,models})=>{
 let o=source(p)
 let confirmed=!demoMode&&o&&p[3]===o.models.join(', ')&&p[2]===o.category&&p[0]===o.name
 let tag=confirmed?'<a target="_blank" rel="noopener" href="'+o.source+'">Compatibilité Dell ↗</a>':demoMode?'':'<small>Fiche personnelle · À vérifier</small>'
 let more=models.length>2?'<details><summary>Voir les '+models.length+' modèles</summary><div>'+models.map(esc).join('<br>')+'</div></details>':''
 return '<div class=row><svg class=pic viewBox="0 0 80 60" fill="#26394f">'+(art[p[2]]||art[6])+'</svg><div class=info><span class=ref>'+esc(p[1])+'</span><b>'+esc(p[0])+'</b>'+tag+'<small>'+models.slice(0,2).map(esc).join(' · ')+'</small>'+more+'</div>'+(!demoMode?'<button class="'+(p[4]==null?'primary':'edit')+'" onclick="edit('+i+')">'+(p[4]==null?'Saisir le prix':'Modifier')+'</button>':'')+(p[4]==null?'':'<span class=price>'+money(p[4])+'</span><button class=add aria-label="Ajouter au devis" onclick="change('+i+',1)">+</button>')+'</div>'
 }).join('')||'<div class=empty>Aucune pièce trouvée. Vérifiez le modèle ou ajoutez une référence.</div>'
}
function change(i,d){cart[i]=(cart[i]||0)+d;if(!cart[i])delete cart[i];calc()}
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
$('printhead').textContent='Louest Parts · '+new Date().toLocaleDateString('fr-FR')+(data===demo?' — Démonstration, prix fictifs':'')
let total=0,n=0
$('basket').innerHTML=Object.entries(cart).map(([i,k])=>{let p=data[i];total+=p[4]*k;n+=k;return '<div class=item>'+esc(p[0])+'<br><small>'+esc(p[1])+' · '+k+' × '+money(p[4])+'</small><div class=line><button onclick="change('+i+',-1)">−</button>'+k+'<button onclick="change('+i+',1)">+</button><b class=end>'+money(p[4]*k)+'</b></div></div>'}).join('')||'<div class=empty><svg width="52" height="56" fill="none" stroke="#8093aa" stroke-width="2"><rect x="8" y="3" width="36" height="49" rx="6"/><path d="M16 15H36M16 23H36M16 31H28M25 36V47M20 41H30"/></svg>Votre devis est vide<br><small>Utilisez le bouton + pour ajouter une pièce.</small></div>'
$('qty').textContent=n;$('count').textContent=data===demo?'Démo':n;$('sub').textContent=money(total)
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
$('category').innerHTML=cats.slice(1).map((c,i)=>'<option value="'+(i+1)+'">'+c+'</option>').join('')
let fields=['part','code','category','models','cost']

function edit(i){
 if(!ready)return alert('Stockage local indisponible. Réessayez après le chargement.')
 editing=data[i]
 const p=editing||['','',1,'',''],fixed=source(p)
 $('heading').textContent=!editing?'Ajouter une pièce':p[4]==null?'Définir le prix':'Modifier la pièce'
 fields.forEach((f,j)=>{$(f).value=p[j]??'';$(f).disabled=!!fixed&&j<4&&p[3]===fixed.models.join(', ')&&p[0]===fixed.name&&p[2]===fixed.category})
 $('buy').value=p[5]??'';$('rate').value='';$('remove').hidden=!mine.includes(editing)
 margin();$('modal').showModal()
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
async function save(next){
 if(!ready)return alert('Stockage indisponible.')
 if(data===demo&&Object.keys(cart).length&&!confirm('Quitter la démo et vider le devis fictif ?'))return
 try{await storage(next)}catch{return alert('Enregistrement impossible. Exportez une sauvegarde.')}
 if(data===demo)reset()
 mine=next;$('mode').value='all';filter=0;$('q').value='';$('modal').close();rebuild()
}
$('editor').onsubmit=e=>{
 e.preventDefault()
 let p=fields.map(f=>$(f).value.trim());p[2]=+p[2];p[4]=+p[4];p[5]=$('buy').value?+$('buy').value:null
 if(!valid(p)||p[3].split(',').some(m=>!m.trim()))return alert('Vérifiez les champs et les modèles.')
 if(mine.some(r=>r!==editing&&key(r)===key(p))||(source(p)&&(!editing||key(editing)!==key(p))))return alert('Cette référence existe déjà. Modifiez sa fiche.')
 let next=mine.slice(),i=next.indexOf(editing);next[i<0?next.length:i]=p;save(next)
}
$('remove').onclick=()=>{if(confirm('Supprimer cette fiche locale et la retirer du devis ?'))save(mine.filter(p=>p!==editing))}
$('backup').onclick=()=>{
 if(!ready||!mine.length)return alert('Aucune pièce locale à exporter.')
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(mine,null,2)],{type:'application/json'}));a.download='Louest-Parts-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value=''
 try{
 if(f.size>10000000)throw Error()
 let rows=JSON.parse(await f.text())
 if(!Array.isArray(rows)||!rows.length||!rows.every(valid)||new Set(rows.map(key)).size!==rows.length)throw Error()
 let merged=new Map(mine.map(p=>[key(p),p])),dup=0
 for(let p of rows){if(merged.has(key(p)))dup++;merged.set(key(p),p)}
 if(confirm('Importer '+rows.length+' fiche(s) ? Références locales remplacées : '+dup+'.'))await save([...merged.values()])
 }catch{alert('Sauvegarde JSON invalide, trop grande ou contenant des doublons.')}
}
start()
