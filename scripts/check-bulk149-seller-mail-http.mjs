/** BULK149: Default-deny write boundary and inert tracking pixel, no authorized writes. */
const base=process.env.BULK149_URL||'http://localhost:3000';
const urls=[
 ['POST','/v2/api/seller_mail_histories/bulk-resend-failed/example-code'],
 ['POST','/v2/api/seller_mail_histories/1/resend'],
 ['DELETE','/v2/api/seller_mail_histories/delete-selected'],
 ['DELETE','/v2/api/seller_mail_histories/1'],
 ['PATCH','/v2/api/seller_mail_histories/1/status'],
 ['PATCH','/v2/api/seller_mail_histories/1/delete_status'],
];
let pass=0,fail=0;
for(const [method,path] of urls){
 try{const res=await fetch(base+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify({ids:[1],status:1,is_delete:1}),signal:AbortSignal.timeout(12000)});
  const ok=res.status===403;if(ok)pass++;else fail++;console.log(ok?'PASS':'FAIL',method,path,res.status);
 }catch(e){fail++;console.log('FAIL',method,path,e.cause?.code||e.message);}
}
// Never use a real tracking token here. A nonexistent token must return 1x1 GIF.
try{const r=await fetch(base+'/v2/api/seller_mail_histories/track-open/bulk149-invalid-token',{signal:AbortSignal.timeout(12000)});
 const body=await r.arrayBuffer(),ok=r.status===200&&(r.headers.get('content-type')||'').includes('image/gif')&&body.byteLength>25&&body.byteLength<100;
 if(ok)pass++;else fail++;console.log(ok?'PASS':'FAIL','inert tracking GIF',r.status,body.byteLength);
}catch(e){fail++;console.log('FAIL','inert tracking GIF',e.message);}
console.log(`BULK149 SAFE HTTP RESULTS: PASS=${pass} FAIL=${fail} TOTAL=${urls.length+1}`);if(fail)process.exitCode=1;
