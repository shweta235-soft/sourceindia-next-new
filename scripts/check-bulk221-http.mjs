const root=process.env.BULK221_NEXT_URL||'http://127.0.0.1:3000';
let base;try{base=new URL(root);if(!['localhost','127.0.0.1','::1','[::1]'].includes(base.hostname)||!['http:','https:'].includes(base.protocol))throw new Error('local URL only')}catch(e){console.error('BULK221 invalid local origin: '+e.message);process.exit(1)}
const keys=['active_seller','inactive_seller','not_completed_seller','not_approve_seller','delete_seller','active_buyer','inactive_buyer','not_approve_buyer','delete_buyer'];
const paths=[...keys.map(x=>'/admin/user-history-data?action=list&page=1&limit=25&mail_type='+x),'/admin/user-history-data?action=list&page=1&limit=25&sortBy=steps'];
let pass=0,fail=0;
for(let i=0;i<paths.length;i++){
  try{const r=await fetch(new URL(paths[i],base),{redirect:'manual',signal:AbortSignal.timeout(7000)});const ok=r.status===401;if(ok)pass++;else fail++;console.log((ok?'PASS ':'FAIL ')+(i<keys.length?keys[i]:'sortBy=steps')+': anonymous HTTP '+r.status)}
  catch(e){fail++;console.log('FAIL '+(i<keys.length?keys[i]:'sortBy=steps')+': '+e.message)}
}
console.log(`BULK221 ANON HTTP: PASS=${pass} FAIL=${fail} TOTAL=${paths.length}; no auth or writes; NOT live authenticated parity.`);process.exitCode=fail?1:0;
