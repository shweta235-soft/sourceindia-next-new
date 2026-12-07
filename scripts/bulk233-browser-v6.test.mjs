import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {adminBrowserRoutePath} from './bulk233-admin-v6-paths.mjs';
const root=resolve('src/app/admin');
const s=readFileSync('scripts/check-bulk233-admin-browser.mjs','utf8');
test('route groups do not become navigable browser URL segments',()=>{
 assert.equal(adminBrowserRoutePath(resolve(root,'(protected)/sellers/page.tsx'),root),'/admin/sellers');
 assert.equal(adminBrowserRoutePath(resolve(root,'(protected)/inactive_sellers/page.tsx'),root),'/admin/inactive_sellers');
 assert.equal(adminBrowserRoutePath(resolve(root,'(protected)/dashboard/page.tsx'),root),'/admin/dashboard');
 assert.equal(adminBrowserRoutePath(resolve(root,'(protected)/settings/(tabs)/page.tsx'),root),'/admin/settings');
 assert.equal(adminBrowserRoutePath(resolve(root,'page.tsx'),root),'/admin');
});
test('dynamic, parallel and interception routes not guessed',()=>{
 assert.equal(adminBrowserRoutePath(resolve(root,'(protected)/sellers/[id]/page.tsx'),root),null);
 assert.equal(adminBrowserRoutePath(resolve(root,'@modal/login/page.tsx'),root),null);
 assert.equal(adminBrowserRoutePath(resolve(root,'(..)profile/page.tsx'),root),null);
});
test('browser uses normalized route group paths for navigation',()=>{
 assert.match(s,/BULK233_V6_NEXT_ROUTE_GROUPS/);
 assert.match(s,/page\\.\(tsx\|ts\|jsx\|js\)/);
 assert.match(s,/path:adminBrowserRoutePath\(file,appDir\)/);
 assert.doesNotMatch(s,/path:'\/admin\/'\+relative\(appDir/);
 assert.match(s,/Page\.navigate'[^\n]*base\.origin\+p\.path/);
});
test('document and routing errors are not silently accepted',()=>{
 assert.match(s,/documentResponses/);
 assert.match(s,/p\.type==='Document'/);
 assert.match(s,/Browser route mismatch/);
 assert.match(s,/p\.path==='\/admin'/);
 assert.match(s,/404 not-found page rendered/);
 assert.match(s,/Document HTTP/);
 assert.match(s,/Redirected to login/);
 assert.match(s,/p.path!=='\/admin\/login'/);
});
test('no writes or outbound requests are performed',()=>{
 assert.match(s,/Fetch\.failRequest/);
 assert.match(s,/BlockedByClient/);
 assert.match(s,/\['GET','HEAD','OPTIONS'\]/);
 assert.match(s,/url\.startsWith\(base\.origin\+'\/'\)/);
 assert.doesNotMatch(s,/--no-sandbox/);
});
test('signed session remains local, no cookie or row logging',()=>{
 assert.match(s,/Network\.setCookie/);
 assert.match(s,/si_admin_session/);
 assert.match(s,/localhost/);
 assert.doesNotMatch(s,/console\.log\(\s*(?:cookie|responseBody|rows)\s*\)/i);
});
test('reports retain explicit REVIEW and fail-closed acceptance',()=>{
 assert.match(s,/status='REVIEW'/);
 assert.match(s,/bulk233-admin-browser-live\.md/);
 assert.match(s,/if\(browserState!=='STARTED'\|\|fail\|\|review\|\|all\.length!==uniq\.length\)/);
});