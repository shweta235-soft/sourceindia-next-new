// BULK163: safe read-only GET probes, no writes.
const base=(process.env.BULK163_NEXT_URL??'http://127.0.0.1:3000').replace(/\/$/,'');
const paths=[['/v2/api/keywords/count',200],['/v2/api/keywords/server-side?page=1&limit=2',200],['/v2/api/keywords/by-subcategory/invalid',400],['/v2/api/keywords/all',501]];
let pass=0,fail=0;for(const[path,status]of paths){try{const r=await fetch(base+path,{method:'GET',signal:AbortSignal.timeout(15000)});if(r.status===status){pass++;console.log('PASS',r.status,path);}else{fail++;console.log('FAIL',r.status,path,'expected',status);}}catch(e){fail++;console.log('FAIL',path,e.message);}}console.log(`BULK163 SAFE HTTP: PASS=${pass} FAIL=${fail}`);if(fail)process.exitCode=1;
