// Read-only GET parity: only run with authorized Next.js admin cookie.
// Existing Express endpoint historically has no admin guard; Next.js intentionally protects diagnostics.
const next=(process.env.BULK166_NEXT_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const express=(process.env.BULK166_EXPRESS_URL||'http://127.0.0.1:5000').replace(/\/$/,'');
const cookie=process.env.BULK166_ADMIN_COOKIE;
if(!cookie){console.error('BULK166 PARITY SKIP: set BULK166_ADMIN_COOKIE to your own authorized admin cookie; no requests sent.');process.exitCode=2;}
const path='/v2/api/category_conflict_logs/server-side?page=1&limit=10';
async function get(base,headers={}){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 try{const r=await fetch(base+path,{method:'GET',headers,redirect:'manual',cache:'no-store',signal:controller.signal});
 if(r.status!==200)throw Error(`${base} HTTP ${r.status}`);const d=await r.json();
 if(!d||!Array.isArray(d.data)||!Number.isInteger(d.totalRecords)||!Number.isInteger(d.filteredRecords))throw Error('Unexpected response shape');
 return d;
 }finally{clearTimeout(timer);}}
const canonical=(d)=>JSON.stringify({data:d.data.map(row=>({id:row.id,uuid:row.uuid,source_module:row.source_module,conflict_module:row.conflict_module,conflict_flow:row.conflict_flow,conflict_name:row.conflict_name,created_at:row.created_at,updated_at:row.updated_at})),totalRecords:d.totalRecords,filteredRecords:d.filteredRecords});
try{const [a,b]=await Promise.all([get(next,{Cookie:cookie}),get(express)]);
 if(canonical(a)!==canonical(b))throw Error(`DIFF Next=${a.data.length}/${a.filteredRecords} Express=${b.data.length}/${b.filteredRecords}`);
 console.log(`BULK166 READ-ONLY PARITY: MATCH=1 DIFF=0 ROWS=${a.data.length}`);
}catch(e){console.error(`BULK166 READ-ONLY PARITY: MATCH=0 DIFF=1 ${e.message}`);process.exitCode=1;}
