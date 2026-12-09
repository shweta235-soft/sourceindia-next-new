import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {randomBytes,randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createConnection} from 'mysql2/promise';
import bcrypt from 'bcryptjs';
export const ORIGIN='http://127.0.0.1:3001';
const root=process.cwd();
const key=Buffer.from(root.toLowerCase()).toString('base64url');
const dir=path.join(os.homedir(),'.sourceindia-qa268',key);
const configPath=path.join(dir,'sandbox.json');
const hex=n=>randomBytes(n).toString('hex');
export function readConfig(){const c=JSON.parse(fs.readFileSync(configPath,'utf8'));if(!/^sourceindia_qa_[a-f0-9]{12}$/.test(c.database)||!/^siqa_[a-f0-9]{12}$/.test(c.user)||!['127.0.0.1','localhost','::1'].includes(c.host)||!c.marker||!c.accounts)throw Error('Invalid sandbox configuration');return c;}
export function dbOptions(c){return {host:c.host,port:c.port,user:c.user,password:c.password,database:c.database,connectTimeout:5000,multipleStatements:false};}
export function sandboxEnv(c){const e={...process.env,DB_HOST:c.host,DB_PORT:String(c.port),DB_USER:c.user,DB_PASSWORD:c.password,DB_NAME:c.database,SOURCEINDIA_NEXT_ORIGIN:ORIGIN,LOCAL_AUTH_JWT_SECRET:c.jwt,JWT_SECRET:c.adminJwt,ADMIN_SESSION_SECRET:c.adminSecret,QA268_MARKER:c.marker,SOURCEINDIA_ENABLE_PRODUCTION_WRITES:'true',SOURCEINDIA_UPLOAD_ROOT:path.join(dir,'uploads')};for(const k of ['SOURCEINDIA_SMTP_HOST','SOURCEINDIA_SMTP_PORT','SOURCEINDIA_SMTP_FROM','SOURCEINDIA_SMTP_USER','SOURCEINDIA_SMTP_PASSWORD','BULK181_QA_SMTP_HOST','BULK181_QA_SMTP_PORT','BULK181_QA_MAIL_SINK','BULK200_SMTP_QA_PORT','BULK200_SMTP_QA_SINK','SOURCEINDIA_CONTACT_QA_SMTP_PORT','SOURCEINDIA_TICKET_QA_SMTP_PORT','SOURCEINDIA_TICKET_QA_NOTIFICATIONS_ENABLED','NEXT_PUBLIC_ASSET_BASE_URL','NEXT_PUBLIC_API_BASE_URL'])e[k]='';return e;}
async function init(){if(fs.existsSync(configPath)){console.log('Sandbox already provisioned. Reuse with start.');return;}
 const {loadEnvConfig}=await import('@next/env').then(m=>m.default||m);loadEnvConfig(root,true);
 const host=process.env.DB_HOST,port=Number(process.env.DB_PORT||3306);if(!['127.0.0.1','localhost','::1'].includes(host)||!process.env.DB_USER||!process.env.DB_NAME)throw Error('Local DB administrator settings required in project .env.local');
 const suffix=hex(6),database='sourceindia_qa_'+suffix,user='siqa_'+suffix,password=hex(24),marker=hex(32),c={host,port,database,user,password,marker,jwt:hex(32),adminJwt:hex(32),adminSecret:hex(32),accounts:{}};
 const admin=await createConnection({host,port,user:process.env.DB_USER,password:process.env.DB_PASSWORD||'',connectTimeout:5000,multipleStatements:false});let createdDb=false;const createdUsers=[];let db;let stage='CREATE DATABASE';
 try{console.log('[QA268] '+stage);await admin.query('CREATE DATABASE `'+database+'` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');createdDb=true;stage='Select QA database';await admin.query('USE `'+database+'`');const schema=fs.readFileSync(new URL('./qa268-schema.sql',import.meta.url),'utf8');for(const s of schema.split(/;\s*(?:\r?\n|$)/).map(x=>x.trim()).filter(Boolean)){if(!/^(CREATE TABLE|ALTER TABLE)\s+`[a-zA-Z0-9_]+`/i.test(s))throw Error('Unsupported schema statement');stage='Schema: '+s.match(/^(?:CREATE TABLE|ALTER TABLE)\s+`([a-zA-Z0-9_]+)`/i)[1]+' ('+s.split(/\s+/).slice(0,2).join(' ')+')';await admin.query(s);}
 console.log('[QA268] Schema creation complete');
 for(const h of ['localhost','127.0.0.1','::1']){stage='CREATE USER @ '+h;console.log('[QA268] '+stage);await admin.query("CREATE USER '"+user+"'@'"+h+"' IDENTIFIED BY '"+password+"'");createdUsers.push(h);stage='GRANT @ '+h;console.log('[QA268] '+stage);await admin.query("GRANT SELECT, INSERT, UPDATE, DELETE ON `"+database+"`.* TO '"+user+"'@'"+h+"'");}
 stage='Restricted QA connection';db=await createConnection(dbOptions(c));stage='Begin seed transaction';await db.beginTransaction();const insert=async(table,values)=>{stage='Seed table: '+table;console.log('[QA268] '+stage);const cols=Object.keys(values);const [r]=await db.execute('INSERT INTO `'+table+'` ('+cols.map(k=>'`'+k+'`').join(',')+') VALUES ('+cols.map(()=>'?').join(',')+')',Object.values(values));return Number(r.insertId);};
 const roleId=await insert('roles',{uuid:randomUUID(),name:'QA Admin',status:1});
 for(const role of ['admin','seller','buyer']){const email='qa-'+role+'-'+suffix+'@example.invalid',pass='QA!'+hex(18),hash=await bcrypt.hash(pass,10);let id,companyId;
 if(role==='admin')id=await insert('admins',{uuid:randomUUID(),name:'QA Admin',email,password:hash,postcode:0,role:roleId,mobile:'0000000000',address:'QA only',state:0,country:'0',is_seller:0,about:'QA only',status:1});
 else {const is_seller=role==='seller'?1:0;companyId=await insert('company_info',{uuid:randomUUID(),organization_name:'QA '+role,organization_slug:'qa-'+role+'-'+suffix,company_email:email,user_type:is_seller,is_verified:1,is_delete:0});id=await insert('users',{uuid:randomUUID(),company_id:companyId,fname:'QA',lname:role,email,mobile:'0000000000',mode:0,password:hash,real_password:'',city:'QA',address:'QA only',remember_token:'',is_seller,status:1,payment_status:0,is_approve:1,is_email_verify:1,is_complete:1,featured_company:0,is_intrest:0,website:'',products:'',request_admin:0,is_delete:0,member_role:1,is_profile:1,is_company:1,is_product:1,user_company:'QA '+role});}
 c.accounts[role]={email,password:pass,id,companyId};}
 const cat=await insert('categories',{uuid:randomUUID(),slug:'qa-category-'+suffix,name:'QA Category',status:1});
 const seller=c.accounts.seller;const productId=await insert('products',{uuid:randomUUID(),user_id:seller.id,company_id:seller.companyId,slug:'qa-product-'+suffix,title:'QA Product',category:cat,short_description:'QA only',file_id:0,file_ids:'',status:1,is_approve:1,is_delete:0});
 c.fixtures={productId,productSlug:'qa-product-'+suffix,categorySlug:'qa-category-'+suffix,sellerSlug:'qa-seller-'+suffix};await insert('ticket_categories',{uuid:randomUUID(),name:'QA Seed Category',email:'qa-ticket@example.invalid',status:1});stage='Commit dummy data';await db.commit();stage='Save private QA configuration';fs.mkdirSync(dir,{recursive:true,mode:0o700});fs.mkdirSync(path.join(dir,'uploads'),{recursive:true});fs.writeFileSync(configPath,JSON.stringify(c,null,2),{mode:0o600,flag:'wx'});console.log('Dummy sandbox created: '+database+'; 3 accounts, category, product, ticket category. No source data copied.');
 }catch(e){
 const cleanup=[];
 // Never print SQL, credential values, or row contents.
 const raw=String(e.sqlMessage||e.message||'No server message');
 const redact=[password,process.env.DB_PASSWORD,c.jwt,c.adminJwt,c.adminSecret,c.marker,...Object.values(c.accounts).map(x=>x.password)].filter(Boolean);
 let message=raw;for(const secret of redact)message=message.split(secret).join('[REDACTED]');
 // Seed errors may contain data values; report only code for those errors.
 if(stage.startsWith('Seed table:') && e.code!=='ER_NOT_KEYFILE')message='Seed statement failed; raw row values omitted';
 console.error('[QA268] Failed stage: '+stage);console.error('[QA268] Error: '+(e.code||e.name)+' / '+(e.errno??'n/a')+' / '+(e.sqlState??'n/a'));console.error('[QA268] Server message: '+message);
 if(db){try{await db.rollback();}catch{cleanup.push('rollback failed');}try{await db.end();}catch{cleanup.push('connection close failed');}db=undefined;}
 for(const h of createdUsers){try{await admin.query("DROP USER '"+user+"'@'"+h+"'");}catch(err){cleanup.push('DROP QA user @ '+h+': '+(err.code||err.name));}}
 if(createdDb){try{await admin.query('DROP DATABASE `'+database+'`');}catch(err){cleanup.push('DROP QA database: '+(err.code||err.name));}}
 console.error('[QA268] Cleanup: '+(cleanup.length?cleanup.join('; '):'completed for tracked QA objects'));
 if(cleanup.length)console.error('[QA268] Check possible leftover QA objects: '+database+' / '+user);
 throw Error('QA provisioning failed. See stage and server message above; do not start QA server until provisioning succeeds.');
 }finally{await db?.end().catch(()=>{});await admin.end();}}
async function start(){const c=readConfig();const db=await createConnection(dbOptions(c));try{const [r]=await db.query('SELECT DATABASE() AS db');if(r[0].db!==c.database)throw Error('Sandbox database mismatch');}finally{await db.end();}const child=spawn(process.execPath,[path.join(root,'node_modules','next','dist','bin','next'),'dev','--hostname','127.0.0.1','--port','3001'],{cwd:root,env:sandboxEnv(c),stdio:'inherit'});child.on('exit',code=>{process.exitCode=code??1;});child.on('error',()=>{process.exitCode=1;});}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{if(process.argv[2]==='init')await init();else if(process.argv[2]==='start')await start();else throw Error('Use init or start');}catch(e){console.error(e.message);process.exitCode=1;}}