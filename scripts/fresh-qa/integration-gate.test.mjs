import test from 'node:test';
import assert from 'node:assert/strict';
import {integrationEnabled} from '../../src/lib/isolatedIntegrationGate.ts';

test('integration profile fails closed outside the exact disposable identity',()=>{
  const suffix='012345abcdef',db='sourceindia_qa_'+suffix;
  const env={NODE_ENV:'development',DB_HOST:'127.0.0.1',DB_NAME:db,DB_USER:'siqa_'+suffix,
    SOURCEINDIA_INTEGRATION_DB:db,SOURCEINDIA_ISOLATED_INTEGRATIONS:'1',SOURCEINDIA_ENABLE_PRODUCTION_WRITES:'false'};
  assert.equal(integrationEnabled(env),true);
  for(const key of Object.keys(env))assert.equal(integrationEnabled({...env,[key]:undefined}),false,key);
  for(const patch of [{NODE_ENV:'production'},{DB_HOST:'localhost'},{DB_USER:'root'},
    {DB_NAME:'sourceindia_next',SOURCEINDIA_INTEGRATION_DB:'sourceindia_next'},
    {SOURCEINDIA_ENABLE_PRODUCTION_WRITES:'true'},{SOURCEINDIA_INTEGRATION_DB:db+'1'}]){
    assert.equal(integrationEnabled({...env,...patch}),false);
  }
});
