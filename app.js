const $=id=>document.getElementById(id),cats=['Toutes','Écrans','Claviers','Batteries','Chargeurs','Mémoire','Autres'],A='Atlas Pro 14',B='Nova Book 15',C='Atlas Air 14'
const demo=[['Écran 14″ Full HD IPS','LCD-140',1,A+', '+C,8500],['Clavier AZERTY rétroéclairé','KEY-14',2,A,2500],['Batterie à 3 cellules · 42 Wh','BAT-42',3,A+', '+B,5000],['Chargeur USB-C · 65 W','AC-65',4,A+', '+B+', '+C,2000],['Mémoire RAM DDR4 de 8 Go','RAM-08',5,B+', '+C,3500],['Écran 15,6″ Full HD','LCD-156',1,B,9800]]
let mine=JSON.parse(localStorage.getItem('lp.parts')||'[]'),data=mine.length?mine:demo,cart={},filter=0,idx
$('mode').value=mine.length?'user':'demo'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),money=n=>n.toLocaleString('fr-FR')+' DA',norm=s=>s.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f\s_-]/g,'')
const art=['','<rect x="5" y="6" width="70" height="46" rx="3"/><path fill="#7ec0ee" d="M9 10H71V47H9Z"/><path fill="#366394" d="M9 46 40 19 53 33 71 21V47H9"/>','<rect x="1" y="12" width="78" height="35" rx="4"/>'+Array.from({length:30},(_,i)=>'<rect fill="#a5b9cf" x="'+(5+i%10*7.2)+'" y="'+(16+Math.floor(i/10)*8)+'" width="5" height="5"/>').join('')+'<rect x="23" y="40" width="34" height="3" fill="white"/>','<path d="M5 15H26V9H50V15H75V48H5Z"/><path fill="#ff934d" d="M43 17 31 33H39L36 44 50 27H41Z"/>','<path fill="none" stroke="#24374a" stroke-width="4" d="M41 25C84 -12 77 56 57 50L46 49"/><rect x="5" y="10" width="39" height="34" rx="6"/><path stroke="#abc" stroke-width="3" d="M13 19H35M13 25H26"/>','<rect x="2" y="14" width="76" height="32" fill="#298473"/><path stroke="#ffbe44" stroke-width="5" d="M5 45H75"/><path stroke="#162d36" stroke-width="12" d="M14 21V38M31 21V38M48 21V38M65 21V38"/>','<path d="M40 4 72 20V42L40 58 8 42V20Z"/><path fill="none" stroke="white" d="M8 20 40 36 72 20M40 36V58"/>']
function render(){
$('notice').hidden=data!==demo
$('filters').innerHTML=cats.map((c,i)=>'<button class="'+(i===filter?'active':'')+'" onclick="filter='+i+';render()">'+c+'</button>').join('')
let list=data.map((p,i)=>({p,i})).filter(({p})=>(!filter||p[2]===filter)&&norm([p[0],p[1],cats[p[2]],p[3]].join('|')).includes(norm($('q').value))).sort((a,b)=>(a.p[4]-b.p[4])*$('sort').value)
$('matches').textContent=list.length+' pièce'+(list.length===1?'':'s')
$('results').innerHTML=list.map(({p,i})=>'<div class=row><svg class=pic viewBox="0 0 80 60" fill="#26394f">'+art[p[2]]+'</svg><div class=info><span class=ref>'+esc(p[1])+'</span><b>'+esc(p[0])+'</b><small>'+esc(p[3])+'</small></div>'+(data===mine?'<button class=edit onclick="edit('+i+')">Modifier</button>':'')+'<span class=price>'+money(p[4])+'</span><button class=add aria-label="Ajouter au devis" onclick="change('+i+',1)">+</button></div>').join('')||'<div class=empty>Aucune pièce trouvée. Vérifiez le modèle, la référence et les filtres.</div>'
}
function change(i,d){cart[i]=(cart[i]||0)+d;if(!cart[i])delete cart[i];calc()}
function calc(){
$('printhead').textContent='Louest Parts · '+new Date().toLocaleDateString('fr-FR')+(data===demo?' — Démonstration, prix fictifs':'')
let total=0,n=0
$('basket').innerHTML=Object.entries(cart).map(([i,k])=>{let p=data[i];total+=p[4]*k;n+=k;return '<div class=item>'+esc(p[0])+'<br><small>'+esc(p[1])+' · '+k+' × '+money(p[4])+'</small><div class=line><button onclick="change('+i+',-1)">−</button>'+k+'<button onclick="change('+i+',1)">+</button><b class=end>'+money(p[4]*k)+'</b></div></div>'}).join('')||'<div class=empty><svg width="52" height="56" fill="none" stroke="#8093aa" stroke-width="2"><rect x="8" y="3" width="36" height="49" rx="6"/><path d="M16 15H36M16 23H36M16 31H28M25 36V47M20 41H30"/></svg>Votre devis est vide<br><small>Utilisez le bouton + pour ajouter une pièce.</small></div>'
$('qty').textContent=n;$('count').textContent=data===demo?'Démo':n;$('sub').textContent=money(total)
let t=total+Number($('labor').value)-Number($('discount').value),valid=t>=0&&$('labor').validity.valid&&$('discount').validity.valid
$('sum').textContent=valid?money(t):'À corriger';$('printbtn').disabled=!valid||!n
}
function reset(){cart={};$('labor').value=$('discount').value=0;calc()}
function switchData(){data=$('mode').value==='demo'?demo:mine;filter=0;$('q').value='';reset();render()}
$('mode').onchange=()=>{if(Object.keys(cart).length&&!confirm('Changer de catalogue et vider le devis ?')){$('mode').value=data===demo?'demo':'user';return}switchData()}
$('clear').onclick=reset;$('labor').oninput=$('discount').oninput=calc;$('q').oninput=$('sort').onchange=render
$('category').innerHTML=cats.slice(1).map((c,i)=>'<option value="'+(i+1)+'">'+c+'</option>').join('')
let fields=['part','code','category','models','cost']
function edit(i){idx=i;$('heading').textContent=i==null?'Ajouter une pièce':'Modifier la pièce';fields.forEach((f,j)=>$(f).value=(mine[i]||['','',1,'',''])[j]);$('modal').showModal()}
$('editor').onsubmit=e=>{e.preventDefault();let p=fields.map(f=>$(f).value.trim());p[2]=+p[2];p[4]=+p[4];if(mine.some((r,i)=>idx!==i&&norm(r[1])===norm(p[1])))return alert('Cette référence existe déjà.')
if(data===demo&&Object.keys(cart).length&&!confirm('Passer à vos pièces et vider le devis de démonstration ?'))return
let next=mine.slice();next[idx??mine.length]=p;try{localStorage.setItem('lp.parts',JSON.stringify(next))}catch{return alert('Impossible d’enregistrer la pièce dans ce navigateur.')}
mine=next;$('modal').close();if(data===demo){$('mode').value='user';switchData()}else{data=mine;filter=0;$('q').value='';render();calc()}}
render();calc()
