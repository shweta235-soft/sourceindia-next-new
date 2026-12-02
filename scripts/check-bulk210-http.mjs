// Anonymous same-origin GET checks only. No cookies, writes, or legacy Express dependency.
const base=process.env.BULK210_NEXT_URL??'http://127.0.0.1:3000';
const paths=['circular','enquiry','home-settings','mail-history','management','member','menu','report'].map(s=>`/admin/${s}-data`);
let pass=0,fail=0;
for(const path of paths){
 try{
  const response=await fetch(new URL(path,base),{method:'GET',redirect:'manual',signal:AbortSignal.timeout(8000),cache:'no-store'});
  const ok=response.status===401;
  console.log(`${ok?'PASS':'FAIL'} ${path}: HTTP ${response.status} (expected anonymous 401)`);
  ok?pass++:fail++;
 }catch(error){fail++;console.error(`FAIL ${path}: ${error instanceof Error?error.message:String(error)}`);}
}
console.log(`BULK210 ANON ADMIN HTTP: PASS=${pass} FAIL=${fail} TOTAL=${paths.length}; no writes or credentials.`);
if(fail)process.exitCode=1;
