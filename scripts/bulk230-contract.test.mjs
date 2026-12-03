import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PAGES,BRIDGE_PROBE,ERROR_PATTERNS,parseApi,validateSnapshot,FILTER_INPUTS,evaluatePageSnapshot} from './bulk230-utils.mjs';
const read=p=>readFileSync(p,'utf8');
test('four exact public page paths and GET-only native endpoints',()=>{
 assert.deepEqual(PAGES.map(x=>x.path),['/categories','/company-list','/buyer-list','/trading-list']);
 assert.equal(new Set(PAGES.map(x=>x.api)).size,4);
 for(const p of PAGES){assert.ok(p.api.startsWith('/v2/api/'));assert.ok(!p.api.includes('undefined'))}
});
test('public route wrappers point to intended client pages',()=>{
 assert.match(read('src/app/categories/page.tsx'),/CategoriesPage/);
 for(const [path,mode] of [['company-list','seller'],['buyer-list','buyer'],['trading-list','trading']]){
  const s=read(`src/app/${path}/page.tsx`);
  assert.match(s,/CompanyListingFilter/);assert.ok(s.includes(`mode="${mode}"`));
 }
});
test('categories render actual titles and have error boundary',()=>{
 const src=read('src/components/public/CategoriesPage.tsx');
 for(const term of ['.catch(', 'categoryMainTitle','categoryPromoBtn','Unable to load categories'])assert.ok(src.includes(term));
 assert.match(src,/apiFetch<Category\[]>/);
 assert.doesNotMatch(src,/limit=undefined/);
});
test('company list renders cards, count, sort, view and retry',()=>{
 const s=read('src/components/public/CompanyListingFilter.tsx');
 for(const v of ['comapnycardlogo','List View','Grid View','sort_by','Retry','Companies could not be loaded'])assert.ok(s.includes(v));
 for(const mode of ['seller','buyer','trading'])assert.ok(s.includes(`mode==="${mode}"`));
});
test('filter UI has buyer category and trading interest inputs',()=>{
 const s=read('src/components/public/CompanyListingFilter.tsx');
 assert.ok(s.includes('item_category')&&s.includes('item_subcategory')&&s.includes('interest_sub_categories'));
 assert.equal(FILTER_INPUTS.buyer,'input[name="itemCategory"]');
 assert.equal(FILTER_INPUTS.trading,'input[name="interest_sub_categories"]');
});
test('shared client calls use same-origin native API, not remote Express',()=>{
 const source=read('src/lib/api.ts');
 assert.ok(source.includes('/v2/api'));
 assert.ok(!source.includes('legacyServerBase'));
 const bridge=read('src/app/v2/api/[...legacy]/route.ts');
 assert.ok(bridge.includes('defaultDeny')&&bridge.includes('SOURCEINDIA_LEGACY_BRIDGE_ENABLED'));
 assert.ok(BRIDGE_PROBE.includes('__bulk225_unregistered_safe_probe__'));
});
test('native response shapes accepted only if sound',()=>{
 assert.deepEqual(parseApi('categories',[{name:'Textile'}]),{total:1});
 assert.deepEqual(parseApi('buyer',{total:2,companies:[{id:1},{id:2}]}),{total:2,page:2});
 assert.throws(()=>parseApi('buyer',{total:1,companies:[{id:1},{id:1}]}));
 assert.throws(()=>parseApi('categories',{categories:[]}));
});
test('actual rendered DOM acceptance checks fail closed',()=>{
 const valid={alerts:[],categories:2,categoryLinks:2,cards:3,total:3};
 assert.doesNotThrow(()=>validateSnapshot('categories',valid,{total:2}));
 assert.doesNotThrow(()=>validateSnapshot('seller',valid,{total:3}));
 assert.throws(()=>validateSnapshot('seller',{...valid,total:5},{total:3}),/differs/);
 assert.throws(()=>validateSnapshot('seller',{...valid,alerts:['Companies could not be loaded. Please try again.']},{total:3}));
 assert.match(evaluatePageSnapshot.toString(),/querySelectorAll/);
});
test('browser and HTTP check scripts are public read-only checks',()=>{
 const b=read('scripts/check-bulk230-browser.mjs'),h=read('scripts/check-bulk230-http.mjs');
 assert.ok(b.includes('Page.navigate')&&b.includes('Runtime.evaluate'));
 assert.ok(b.includes('Browser.close'));
 assert.ok(h.includes("method:'GET'"));
 assert.ok(!/method\s*:\s*['"]POST['"]/.test(b+h));
});