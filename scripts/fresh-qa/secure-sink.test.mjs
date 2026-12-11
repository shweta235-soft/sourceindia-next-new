import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import nodemailer from 'nodemailer';
import {secureSink} from './secure-sink.mjs';

test('local mail capture requires trusted STARTTLS, valid login and a reserved recipient',{skip:process.platform!=='win32'},async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'qa-smtp-'));
  let sink;
  try{
    sink=await secureSink(dir);
    const send=async(password,to,trust=true)=>{
      const t=nodemailer.createTransport({host:'127.0.0.1',port:sink.port,secure:false,requireTLS:true,
        auth:{user:'qa',pass:password},tls:{rejectUnauthorized:true,...(trust?{ca:fs.readFileSync(sink.ca)}:{})},
        connectionTimeout:3000,greetingTimeout:3000,socketTimeout:4000});
      try{return await t.sendMail({from:'qa@qa.invalid',to,subject:'Local test',html:'QA only'})}
      finally{t.close()}
    };
    await assert.rejects(send(sink.password,'seller@qa.invalid',false));
    await assert.rejects(send('wrong','seller@qa.invalid'),/535/);
    await assert.rejects(send(sink.password,'other@example.invalid'),/550/);
    assert.equal(sink.messages.length,0);
    await send(sink.password,'seller@qa.invalid');
    assert.equal(sink.messages.length,1);
    assert.match(sink.messages[0].raw,/QA only/);
  }finally{await sink?.close();fs.rmSync(dir,{recursive:true,force:true})}
});
