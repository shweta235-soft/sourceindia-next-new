// BULK162 parity: strictly read-only GET requests; explicit bases required to avoid accidental comparisons.
const next=process.env.BULK162_NEXT_URL;const legacy=process.env.BULK162_REACT_API_URL;
if(!next||!legacy){console.log('SKIP: set BULK162_NEXT_URL and BULK162_REACT_API_URL to compare separate running servers (GET only).');process.exit(0);}
const paths=['/v2/api/item_sub_category/count','/v2/api/item_sub_category/999999999999999'];
const canonical=(x)=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)])):x;
let match=0,diff=0,errors=0;
for(const path of paths){try{
 const request=base=>fetch(new URL(path,base),{method:'GET',redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'cache-control':'no-cache'}});
 const [a,b]=await Promise.all([request(legacy),request(next)]);
 const [ta,tb]=await Promise.all([a.text(),b.text()]);let pa,pb;try{pa=canonical(JSON.parse(ta));pb=canonical(JSON.parse(tb));}catch{throw Error('Non-JSON response');}
 const ok=a.status===b.status&&JSON.stringify(pa)===JSON.stringify(pb);console.log(`${ok?'MATCH':'DIFF'} GET ${path} legacy=${a.status} next=${b.status}`);ok?match++:diff++;
 }catch(e){errors++;console.error('ERROR GET',path,e.message);}}
console.log(`BULK162 READ PARITY MATCH=${match} DIFF=${diff} ERROR=${errors}`);if(diff||errors)process.exitCode=1;
