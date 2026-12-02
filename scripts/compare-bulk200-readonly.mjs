/** Optional local-only Express→Next GET parity, excludes mutating legacy GET endpoints. */
const args=process.argv.slice(2);
if(!args.includes('--http-safe')){
 console.log('BULK200 parity: skipped by default. Opt in only with --http-safe --legacy=http://127.0.0.1:5000 --next=http://127.0.0.1:3000');
 process.exit(0);
}
const get=(key)=>args.find(x=>x.startsWith(`--${key}=`))?.slice(key.length+3);
const legacy=get('legacy'),next=get('next');
const local=(value)=>{try{const u=new URL(value);return u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)&&u.pathname==='/'&&!u.username&&!u.password&&!u.search&&!u.hash;}catch{return false;}};
if(!local(legacy)||!local(next)||new URL(legacy).origin===new URL(next).origin)throw Error('Different local loopback Express and Next origins required.');
const cases=['/v2/api/keywords/not-a-number','/v2/api/keywords/999999999999999','/v2/api/categories/count'];
let matched=0;
for(const path of cases){
 const go=async(base)=>{const r=await fetch(new URL(path,base),{redirect:'manual',signal:AbortSignal.timeout(9000)});const text=await r.text();let body;try{body=JSON.parse(text);}catch{body=null;}return {status:r.status,body};};
 const [a,b]=await Promise.all([go(legacy),go(next)]);
 const pass=a.status===b.status&&JSON.stringify(a.body)===JSON.stringify(b.body);
 console.log(`${pass?'MATCH':'DIFF'} GET ${path}: Express ${a.status} / Next ${b.status}`);if(pass)matched++;
}
console.log(`BULK200 READ-ONLY PARITY: ${matched}/${cases.length} sample matches. Not full behavior parity.`);
if(matched!==cases.length)process.exitCode=2;
