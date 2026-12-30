const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const file=path.resolve(process.argv[2]),html=path.join(path.dirname(file),'index.html');
cp.execFileSync(process.execPath,[path.join(__dirname,'..','prepare.cjs'),file],{stdio:'inherit'});
let s=fs.readFileSync(file,'utf8'),h=fs.readFileSync(html,'utf8');
const patch=(a,b)=>{if(!s.includes(a))throw Error('Android anchor missing '+a.slice(0,80));s=s.replace(a,b)};
const hp=(a,b)=>{if(!h.includes(a))throw Error('Android HTML anchor missing '+a.slice(0,80));h=h.replace(a,b)};
patch('const trialBridge=window.lpTrial;',`const nativePlugin=window.Capacitor?.registerPlugin?.('LocalLicense')||window.Capacitor?.Plugins?.LocalLicense;
if(!nativePlugin)throw Error('Pont Android indisponible.');
let trialQuotes=[];
const trialBridge={status:()=>nativePlugin.status(),activate:token=>nativePlugin.activate({token}),read:()=>nativePlugin.read(),commit:(expected,parts,sale)=>nativePlugin.commit({expected,parts,sale:sale??null})};`);
patch('mine=state.parts;sales=state.sales;ready=true','mine=state.parts;sales=state.sales;trialQuotes=state.quotes;ready=true');
const a=s.indexOf('function quoteRead(){'),b=s.indexOf('function importPlan(',a);if(a<0||b<0)throw Error('Android quote anchors');
s=s.slice(0,a)+`function quoteRead(){return trialQuotes.slice()}
async function quoteWrite(rows){if(!Array.isArray(rows)||!rows.every(validQuote))throw Error('Devis invalides');await nativePlugin.quotesWrite({quotes:rows});trialQuotes=rows.slice()}
`+s.slice(b);
patch('try{quoteWrite(mergeRecords(quoteRead(),plan.quotes))}','try{await quoteWrite(mergeRecords(quoteRead(),plan.quotes))}');
hp('row.children[3].onclick=()=>{','row.children[3].onclick=async()=>{');
hp('try{quoteWrite(read().filter(x=>x.id!==q.id));list()}','try{await quoteWrite(read().filter(x=>x.id!==q.id));list()}');
hp("$('archive').onclick=()=>{","$('archive').onclick=async()=>{");
hp('try{quoteWrite([q,...read()])}','try{await quoteWrite([q,...read()])}');
hp("migrate.onclick=()=>{","migrate.onclick=async()=>{");
hp("quoteWrite(mergeRecords(quoteRead(),old));list();","await quoteWrite(mergeRecords(quoteRead(),old));list();");
hp("if(window.lpTrial)return;","if(window.Capacitor?.isNativePlatform?.()){document.documentElement.classList.add('lp-native');return}");
// Do not leave the unused Cloud login visible even if main logic fails.
h=h.replace('</html>','<style>#lpBar{display:none!important}</style></html>');
new Function(s);for(const m of h.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new Function(m[1]);fs.writeFileSync(file,s);fs.writeFileSync(html,h);console.log('Android licensed renderer prepared.');
