import {readFileSync} from 'node:fs';
const h=readFileSync('src/lib/localBulk182Users.ts','utf8');
const r=readFileSync('src/app/admin/user-history-data/route.ts','utf8');
const f=readFileSync('src/lib/localBulk221HistoryFilter.ts','utf8');
const checks=[
['Signed Admin guard before history GET',r.includes('readAdminSession(')],
['Nine allowlisted filter buckets', (f.match(/"(?:active|inactive|not_completed|not_approve|delete)_(?:seller|buyer)"\s*:/g)||[]).length===9],
['Bound SQL conditions',f.includes('u.${column}=?')&&f.includes('params:group.map')],
['Status & delete flags',f.includes('"is_delete"')&&f.includes('"is_approve"')&&f.includes('"is_complete"')],
['Native filter applied to count and page',h.includes('where.push(bucket.sql);params.push(...bucket.params)')],
['Step order static column',h.includes("steps:'u.step'")],
['UI list fields preserved',r.includes('"steps"')&&r.includes('"is_approve"')&&r.includes('"role"')],
['Old remote history guarded fallback retained',r.includes('SOURCEINDIA_BULK220_LEGACY_READS')&&r.includes('fetch(`${base}/${path}`')],
['History default, bucket and steps use native server-side',r.includes('BULK221 native all User History filters')],
];let matches=0;for(const [label,ok] of checks){console.log(`${ok?'MATCH':'DIFF'} ${label}`);if(ok)matches++;}
for(const label of ['Authenticated bucket data/total parity','Express history parity (legacy ignores mail_type)','Actual Admin page rendering','Production database integration'])console.log('SKIP '+label);
console.log(`BULK221 STATIC WIRING: MATCH=${matches} DIFF=${checks.length-matches} SKIP=4; no live authenticated parity.`);process.exitCode=matches===checks.length?0:1;
