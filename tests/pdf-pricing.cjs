
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../phones.js'),'utf8');
const parse=new Function(src.slice(src.indexOf('function tariffModel('),src.indexOf('function tariffPart('))+';return tariffRows')();
const pick=s=>{const rows=parse(s);assert.equal(rows.length,1);return rows[0]};
const check=(s,buy,sell,qty,model)=>{const r=pick(s);assert.equal(r.buy,buy,s);assert.equal(r.sell,sell,s);assert.equal(r.qty,qty,s);assert.equal(r.model,model,s)};
check('BAT-A36 Batterie Samsung Galaxy A36 5G 2500 DA',2500,'',0,'Samsung Galaxy A36 5G');
check('Achat Vente\nBAT-A36 Batterie Samsung Galaxy A36 5G 2 500 3 500',2500,3500,0,'Samsung Galaxy A36 5G');
check('Achat Vente\nBAT-A36 Batterie Samsung Galaxy A36 5G 2.500,00 DA 3.500,00 DA',2500,3500,0,'Samsung Galaxy A36 5G');
check('Quantité Achat Vente\nBAT-A36 Batterie Samsung Galaxy A36 5G 2 2\u202f500 3\u00a0500',2500,3500,2,'Samsung Galaxy A36 5G');
check('Écran Redmi Note 13 Pro 5G 4500 DA',4500,'',0,'Redmi Note 13 Pro 5G');
check('Achat Vente\nÉcran iPhone 13 500 600',500,600,0,'iPhone 13');
check('Achat Vente\nÉcran Samsung A36 100 500 600','','',0,'Samsung A36');
check('Batterie iPhone 13 Pro Max 3500 DA',3500,'',0,'iPhone 13 Pro Max');
check('Achat Vente\nÉcran Samsung S24 Ultra 5G 15000 20000',15000,20000,0,'Samsung S24 Ultra 5G');
console.log('PDF PRICING TEST PASSED: grouped thousands, quantities, decimal zero, 4G/5G variants, ambiguity blocked');
