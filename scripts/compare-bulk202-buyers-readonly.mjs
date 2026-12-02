// Explicit opt-in, localhost-only, authenticated READ parity probe.
// No response bodies, cookies, tokens, or personal details are logged or saved.
import assert from 'node:assert/strict';
const args=process.argv.slice(2);
const arg=n=>args.find(x=>x.startsWith('--'+n+'='))?.slice(n.length+3);
if(!args.includes('--http-safe')){
 console.log('BULK202 READ PARITY: SKIP (use --http-safe with local origins and authorized credentials)');
 process.exit(0);
}
const legacy=arg('legacy'),next=arg('next');
const local=url=>{try{const u=new URL(url);assert.equal(u.protocol,'http:');assert.ok(['127.0.0.1','localhost','[::1]'].includes(u.hostname));assert.equal(u.pathname,'/');assert.equal(u.search,'');return u.origin;}catch{throw Error('Both origins must be exact http://localhost or http://127.0.0.1 URLs');}};
if(!legacy||!next)throw Error('--legacy and --next local origins are required');
const legacyBase=local(legacy),nextBase=local(next);
const legacyAuth=process.env.BULK202_LEGACY_AUTH;
const nextCookie=process.env.BULK202_NEXT_COOKIE;
if(!legacyAuth||!nextCookie){console.log('BULK202 READ PARITY: SKIP (BULK202_LEGACY_AUTH and BULK202_NEXT_COOKIE not set)');process.exit(0);}
if(legacyAuth.includes('\n')||nextCookie.includes('\n'))throw Error('Invalid headers');
const id=process.env.BULK202_BUYER_ID;
const paths=['/v2/api/buyers/'];
if(id&&/^[1-9]\d{0,14}$/.test(id))paths.push('/v2/api/buyers/'+id);
function visibleKeys(v){return v&&typeof v==='object'&&!Array.isArray(v)?Object.keys(v).sort():[];}
for(const path of paths){
 const options=(value)=>({method:'GET',headers:value,redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(20000)});
 const [a,b]=await Promise.all([
  fetch(legacyBase+path,options({Authorization:legacyAuth})),
  fetch(nextBase+path,options({Cookie:nextCookie}))
 ]);
 const ja=await a.json().catch(()=>null),jb=await b.json().catch(()=>null);
 const aa=Array.isArray(ja)?ja:ja===null?[]:[ja],bb=Array.isArray(jb)?jb:jb===null?[]:[jb];
 const keyA=visibleKeys(aa[0]),keyB=visibleKeys(bb[0]);
 const missing=keyA.filter(k=>!['password','real_password','remember_token','otp','email_token'].includes(k)&&!keyB.includes(k));
 const statusMatch=a.status===b.status,countsMatch=aa.length===bb.length;
 const ok=statusMatch&&countsMatch&&missing.length===0;
 console.log(`${ok?'MATCH':'DIFF'} ${path}: status=${statusMatch?'same':'different'}; count=${countsMatch?'same':'different'}; missing_nonsecret_keys=${missing.length}`);
 if(!ok)process.exitCode=1;
}
console.log('BULK202 probe: no response bodies or credentials printed/saved. Sensitive legacy fields intentionally excluded.');
