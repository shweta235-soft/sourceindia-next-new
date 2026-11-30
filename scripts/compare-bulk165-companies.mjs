// Read-only comparison. This script sends GET only to both servers, no writes.
// Original Express order is unspecified, so compare canonical sorted multisets.
const next=(process.env.BULK165_NEXT_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const express=(process.env.BULK165_EXPRESS_URL||'http://127.0.0.1:5000').replace(/\/$/,'');
function canonical(data){
  if(!Array.isArray(data)) throw Error('Expected JSON array');
  return data.map(row=>{
    if(!row || typeof row!=='object' || Array.isArray(row)) throw Error('Invalid company row');
    const keys=Object.keys(row).sort().join(',');
    if(keys!=='id,organization_name,organization_slug') throw Error(`Unexpected row keys ${keys}`);
    return JSON.stringify([row.id,row.organization_name,row.organization_slug]);
  }).sort();
}
async function get(url){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),25000);
  try{
    const res=await fetch(url+'/v2/api/companies/all',{method:'GET',redirect:'manual',cache:'no-store',signal:controller.signal});
    if(!res.ok) throw Error(`HTTP ${res.status} from ${url}`);
    return canonical(await res.json());
  }finally{clearTimeout(timeout)}
}
try{
  const [a,b]=await Promise.all([get(next),get(express)]);
  if(a.length!==b.length) throw Error(`DIFF count: Next=${a.length} Express=${b.length}`);
  for(let i=0;i<a.length;i++) if(a[i]!==b[i]) throw Error(`DIFF row at sorted index ${i}`);
  console.log(`BULK165 READ-ONLY PARITY: MATCH=1 DIFF=0 ROWS=${a.length}`);
}catch(e){console.error(`BULK165 READ-ONLY PARITY: MATCH=0 DIFF=1 ${e.message}`);process.exitCode=1;}
