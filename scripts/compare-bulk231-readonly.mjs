/** BULK231 read-only static summary from local classifier output. */
import {existsSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const report='migration/reports/bulk231-closeout-classification.json';
const result=spawnSync(process.execPath,['scripts/bulk231-classify.mjs'],{stdio:'inherit'});
if(result.status!==0)process.exit(result.status??1);
if(!existsSync(report))throw Error('BULK231 classifier report missing');
const value=JSON.parse(readFileSync(report,'utf8'));
const c=value.summary.categories;
const recognized=Object.values(c).reduce((a,b)=>a+b,0);
if(recognized!==value.summary.archivedCandidateCount)throw Error('BULK231 did not classify all archived candidates');
console.log(`BULK231 RECONCILIATION: ARCHIVED=${recognized} RECLASSIFIED=${recognized} NEW_SOURCE_REFERENCES=${value.summary.newPotentialDependencies} STATIC_BLOCKERS=${value.summary.staticBlockers}`);
console.log('BULK231 FULL_NATIVE_CERTIFIED=NO; signed Admin, buyer/seller, writes and browser checks pending');
