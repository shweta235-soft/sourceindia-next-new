/** BULK226: only GET to the four public APIs; no writes, account data or secrets. */
const origin=(process.env.BULK226_NEXT_ORIGIN||'http://127.0.0.1:3000').replace(/\/+$/,'');
const probes=[
 ['categories','/v2/api/categories/category-item?is_delete=0&status=1&is_home=0',x=>Array.isArray(x)],
 ['company-list','/v2/api/products/companies?is_delete=0&status=1&limit=12&page=1&is_seller=1',x=>x&&Array.isArray(x.companies)&&typeof x.total==='number'],
 ['buyer-list','/v2/api/products/companies?is_delete=0&status=1&limit=12&page=1&is_seller=0',x=>x&&Array.isArray(x.companies)&&typeof x.total==='number'],
 ['trading-list','/v2/api/products/companies?is_delete=0&status=1&limit=12&page=1&is_trading=1',x=>x&&Array.isArray(x.companies)&&typeof x.total==='number'],
];let pass=0;
for(const [name,path,shape] of probes){
 try{
  const r=await fetch(origin+path,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
  const type=r.headers.get('content-type')||'';
  const data=type.includes('application/json')?await r.json():null;
  if(r.status===200&&shape(data)){
   console.log('PASS '+name+': 200 native JSON shape'+(name==='categories'?' categories='+(data.length):' total='+data.total));pass++;
  }else{
   const detail=data&&typeof data==='object'&&typeof(data.message??data.error)==='string'?(data.message??data.error):'not a matching JSON response';
   console.error('FAIL '+name+': HTTP '+r.status+'; '+String(detail).slice(0,130));
  }
 }catch(e){console.error('FAIL '+name+': '+(e instanceof Error?e.message:String(e)))}
}
console.log('BULK226 LIVE PUBLIC GET: PASS='+pass+' FAIL='+(probes.length-pass)+' TOTAL='+probes.length+'; no writes');
if(pass!==probes.length)process.exitCode=1;
