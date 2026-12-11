import test from 'node:test';
import assert from 'node:assert/strict';
import {isolatedUploadsEnabled,isolatedDeletesEnabled} from '../../src/lib/isolatedUploadGate.ts';

const valid={NODE_ENV:'development',SOURCEINDIA_ENABLE_PRODUCTION_WRITES:'false',
  SOURCEINDIA_ISOLATED_UPLOADS:'1',DB_HOST:'127.0.0.1',DB_USER:'siqa_012345abcdef',
  DB_NAME:'sourceindia_qa_012345abcdef',SOURCEINDIA_ISOLATED_UPLOAD_DB:'sourceindia_qa_012345abcdef'};
test('catalogue and newsletter opt-in requires all disposable profile settings',()=>{
  assert.equal(isolatedUploadsEnabled(valid),true);
  for(const key of Object.keys(valid))assert.equal(isolatedUploadsEnabled({...valid,[key]:undefined}),false,key);
});
test('permanent deletion needs independent opt-in and matching disposable database acknowledgement',()=>{
  assert.equal(isolatedDeletesEnabled(valid),false);
  const enabled={...valid,SOURCEINDIA_QA_PERMANENT_DELETE:'1',SOURCEINDIA_QA_DELETE_DB:valid.DB_NAME};
  assert.equal(isolatedDeletesEnabled(enabled),true);
  for(const key of Object.keys(enabled))assert.equal(isolatedDeletesEnabled({...enabled,[key]:undefined}),false,key);
  for(const change of [{NODE_ENV:'production'},{SOURCEINDIA_ENABLE_PRODUCTION_WRITES:'true'},
    {SOURCEINDIA_QA_DELETE_DB:'sourceindia_next'},{SOURCEINDIA_QA_PERMANENT_DELETE:'0'},{DB_USER:'root'},
    {DB_HOST:'example.invalid'},{DB_NAME:'sourceindia_next',SOURCEINDIA_ISOLATED_UPLOAD_DB:'sourceindia_next',SOURCEINDIA_QA_DELETE_DB:'sourceindia_next'}])
    assert.equal(isolatedDeletesEnabled({...enabled,...change}),false);
});
test('production, ordinary databases, different accounts and remote hosts stay denied',()=>{
  for(const change of [{NODE_ENV:'production'},{SOURCEINDIA_ENABLE_PRODUCTION_WRITES:'true'},
    {DB_NAME:'sourceindia_next',SOURCEINDIA_ISOLATED_UPLOAD_DB:'sourceindia_next'},
    {DB_USER:'root'},{DB_USER:'siqa_abcdef012345'},{DB_HOST:'example.invalid'},
    {SOURCEINDIA_ISOLATED_UPLOAD_DB:'sourceindia_qa_abcdef012345'}]){
    assert.equal(isolatedUploadsEnabled({...valid,...change}),false,JSON.stringify(change));
  }
});
