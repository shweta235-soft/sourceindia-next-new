/** Strict no-credentials safety smoke: no mutations should be allowed. */
const base=(process.env.BULK153_URL||'http://localhost:3000').replace(/\/$/,'');
const tests=[['POST','/v2/api/faq_categories',{name:'qa-probe',status:1}],['PUT','/v2/api/faq_categories/1',{name:'qa-probe',status:1}],['DELETE','/v2/api/faq_categories/1',null],['PATCH','/v2/api/faq_categories/1/status',{status:1}]];
let pass=0,fail=0;
for(const [method,path,data] of tests){try{const res=await fetch(base+path,{method,headers:{'content-type':'application/json'},body:data===null?undefined:JSON.stringify(data),redirect:'manual'});if([401,403].includes(res.status)){console.log(`PASS denied ${method} ${path} ${res.status}`);pass++;}else{console.log(`FAIL ${method} ${path}: ${res.status}`);fail++;}}catch(e){console.error(`ERROR ${method} ${path}`,e.message);fail++;}}
console.log(`BULK153 SAFE HTTP PASS=${pass} FAIL=${fail} TOTAL=${tests.length}`);
if(fail)process.exitCode=1;
