// BULK201 buyers audit: static evidence only, no DB or HTTP requests.
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
const root=process.cwd();
const read=p=>readFileSync(join(root,p),'utf8');
const six=[
 {method:'POST',route:'/v2/api/buyers/',file:'src/app/v2/api/buyers/route.ts',express:'createBuyer',native:'bulk169CreateBuyer',focus:'QA-gated create and two image uploads'},
 {method:'GET',route:'/v2/api/buyers/',file:'src/app/v2/api/buyers/route.ts',express:'getAllBuyer',native:'bulk168Read',focus:'Result limit 2000 and sensitive-field redaction differ intentionally'},
 {method:'GET',route:'/v2/api/buyers/:id',file:'src/app/v2/api/buyers/[id]/route.ts',express:'getBuyerById',native:'bulk168Read',focus:'Detail shape and intentional sensitive-field redaction'},
 {method:'PUT',route:'/v2/api/buyers/:id',file:'src/app/v2/api/buyers/[id]/route.ts',express:'updateBuyer',native:'bulk169UpdateBuyer',focus:'BULK201 QA-only image replacement, preserves older assets'},
 {method:'DELETE',route:'/v2/api/buyers/:id',file:'src/app/v2/api/buyers/[id]/route.ts',express:'deleteBuyer',native:'bulk169DeleteBuyer',focus:'Legacy physical deletion vs safe relationship blockers'},
 {method:'PATCH',route:'/v2/api/buyers/:id/delete_status',file:'src/app/v2/api/buyers/[id]/delete_status/route.ts',express:'updateBuyerDeleteStatus',native:'bulk169BuyerDeleteStatus',focus:'QA-only soft-delete state (not write-tested)'},
];
const sourceFile='legacy/sourceindia-express/controllers/buyerController.js';
const expressSource=existsSync(join(root,sourceFile))?read(sourceFile):null;
const writes=read('src/lib/localBulk169BuyersWrites.ts');
const reads=read('src/lib/localBulk168Buyers.ts');
const entries=six.map(x=>{
 const routeFile=existsSync(join(root,x.file))?read(x.file):'';
 const regex=new RegExp('export\\s+(?:async\\s+function|const)\\s+'+x.method+'\\b');
 const wrapper=regex.test(routeFile);
 const sourceMethod=expressSource===null?'SOURCE_UNAVAILABLE':expressSource.includes('exports.'+x.express+' =')?'PRESENT':'NOT_FOUND';
 const helper=x.method==='GET'?reads:writes;
 const helperMethod=helper.includes(x.native);
 return {...x,wrapper,sourceMethod,helperMethod,verification:'NOT_BEHAVIORALLY_VERIFIED'};
});
const warnings=[];
if(reads.includes('LIMIT 2000'))warnings.push('GET buyers list is bounded to 2000, unlike original Express unbounded findAll; not silently modified.');
if(writes.includes('Buyer image replacement is not supported safely.'))warnings.push('PUT buyers image replacement still returns 501.');
else if(writes.includes('bulk201ReplaceImages'))warnings.push('PUT image path implemented for QA only; authorized multipart QA behavior not exercised.');
warnings.push('Legacy plaintext fields deliberately redacted. No verification of live data response parity.');
warnings.push('DELETE remains fail-closed with related assets/company; protected data must not be hard-deleted without separate authorization.');
const prior='migration/reports/bulk200-remediation-worklist.json';
const priorFound=existsSync(join(root,prior));
const summary={routes:entries.length,wrappers_present:entries.filter(x=>x.wrapper).length,express_source_available:!!expressSource,possible_prior_report:priorFound,behavioral_parity_verified:0,blocking_missing_exports:entries.filter(x=>!x.wrapper||!x.helperMethod).length};
const report={batch:'BULK201',generated_at:new Date().toISOString(),summary,entries,warnings};
const dest='migration/reports/bulk201-buyers-review';
mkdirSync(dirname(join(root,dest)),{recursive:true});
writeFileSync(join(root,dest+'.json'),JSON.stringify(report,null,2)+'\n');
const lines=['# BULK201 Buyers: 6-route contract review','','Structural evidence only; no DB writes, mail, HTTP requests or Express behavioral-parity certification.','',`Routes ${summary.routes}; wrappers ${summary.wrappers_present}; Express controller ${expressSource?'available':'not found'}; verified parity 0/6.`, '', '| Method | Express path | Wrapper | Helper | Express source |','|---|---|---|---|---|',...entries.map(x=>`| ${x.method} | \`${x.route}\` | ${x.wrapper?'YES':'NO'} | ${x.helperMethod?'YES':'NO'} | ${x.sourceMethod} |`),'','## Outstanding review points',...warnings.map(x=>'- '+x),'','See `migration/reports/bulk200-remediation-worklist.md` for the other review groups.'];
writeFileSync(join(root,dest+'.md'),lines.join('\n')+'\n');
console.log(`BULK201 BUYERS REVIEW: ${summary.wrappers_present}/6 route methods present, ${summary.blocking_missing_exports} missing handler exports; 0/6 behavioral parity verified`);
console.log('Reports: '+dest+'.{json,md}');
if(summary.blocking_missing_exports||summary.wrappers_present!==6)process.exitCode=1;
