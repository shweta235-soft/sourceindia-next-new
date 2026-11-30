/** Four unauthorized mutation checks + validation of read-only categories POST. Never authorized writes. */
const base=process.env.BULK152_URL||'http://localhost:3000',p='/v2/api/sub_categories';
const cases=[['PUT',p+'/1','{}'],['DELETE',p+'/1',null],['PATCH',p+'/1/status','{"status":1}'],['PATCH',p+'/1/delete_status','{"is_delete":1}']];
let pass=0,fail=0;
for(const [method,path,body] of cases){
 try{const response=await fetch(base+path,{method,headers:{'Content-Type':'application/json'},...(body?{body}:{}),signal:AbortSignal.timeout(12000)});
 if(response.status===403){pass++;console.log('PASS default-deny',method,path,403);}else{fail++;console.log('FAIL',method,path,response.status);}
 }catch(e){fail++;console.log('ERROR',method,path,e.cause?.code||e.name);}
}
try{const response=await fetch(base+p+'/categories',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"categories":[]}',signal:AbortSignal.timeout(12000)});
 const result=await response.json();if(response.status===200&&Array.isArray(result)&&result.length===0){pass++;console.log('PASS read-only POST /categories empty array 200');}else{fail++;console.log('FAIL read-only POST categories',response.status);}
}catch(e){fail++;console.log('ERROR read-only categories',e.cause?.code||e.name);}
console.log(`BULK152 SAFE HTTP PASS=${pass} FAIL=${fail} TOTAL=5`);
if(fail)process.exitCode=1;
