import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const src=readFileSync('src/app/admin/circular-data/route.ts','utf8');
const helper=readFileSync('src/lib/localBulk146NewsletterHistories.ts','utf8');

test('BULK194 admin circular route validates session before action dispatch',()=>{
 assert.match(src,/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)\?\.value\)/);
 assert.match(src,/return json\(\{ message: "Please sign in again to view email circulars\." \}, 401\)/);
 assert.ok(src.indexOf('readAdminSession(')<src.indexOf('const action = params.get("action")'));
});
test('BULK194 history reads local native helper without unauthenticated proxy fetch',()=>{
 assert.match(src,/import \{ newsletterHistoriesServerSide \} from "@\/lib\/localBulk146NewsletterHistories"/);
 assert.match(src,/newsletterHistoriesServerSide\(new NextRequest\(localUrl\)\)/);
 assert.match(src,/localUrl\.search = query\.toString\(\)/);
 assert.match(src,/if \(history\) query\.set\("newsLatter_id", id\)/);
 assert.doesNotMatch(src,/read\(`\$\{history \? "newsletter_histories" : "newsletters"\}\/server-side\?\$\{query\}`\)/);
 assert.match(helper,/export async function newsletterHistoriesServerSide\(/);
});
test('BULK194 keeps list detail counts and UI response contract',()=>{
 for (const value of ['action === "detail"','action === "counts"','action === "user-types"','action !== "list" && action !== "history"','historyFields','filteredRecords','totalRecords']) assert.ok(src.includes(value),value);
 assert.match(src,/await read\(`newsletters\/server-side\?\$\{query\}`\)/);
});
