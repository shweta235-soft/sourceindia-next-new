import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync('src/lib/localBulk115Location.ts','utf8');
const start=source.indexOf('const filterKeys=');
const end=source.indexOf('export async function bulk115StatesForCountry');
assert.ok(start>=0&&end>start,'Native country state filter handler must be present');
const js=source.slice(start,end)
 .replace('export function parseLegacyStateFilters','function parseLegacyStateFilters')
 .replace(' as typeof filterKeys[number]','')
 .replace(' as const','')
 .replace('parseLegacyStateFilters(url:string)','parseLegacyStateFilters(url)')
 .replace('const o:Record<string,number[]>={};','const o={};');
const sandbox={URL, locationPathId:(value)=>/^[1-9][0-9]{0,8}$/.test(value)?Number(value):null};
const parse=runInNewContext(js+'\nparseLegacyStateFilters',sandbox,{timeout:1000});
const value=(query)=>parse('http://localhost:3000/v2/api/location/states/101'+query);

test('empty filters are optional',()=>{
 assert.equal(JSON.stringify(value('?category_ids=&subcategory_ids=&item_category_ids=&item_subcategory_ids=')),'{}');
 assert.equal(JSON.stringify(value('?category_ids=%20&subcategory_ids=')),'{}');
});
test('populated and empty filters coexist; duplicate CSV numbers are deduplicated',()=>{
 assert.equal(JSON.stringify(value('?category_ids=1,2,1&subcategory_ids=&item_category_ids=17&item_subcategory_ids=')),JSON.stringify({category_ids:[1,2],item_category_ids:[17]}));
});
test('malformed IDs, unexpected or repeated keys still reject',()=>{
 for(const query of ['?category_ids=1,,2','?category_ids=0','?category_ids=abc','?category_ids=&category_ids=','?untrusted=1','?item_subcategory_ids=-1'])assert.equal(value(query),null,query);
});