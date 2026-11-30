/** BULK151: sends only unauthorized mutation probes. No valid QA token, no file uploads. */
const base=process.env.BULK151_URL||'http://localhost:3000',prefix='/v2/api/sub_categories';
const cases=[['POST',prefix],['DELETE',prefix+'/delete-selected']];
let pass=0,fail=0;
for(const [method,path] of cases){try{
 const response=await fetch(base+path,{method,headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(12000)});
 if(response.status===403){pass++;console.log('PASS unauthorized denied',method,path,403);}else{fail++;console.log('FAIL',method,path,response.status);}
 }catch(error){fail++;console.log('ERROR',method,path,error.cause?.code||error.name);}
}
console.log(`BULK151 SAFE HTTP PASS=${pass} FAIL=${fail} TOTAL=${cases.length}`);
if(fail)process.exitCode=1;
