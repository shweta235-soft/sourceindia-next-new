import {insist} from './auth.mjs';
import {otpFrom} from './smtp.mjs';

export async function checkRegistration(s,prefix,role,check){
 const email='new-'+prefix.split('/').at(-1)+'-'+role+'@qa.invalid';
 const f=s.fixtures;
 const fields={fname:'QA',lname:role,email,mobile:'9000000005',category:role==='seller'?1:0,
  elcina_member:f.plan,cname:s.key+' '+email,country:String(f.country),state:String(f.state),
  city:String(f.city),address:'QA address',pinCode:'452001'};
 const post=(path,body,headers={})=>s.request('POST',prefix+'/'+path,body,headers);
 const sql=async(q,args)=>(await s.db.execute(q,args))[0];
 const start=s.smtp.messages.length;
 let verification,cookie,registeredUser;
 await check('POST '+prefix+'/send-otp',role+' receives a signup challenge',async()=>{
  const r=await post('send-otp',{email});
  verification=r.data?.user_id;
  insist(r.status===200&&Number(verification)>0,'Missing verification ID');
  insist((await sql('SELECT email_verify_id FROM email_verifies WHERE email=?',[email])).length===1,'Missing verification row');
  otpFrom(s.smtp.messages,email,start);
 });
 if(verification)await check('POST '+prefix+'/verify-otp',role+' verifies a captured code and receives a private cookie',async()=>{
  const otp=otpFrom(s.smtp.messages,email,start);
  const wrong=await post('verify-otp',{email,user_id:verification,otp:otp==='100000'?'100001':'100000'});
  insist(wrong.status===400&&!wrong.headers.get('set-cookie'),'Wrong code accepted');
  const r=await post('verify-otp',{email,user_id:verification,otp});
  const header=r.headers.get('set-cookie')||'';
  insist(r.status===200&&/HttpOnly/i.test(header)&&/SameSite=Strict/i.test(header)&&/Max-Age=1800/i.test(header),'Missing proof cookie attributes');
  const pair=header.split(';')[0];
  insist(/^si_registration_proof=[\w-]{43}$/.test(pair),'Missing registration proof');
  const [row]=await sql('SELECT is_verify,otp FROM email_verifies WHERE email=?',[email]);
  insist(Number(row.is_verify)===1&&/^[a-f0-9]{64}$/.test(row.otp),'Verification digest missing');
  cookie=pair;
 });
 await check('POST '+prefix+'/register',role+' signs up once, receives mail and accesses its own profile',async()=>{
  insist(cookie,'Verified browser prerequisite failed');
  const before=s.smtp.messages.length;
  const denied=await post('register',fields);
  insist(denied.status===400&&!denied.data?.token,'Proof required');
  // Age only this verified dummy row. Recovery uses a new email challenge.
  await s.db.execute('UPDATE email_verifies SET updated_at=NOW()-INTERVAL 31 MINUTE WHERE email=? AND is_verify=1',[email]);
  const expired=await post('register',fields,{cookie});
  insist(expired.status===400&&!expired.data?.token,'Expired proof accepted');
  insist(s.smtp.messages.length===before,'Mail sent before authorization');
  insist((await sql('SELECT user_id FROM users WHERE email=?',[email])).length===0,'Rejected proof created a user');
  const renewed=await post('send-otp',{email});
  insist(renewed.status===200,'Fresh email challenge unavailable');
  const code=otpFrom(s.smtp.messages,email,before);
  const verified=await post('verify-otp',{email,user_id:renewed.data.user_id,otp:code});
  const freshCookie=verified.headers.get('set-cookie')?.split(';')[0];
  insist(verified.status===200&&freshCookie&&freshCookie!==cookie,'Fresh verification cookie unavailable');
  const stale=await post('register',fields,{cookie});
  insist(stale.status===400,'Replaced proof accepted');
  cookie=freshCookie;
  const notificationStart=s.smtp.messages.length;
  const attempts=await Promise.all([post('register',fields,{cookie}),post('register',fields,{cookie})]);
  insist(attempts.filter(r=>r.status===200).length===1&&attempts.filter(r=>r.status===400).length===1,'Concurrent submits must yield one account');
  const duplicate=await post('register',fields,{cookie});
  insist(duplicate.status===400&&!duplicate.data?.token,'Consumed registration proof accepted');
  const r=attempts.find(r=>r.status===200),data=r.data;
  insist(data?.success&&data.notifications_delivered&&typeof data.token==='string'&&Number(data.user?.is_seller)===fields.category,'Missing role or session');
  insist(Number(data.user.id)===Number(data.user_id)&&Number(data.user_id)>0,'Incorrect session identity');
  insist(!/password|remember_token/i.test(JSON.stringify(Object.keys(data).concat(Object.keys(data.user)))),'Private field in response');
  insist(/Max-Age=0/i.test(r.headers.get('set-cookie')||''),'Registration proof cookie was not cleared');
  const users=await sql('SELECT user_id,company_id,is_seller,password,real_password FROM users WHERE email=?',[email]);
  const companies=await sql('SELECT company_id FROM company_info WHERE company_email=?',[email]);
  insist(users.length===1&&Number(users[0].user_id)===Number(data.user_id)&&Number(users[0].is_seller)===fields.category&&/^\$2[aby]\$/.test(users[0].password)&&users[0].real_password==='','Stored identity or credentials incorrect');
  insist(companies.length===1&&Number(companies[0].company_id)===Number(data.company_id)&&Number(users[0].company_id)===Number(data.company_id),'Saved company mismatch');
  const plans=await sql('SELECT plan_id FROM membership_details WHERE company_id=?',[data.company_id]);
  insist(role==='seller'?plans.length===1&&Number(plans[0].plan_id)===Number(f.plan):plans.length===0,'Membership details mismatch');
  const [used]=await sql('SELECT is_verify,otp FROM email_verifies WHERE email=?',[email]);
  insist(Number(used.is_verify)===2&&used.otp==='','Proof not consumed');
  const profile=await s.request('GET',prefix+'/profile',undefined,{authorization:'Bearer '+data.token});
  insist(profile.status===200&&profile.data?.user?.email===email&&Number(profile.data.user.id)===Number(data.user_id),'Auto-login profile mismatch');
  const messages=s.smtp.messages.slice(notificationStart);
  insist(messages.length===2,'Expected exactly two local messages');
  for(const recipient of [email,'admin@qa.invalid']){
   const msg=messages.find(m=>m.rcpt.some(line=>line.toLowerCase()==='rcpt to:<'+recipient+'>')||
    m.raw.replace(/\n[ \t]+/g,' ').toLowerCase().includes('x-sourceindia-qa-original-recipient: '+recipient));
   insist(msg,'Registration notification missing');
   const raw=msg.raw.replace(/\r\n/g,'\n'),breakAt=raw.indexOf('\n\n');
   const body=raw.slice(breakAt+2);
   const decoded=/Content-Transfer-Encoding:\s*base64/i.test(raw.slice(0,breakAt))?
    Buffer.from(body.replace(/\s/g,''),'base64').toString('utf8'):
    body.replace(/=\n/g,'').replace(/=([\da-f]{2})/gi,(_,hex)=>String.fromCharCode(parseInt(hex,16)));
   insist(![cookie.split('=')[1],code,data.token,users[0].password].some(v=>decoded.includes(v))&&!/\bSI\d{8}\b/.test(decoded),'Credential in registration mail');
   if(recipient===email)insist(decoded.includes('Use email OTP to sign in.'),'Welcome sign-in guidance missing');
  }
  registeredUser=data.user_id;
 });
 return {email,registeredUser};
}
