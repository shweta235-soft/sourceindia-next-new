import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {signIn} from './auth.mjs';

export async function check(s,record){
  const {marker,token,secureMail}=s.restricted,f=s.fixtures;
  const sql=async(q,args=[])=>(await s.db.execute(q,args))[0];
  const admin=await signIn(s,'admin'),buyer=await signIn(s,'buyer');
  async function run(method,url,test){
    const row={key:method+' '+url,status:'FAIL',requests:[]};
    const call=async(expected,auth={},body,endpoint=url,verb=method)=>{
      const r=await s.request(verb,endpoint,body,auth);
      row.requests.push({method:verb,url:endpoint,status:r.status});
      assert.equal(r.status,expected,'Expected '+expected+', got '+r.status+' '+String(r.data?.message??r.data?.error??'').slice(0,100));
      return r.data;
    };
    try{Object.assign(row,await test(call),{completed:true})}
    catch(e){row.detail=(e.message||e.code).slice(0,350);row.line=e.stack?.split('\n').find(x=>x.includes('restricted-workflows.mjs'))}
    record(row);
  }
  const pass=detail=>({status:'PASS',detail});
  await run('GET','/api/qa-test-center/attest',async call=>{
    await call(404);await call(404,{'x-qa268-marker':'wrong'});
    const d=await call(200,{'x-qa268-marker':marker});
    assert.equal(d.isolated,true);assert.equal(d.database,(await sql('SELECT DATABASE() db'))[0].db);
    assert.match(d.database,/^sourceindia_qa_[a-f0-9]{12}$/);
    return {...pass('Missing and wrong markers denied. Correct marker returned the actual disposable database on port 3001.'),evidence:{port:3001,isolated:d.isolated,databaseMatches:true}};
  });
  const messages='/api/local/enquiries/buyer-messages/';
  for(const group of ['users','signup']){
    await run('POST','/v2/api/'+group+'/impersonate-login',async call=>{
      const body={userId:f.buyer};
      await call(401,{},body);await call(401,buyer,body);
      await call(403,{...admin,origin:'https://other.invalid'},body);
      await call(404,admin,{userId:99999999});
      await sql('UPDATE users SET status=0 WHERE user_id=?',[f.buyer]);
      try{await call(403,admin,body)}finally{await sql('UPDATE users SET status=1 WHERE user_id=?',[f.buyer])}
      const {token:t}=await call(200,admin,body);
      const payload=JSON.parse(Buffer.from(t.split('.')[1],'base64url'));
      assert.equal(payload.impersonated,true);assert.equal(payload.id,f.buyer);
      assert.equal(payload.exp-payload.iat,3600);
      await call(200,{authorization:'Bearer '+t},undefined,messages+'delivery-readiness','GET');
      await call(401,{authorization:'Bearer '+t.slice(0,t.lastIndexOf('.')+1)+'invalid'},undefined,messages+'delivery-readiness','GET');
      return {...pass('Authenticated dummy admin only. Inactive and missing targets denied. One-hour buyer token accepted by protected API, invalid signature rejected.'),evidence:{impersonated:payload.impersonated,lifetimeSeconds:payload.exp-payload.iat,targetMatched:true}};
    });
    await run('GET','/v2/api/'+group+'/insert-from-company',async call=>{
      await call(401);
      const cols=await sql("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='company_info' AND COLUMN_NAME IN ('category_sell','sub_category')");
      assert.equal(cols.length,0);
      if(!(await sql('SELECT 1 FROM seller_categories LIMIT 1')).length)await s.seedFixture('seller_categories',{user_id:f.seller,category_id:f.category,subcategory_id:f.subcategory});
      const snapshot=()=>sql('SELECT * FROM seller_categories ORDER BY seller_category_id');
      const before=await snapshot();assert.ok(before.length);
      assert.equal((await call(409,admin)).code,'LEGACY_COMPANY_CATEGORY_COLUMNS_ABSENT');
      assert.deepEqual(await snapshot(),before);
      return {status:'BLOCKED',detail:'Confirmed missing company_info.category_sell and company_info.sub_category. Explicit QA sync returned 409 and preserved populated seller_categories.',evidence:{legacyColumnsFound:cols.length,mappingsCompared:before.length,unchanged:true}};
    });
  }
  await run('GET','/v2/api/open_enquiries/openenquiry-entry',async call=>{
    const id=await s.seedFixture('open_enquriys',{name:'QA test',email:'backfill@qa.invalid',company:'QA Backfill',user_id:null,title:'Test',description:'Test'});
    await call(401);await call(403,{...admin,origin:'https://other.invalid'});
    assert.equal((await call(200,admin)).processed,1);
    const rows=await sql('SELECT u.email,c.organization_name FROM open_enquriys e JOIN users u ON u.user_id=e.user_id JOIN company_info c ON c.company_id=u.company_id WHERE e.open_enquriy_id=?',[id]);
    assert.equal(rows.length,1);assert.equal(rows[0].email,'backfill@qa.invalid');assert.equal(rows[0].organization_name,'QA Backfill');
    assert.equal((await call(200,admin)).processed,0);
    assert.equal((await sql("SELECT COUNT(*) n FROM users WHERE email='backfill@qa.invalid'"))[0].n,1);
    return {...pass('Admin and origin checks, new user and company linkage, repeat processed zero.'),evidence:{linkedRows:rows.length,repeatProcessed:0}};
  });
  await run('GET','/v2/api/sellers/sendmail-cron',async call=>{
    const url='/v2/api/sellers/sendmail-cron?bulk200_send=1',headers={...admin,'x-sourceindia-qa-token':token};
    // The shared history fixture has no direct-mail template. Exercise that
    // failure separately so the successful batch has an unambiguous count.
    const start=s.smtp.messages.length;
    const bad=await call(200,headers,undefined,url);
    assert.deepEqual(bad.summary,{total:1,sent:0,failed:1});
    const [invalid]=await sql('SELECT is_sent,is_failed,reason FROM seller_mail_histories WHERE seller_mail_history_id=?',[f.mailHistory]);
    assert.equal(invalid.is_sent,0);assert.equal(invalid.is_failed,1);assert.match(invalid.reason,/template not found/);
    assert.equal(s.smtp.messages.length,start);
    const template=await s.seedFixture('emails',{subject:'QA queue',message:'Captured {{USER_PASSWORD}}',is_seller_direct:1});
    const id=await s.seedFixture('seller_mail_histories',{user_id:f.seller,email_id:template,is_sent:0,is_failed:0});
    const n=s.smtp.messages.length;
    await call(403,headers);await call(403,admin,undefined,url);await call(401,{'x-sourceindia-qa-token':token},undefined,url);
    assert.equal(s.smtp.messages.length,n);
    const d=await call(200,headers,undefined,url);assert.equal(d.qa_sink_only,true);assert.deepEqual(d.summary,{total:1,sent:1,failed:0});
    const [job]=await sql('SELECT is_sent,is_failed,open_token FROM seller_mail_histories WHERE seller_mail_history_id=?',[id]);
    assert.equal(job.is_sent,1);assert.equal(job.is_failed,0);assert.ok(job.open_token);
    const mail=s.smtp.messages[n];assert.equal(mail.rcpt.length,1);assert.match(mail.rcpt[0],/<sink@qa\.invalid>/);
    assert.ok(mail.raw.toLowerCase().includes('x-sourceindia-queue-id: '+id+'\n'));assert.match(mail.raw,/QA REDACTED/);
    await call(200,headers,undefined,url);assert.equal(s.smtp.messages.length,n+1);
    return {...pass('Explicit query, QA secret and admin session required. One sink envelope, matching queue ID, redaction, sent flag, tracking token and no duplicate.'),evidence:{invalidBatch:bad.summary,validBatch:d.summary,captured:s.smtp.messages.length-n,queueIdMatched:true,trackingTokenPresent:true}};
  });
  await run('POST',messages+'send',async call=>{
    const body={company_id:f.sellerCompany,title:'QA subject',message:'Captured body',request_id:randomUUID()};
    await call(401,{},body);
    for(const [meta_key,meta_value] of Object.entries({smtp_server_address:'127.0.0.1',smtp_port:String(secureMail.port),smtp_username:'qa',smtp_password:secureMail.password,smtp_from_address:'qa@qa.invalid'})){
      await sql('DELETE FROM site_settings WHERE meta_key=?',[meta_key]);
      await s.seedFixture('site_settings',{meta_key,meta_value});
    }
    assert.equal((await sql('SELECT COUNT(*) n FROM emails WHERE email_id=67 AND status=1'))[0].n,1);
    const d=await call(201,buyer,body);assert.equal(d.delivery_status,'sent');assert.equal(d.saved,true);
    assert.equal((await call(200,buyer,body)).already_exists,true);
    await call(409,buyer,{...body,title:'Another'});
    const rows=await sql('SELECT * FROM buyerenquiry WHERE user_id=? AND title=?',[f.buyer,body.title]);
    assert.equal(rows.length,1);assert.equal(rows[0].reciever_id,f.seller);assert.equal(rows[0].message,body.message);assert.equal(rows[0].buyerenquiry_id,d.id);
    assert.equal(secureMail.messages.length,1);
    const mail=secureMail.messages[0];assert.equal(mail.rcpt.length,1);assert.match(mail.rcpt[0],/<seller@qa\.invalid>/);assert.match(mail.raw,/QA subject Captured body/);
    const unique=await sql("SELECT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='buyerenquiry' AND NON_UNIQUE=0 GROUP BY INDEX_NAME HAVING COUNT(*)=1 AND MAX(COLUMN_NAME)='uuid'");
    const retry={...body,title:'Concurrent QA submission',request_id:randomUUID()};
    const concurrent=await Promise.all([1,2].map(()=>s.request('POST',messages+'send',retry,buyer)));
    const statuses=concurrent.map(r=>r.status).sort();
    const copies=await sql('SELECT uuid FROM buyerenquiry WHERE user_id=? AND title=?',[f.buyer,retry.title]);
    const evidence={sequentialCaptured:1,sequentialPersisted:rows.length,uniqueUuidIndex:unique.length>0,
      concurrent:{statuses,persisted:copies.length,distinctUuids:new Set(copies.map(x=>x.uuid)).size,captured:secureMail.messages.length-1}};
    const detail='Authenticated STARTTLS loopback capture, correct recipient and rendered body, one persisted message, sequential duplicate suppressed and conflicting replay rejected.';
    if(statuses.join(',')!=='200,201'||copies.length!==1||secureMail.messages.length!==2||
       !concurrent.some(r=>r.data?.already_exists===true)||!concurrent.some(r=>r.data?.delivery_status==='sent'))
      return {status:'FAIL',detail:detail+' Concurrent replay violated the single-save or single-send contract. See concurrent evidence.',evidence};
    assert.equal(concurrent[0].data.id,concurrent[1].data.id);
    const send=b=>s.request('POST',messages+'send',b,buyer);
    const saved=async title=>sql('SELECT buyerenquiry_id AS id,message,uuid FROM buyerenquiry WHERE user_id=? AND title=? ORDER BY buyerenquiry_id',[f.buyer,title]);
    const payload=title=>({...body,title,request_id:randomUUID()});
    const captureCount=()=>secureMail.messages.length;

    const burst=payload('QA parallel retries');
    let before=captureCount();
    const replies=await Promise.all(Array.from({length:8},()=>send(burst)));
    const burstRows=await saved(burst.title);
    assert.deepEqual(replies.map(r=>r.status).sort(),[200,200,200,200,200,200,200,201]);
    assert.equal(burstRows.length,1);
    assert.ok(replies.every(r=>r.data.id===burstRows[0].id&&r.data.saved===true&&
      (r.status===201?r.data.delivery_status==='sent':r.data.already_exists===true&&r.data.delivery_status==='not_retried')));
    assert.equal(captureCount()-before,1);
    evidence.burst={statuses:replies.map(r=>r.status),sameReceipt:true,persisted:burstRows.length,captured:captureCount()-before};

    const conflict=payload('QA competing bodies');
    const contenders=[{...conflict,message:'First variant'},{...conflict,message:'Second variant'}];
    before=captureCount();
    const competing=await Promise.all(contenders.map(send));
    assert.deepEqual(competing.map(r=>r.status).sort(),[201,409]);
    const winner=competing.findIndex(r=>r.status===201);
    const winningRows=await saved(conflict.title);
    assert.equal(winningRows.length,1);
    assert.equal(winningRows[0].message,contenders[winner].message);
    assert.equal(winningRows[0].id,competing[winner].data.id);
    assert.equal(captureCount()-before,1);
    assert.ok(secureMail.messages[before].raw.includes(contenders[winner].message));
    assert.ok(!secureMail.messages[before].raw.includes(contenders[1-winner].message));
    evidence.conflict={statuses:competing.map(r=>r.status),winnerMatched:true,persisted:1,captured:1};

    const independent=payload('QA independent requests');
    before=captureCount();
    const distinct=await Promise.all([send(independent),send({...independent,request_id:randomUUID()})]);
    assert.deepEqual(distinct.map(r=>r.status),[201,201]);
    const distinctRows=await saved(independent.title);
    assert.equal(distinctRows.length,2);
    assert.equal(new Set(distinctRows.map(r=>r.uuid)).size,2);
    assert.equal(captureCount()-before,2);
    evidence.differentRequestIds={statuses:[201,201],persisted:2,captured:2};

    const retryable=payload('QA prerequisite recovery');
    before=captureCount();
    await sql('UPDATE emails SET status=0 WHERE email_id=67');
    try{
      await call(503,buyer,retryable);
      assert.equal((await saved(retryable.title)).length,0);
      assert.equal(captureCount(),before);
    }finally{await sql('UPDATE emails SET status=1 WHERE email_id=67')}
    await call(201,buyer,retryable);
    assert.equal((await saved(retryable.title)).length,1);
    assert.equal(captureCount()-before,1);
    evidence.prerequisiteRecovery={statuses:[503,201],savedBeforeRetry:0,persisted:1,captured:1};

    const failedMail=payload('QA rejected SMTP login');
    before=captureCount();
    await sql("UPDATE site_settings SET meta_value='wrong-qa-password' WHERE meta_key='smtp_password'");
    let failed;
    try{
      failed=await call(202,buyer,failedMail);
      assert.equal(failed.saved,true);assert.equal(failed.delivery_status,'failed');
    }finally{await sql("UPDATE site_settings SET meta_value=? WHERE meta_key='smtp_password'",[secureMail.password])}
    const replay=await call(200,buyer,failedMail);
    assert.equal(replay.id,failed.id);assert.equal(replay.delivery_status,'not_retried');
    assert.equal((await saved(failedMail.title)).length,1);
    assert.equal(captureCount(),before);
    evidence.smtpFailure={statuses:[202,200],persisted:1,captured:0,replay:'not_retried'};
    // Recreate the old two-row state only in the disposable schema. The API
    // must return the original receipt without deleting history or resending.
    if(!unique.length){
      const historical=payload('QA historical duplicate');
      const original=await call(201,buyer,historical);
      before=captureCount();
      await sql(`INSERT INTO buyerenquiry (uuid,user_id,reciever_id,title,message,created_at,updated_at)
        SELECT uuid,user_id,reciever_id,title,message,created_at,updated_at
        FROM buyerenquiry WHERE buyerenquiry_id=?`,[original.id]);
      const snapshot=await saved(historical.title);
      assert.equal(snapshot.length,2);
      const prior=await call(200,buyer,historical);
      assert.equal(prior.id,original.id);assert.equal(prior.already_exists,true);
      assert.deepEqual(await saved(historical.title),snapshot);
      assert.equal(captureCount(),before);
      evidence.historicalDuplicate={fixtureRows:2,originalReceiptReturned:true,rowsPreserved:true,additionalCaptures:0};
    }
    return {...pass(detail+' Parallel retries shared one receipt. Conflicts, independent requests, prerequisite recovery and SMTP failure verified.'),evidence};
  });
}
