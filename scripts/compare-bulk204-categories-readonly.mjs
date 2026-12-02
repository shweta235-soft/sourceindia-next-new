/** Optional original Express vs Next read-only comparison. GET ONLY. */
const next=(process.env.BULK204_NEXT_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const express=(process.env.BULK204_EXPRESS_URL||'').replace(/\/$/,'');
if(!express){console.log('SKIP: set BULK204_EXPRESS_URL for read-only parity.');process.exit(0);}
const paths=['/v2/api/categories/category-item?is_home=1',
'/v2/api/categories/item-category?slug=bulk204-nonexistent-category-xyz',
'/v2/api/categories/999999999999999'];
function normalized(x){if(Array.isArray(x))return x.map(normalized);if(x&&typeof x==='object')return Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,normalized(v)]));return x;}
let mismatches=0;
for(const path of paths){try{
 const [a,b]=await Promise.all([fetch(express+path,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(15000)}),fetch(next+path,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(15000)})]);
 const [ax,bx]=await Promise.all([a.text(),b.text()]);
 const decode=(s)=>{try{return JSON.stringify(normalized(JSON.parse(s)))}catch{return s}};
 const ok=a.status===b.status&&decode(ax)===decode(bx);
 console.log(`${ok?'MATCH':'DIFF'} GET ${path}: Express=${a.status}, Next=${b.status}`);if(!ok)mismatches++;
}catch(e){console.log(`ERROR GET ${path}: ${e.message}`);mismatches++;}}
console.log(`BULK204 READ-ONLY PARITY: ${paths.length-mismatches}/${paths.length} MATCH`);
if(mismatches)process.exitCode=1;
