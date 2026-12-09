import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {preloadOptions,preparePreload,verifyPreload,startupLogLines} from './startup-preload.mjs';

test('Windows paths preserve separators and spaces in NODE_OPTIONS',()=>{
 assert.equal(preloadOptions('E:\\nextjs\\source india\\network-guard.cjs','win32'),'--require "E:/nextjs/source india/network-guard.cjs"');
 assert.equal(preloadOptions('\\\\server\\share\\a b.cjs','win32'),'--require "//server/share/a b.cjs"');
});
test('reject relative paths and unsafe quoting',()=>{
 assert.throws(()=>preloadOptions('network-guard.cjs'),/absolute/);
 assert.throws(()=>preloadOptions('/tmp/a"b.cjs','linux'),/Invalid/);
});
test('actual Node preload and inherited worker succeed from a workspace containing spaces',()=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'fresh QA preload '));
 try{const opt=preparePreload(fileURLToPath(new URL('./network-guard.cjs',import.meta.url)),d);assert.doesNotThrow(()=>verifyPreload(d,{...process.env,NODE_OPTIONS:opt,FRESH_QA_ALLOWED_PORTS:'3306,2525,49152'}));}finally{fs.rmSync(d,{recursive:true,force:true});}
});
test('missing or nonfunctional guard blocks startup',()=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'fresh QA preload '));
 try{assert.throws(()=>verifyPreload(d,{...process.env,NODE_OPTIONS:preloadOptions(path.join(d,'missing.cjs'))}),/Cannot find module/);const p=path.join(d,'empty.cjs');fs.writeFileSync(p,'');assert.throws(()=>verifyPreload(d,{...process.env,NODE_OPTIONS:preloadOptions(p)}),/preflight failed/);}finally{fs.rmSync(d,{recursive:true,force:true});}
});
test('startup logs preserve the error head and redact secrets',()=>{
 const lines=startupLogLines('Error: Cannot find module \'network-guard.cjs\'\n'+'x'.repeat(550)+'secret-value\nMODULE_NOT_FOUND',['secret-value']);assert.match(lines[0],/Cannot find module/);assert.equal(lines.at(-1),'MODULE_NOT_FOUND');assert.ok(!lines.join('').includes('secret-value'));assert.ok(lines.every(x=>x.length<=300));
});
