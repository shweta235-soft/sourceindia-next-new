const root=(process.env.BULK167_NEXT_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
let pass=0,fail=0;
for(const [path,want] of [['/v2/api/pages/999999999999999',404]]){
 try{const r=await fetch(root+path,{signal:AbortSignal.timeout(10000),redirect:'manual',cache:'no-store'});if(r.status===want){console.log('PASS',r.status,'GET',path);pass++;}else{console.log('FAIL',r.status,'GET',path,'expected',want);fail++;}}
 catch(e){console.log('FAIL GET',path,e.message);fail++;}
}
const id=process.env.BULK167_PAGE_ID;
if(id&&/^[1-9]\d*$/.test(id)){
 const path='/v2/api/pages/'+id;
 try{const r=await fetch(root+path,{signal:AbortSignal.timeout(10000),cache:'no-store'});const body=await r.json();const ok=r.status===200&&body&&body.id===Number(id)&&typeof body.title==='string';console.log(ok?'PASS':'FAIL',r.status,'GET',path);ok?pass++:fail++;}catch(e){console.log('FAIL GET',path,e.message);fail++;}
}else console.log('SKIP valid page detail (set BULK167_PAGE_ID)');
console.log(`BULK167 SAFE HTTP: PASS=${pass} FAIL=${fail}`);if(fail)process.exitCode=1;
