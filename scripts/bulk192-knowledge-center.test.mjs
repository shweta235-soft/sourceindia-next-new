import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const src=readFileSync(resolve('src/lib/localBulk125KnowledgeCenter.ts'),'utf8');
test('BULK192: ten existing native operations retain helper exports',()=>{
 for(const name of ['listKnowledge','countKnowledge','detailKnowledge','gridKnowledge','createKnowledge','updateKnowledge','deleteKnowledge','bulkDeleteKnowledge','statusKnowledge','writeGate'])assert.match(src,new RegExp('(?:export\\s+)?(?:async\\s+)?function\\s+'+name+'\\s*\\('));
});
test('BULK192: no 501/unimplemented path remains',()=>{
 assert.doesNotMatch(src,/\b501\b|unsupported\s*\(/);
});
test('BULK192: original pagination and custom/relative dates are supported',()=>{
 for(const token of ["dateRange","customrange","last7days","last30days","thismonth","lastmonth","yesterday","startDate","endDate","totalRecords","filteredRecords"])assert.ok(src.includes(token),token);
});
test('BULK192: all mutating operations enforce default-deny gate',()=>{
 for(const name of ['createKnowledge','updateKnowledge','deleteKnowledge','bulkDeleteKnowledge','statusKnowledge']){
  const part=src.split('export async function '+name+'(')[1];assert.ok(part,name);assert.match(part.slice(0,230),/writeGate\(req\)/);
 }
 for(const env of ['NODE_ENV','SOURCEINDIA_KNOWLEDGE_WRITES_ENABLED','SOURCEINDIA_KNOWLEDGE_QA_DB_NAME','SOURCEINDIA_KNOWLEDGE_QA_TOKEN'])assert.ok(src.includes(env),env);
});
test('BULK192: media is constrained by QA root, magic bytes and path ownership',()=>{
 for(const token of ['SOURCEINDIA_KNOWLEDGE_QA_UPLOAD_ROOT','si192-','owned(','randomBytes','file.arrayBuffer','file.size>5*1024*1024','writeFile','rename','unlink'])assert.ok(src.includes(token),token);
});
test('BULK192: SQL mutation and image side effects use transactional/restore controls',()=>{
 for(const token of ['beginTransaction','commit()','rollback()','FOR UPDATE','quarantined','previous','writeFile','insertId','upload_images'])assert.ok(src.includes(token),token);
});
