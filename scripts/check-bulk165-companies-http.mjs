const base=(process.env.BULK165_NEXT_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const url=base+'/v2/api/companies/all';
const controller=new AbortController();
const timeout=setTimeout(()=>controller.abort(),15000);
try {
  const res=await fetch(url,{method:'GET',redirect:'manual',cache:'no-store',signal:controller.signal});
  const body=await res.json();
  if(res.status!==200 || !Array.isArray(body)) throw Error(`expected HTTP 200 array, got ${res.status}`);
  for (const [i,row] of body.entries()) {
    if(!row || typeof row!=='object' || Array.isArray(row) || Object.keys(row).sort().join(',')!=='id,organization_name,organization_slug') throw Error(`invalid row keys at index ${i}`);
    if(typeof row.id!=='number' || !Number.isSafeInteger(row.id)) throw Error(`invalid row ID at index ${i}`);
    for(const key of ['organization_name','organization_slug']) if(row[key]!==null && typeof row[key]!=='string') throw Error(`invalid ${key} at index ${i}`);
  }
  console.log(`BULK165 SAFE HTTP: PASS=1 FAIL=0 ROWS=${body.length}`);
} catch(e) {
  console.error('BULK165 SAFE HTTP: PASS=0 FAIL=1 '+e.message);
  process.exitCode=1;
} finally {clearTimeout(timeout);}
