/** BULK149: regression guard for legacy seller mail grid DATETIME serialization. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync('src/lib/localBulk149SellerMailHistories.ts','utf8');

test('seller-mail grid formats stored DATETIME without applying a second local-to-UTC offset',()=>{
 const dateDeclaration=source.split('\n').find(line=>line.startsWith('const dateColumn='));
 assert.ok(dateDeclaration, 'dateColumn declaration missing');
 assert.ok(dateDeclaration.includes("DATE_FORMAT(${field},'%Y-%m-%dT%H:%i:%s.%f')"), 'must format the stored database value');
 assert.ok(dateDeclaration.includes('CONCAT(LEFT('), 'must preserve original ISO milliseconds shape');
 assert.ok(!dateDeclaration.includes('DATE_ADD('), 'must not add timezone offset');
 assert.ok(!dateDeclaration.includes('TIMESTAMPDIFF('), 'must not subtract local timezone offset');
 assert.ok(source.includes("dateColumn('mm.created_at')"));
 assert.ok(source.includes("dateColumn('mm.updated_at')"));
});
