import test from 'node:test';
import assert from 'node:assert/strict';
import {matchRegistrationPostalCity} from '../src/lib/registrationPostalCity.ts';
const cities=[{id:11,name:'Khargone'},{id:22,name:'Sanawad'},{id:33,name:'Barwaha'}];
const pin451111=[
 {Name:'Ali Bujurg',BranchType:'Branch Post Office',District:'Khargone'},
 {Name:'Sanawad',BranchType:'Sub Post Office',District:'Khargone'},
 {Name:'Badud',BranchType:'Branch Post Office',District:'Khargone'}
];
test('451111 resolves Sanawad, not district Khargone',()=>assert.equal(matchRegistrationPostalCity(cities,pin451111)?.id,22));
test('optional SO abbreviation is normalized',()=>assert.equal(matchRegistrationPostalCity(cities,[{Name:'Sanawad S.O',BranchType:'Sub Post Office',District:'Khargone'}])?.id,22));
test('uses unique district only where no office city exists',()=>assert.equal(matchRegistrationPostalCity(cities,[{Name:'Unknown Village',District:'Khargone'}])?.id,11));
test('unknown postal city is NOT invented',()=>assert.equal(matchRegistrationPostalCity([{id:10,name:'Bhopal'}],pin451111),null));
test('ambiguous offices require manual city',()=>assert.equal(matchRegistrationPostalCity(cities,[{Name:'Sanawad',District:'Khargone'},{Name:'Barwaha',District:'Khargone'}]),null));
test('empty results stay unmatched',()=>assert.equal(matchRegistrationPostalCity(cities,[]),null));
test('non-object postal items do not crash',()=>assert.equal(matchRegistrationPostalCity(cities,[null,false,'x']),null));
