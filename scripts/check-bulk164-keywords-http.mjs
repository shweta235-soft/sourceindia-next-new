// BULK164: intentionally GET-only: no original GET that synchronizes DB.
const base=(process.env.BULK164_NEXT_URL??'http://127.0.0.1:3000').replace(/\/$/,'');
const cases=[['/v2/api/keywords/count',200],['/v2/api/keywords/invalid',400],['/v2/api/keywords/999999999999999',404]];
let pass=0,fail=0;
for(const [path,expected] of cases){try{
 const r=await fetch(base+path,{method:'GET',signal:AbortSignal.timeout(15000)});
 if(r.status===expected){pass++;console.log('PASS',r.status,path);}else{fail++;console.log('FAIL',r.status,path,'expected',expected);}
}catch(e){fail++;console.log('FAIL',path,e.message);}}
console.log(`BULK164 SAFE HTTP: PASS=${pass} FAIL=${fail}`);if(fail)process.exitCode=1;
