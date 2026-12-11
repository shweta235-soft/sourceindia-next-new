import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import ts from 'typescript';

// Exercise filesystem compensation independently of the HTTP integration run.
// The root is a temporary directory, and no application or database is started.
const require=createRequire(import.meta.url);
const source=await fs.readFile(new URL('../../src/lib/isolatedUploadTransaction.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}});
async function fixture(t){
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'qa-media-compensation-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const exports={};
  vm.runInNewContext(outputText,{exports,process:{cwd:()=>root},require:id=>id.startsWith('node:')?require(id):{}});
  return {root,changes:new exports.MediaChanges()};
}
test('rolled back category deletion restores the original file and empties staging',async t=>{
  const {root,changes}=await fixture(t);
  const file=path.join(root,'owned.png');
  await fs.writeFile(file,'original bytes');
  await changes.stage(file);
  await assert.rejects(fs.stat(file),{code:'ENOENT'});
  await changes.finish(false);
  assert.equal(await fs.readFile(file,'utf8'),'original bytes');
  assert.deepEqual(await fs.readdir(path.join(root,'qa','pending')),[]);
});
test('metadata failure after writing an image removes only the newly created file',async t=>{
  const {root,changes}=await fixture(t);
  const dir=path.join(root,'public','upload','items');
  await fs.mkdir(dir,{recursive:true});
  await fs.writeFile(path.join(dir,'other.png'),'preserve');
  const connection={execute:async()=>{throw Error('simulated metadata failure')}};
  await assert.rejects(changes.save(connection,'items',{ext:'png',bytes:Buffer.from('new')}),/metadata failure/);
  assert.equal((await fs.readdir(dir)).length,2);
  await changes.finish(false);
  assert.deepEqual(await fs.readdir(dir),['other.png']);
  assert.equal(await fs.readFile(path.join(dir,'other.png'),'utf8'),'preserve');
});
