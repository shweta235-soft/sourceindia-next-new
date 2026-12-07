/** QA-only SMTP delivery. A loopback-only mail sink receives notifications; no real customer email. */
import 'server-only';
import {productionWritesEnabled, productionSmtpConfig} from '@/lib/sourceindiaProductionWrites';
import type {PoolConnection,RowDataPacket} from 'mysql2/promise';

type Message={to:string,subject:string,html:string};
export function qaSmtpReady():boolean{
 if(productionWritesEnabled())return productionSmtpConfig()!==null;
 const host=(process.env.BULK181_QA_SMTP_HOST??'').trim().toLowerCase();
 const port=Number(process.env.BULK181_QA_SMTP_PORT??'0');
 return ['localhost','127.0.0.1','::1'].includes(host)&&Number.isInteger(port)&&port>=1&&port<=65535&&
   /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.BULK181_QA_MAIL_SINK??'');
}
export async function deliverQaMail(message:Message):Promise<void>{
 if(!qaSmtpReady())throw new Error('SMTP_NOT_CONFIGURED');
 const nodemailer: {createTransport:(settings:unknown)=>{sendMail:(mail:unknown)=>Promise<unknown>,close:()=>void}} =require('nodemailer');
 const production=productionSmtpConfig();
 const transport=production?
   nodemailer.createTransport({host:production.host,port:production.port,secure:production.secure,requireTLS:production.requireTLS,auth:production.user?{user:production.user,pass:production.password}:undefined,connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000}):
   nodemailer.createTransport({host:process.env.BULK181_QA_SMTP_HOST,port:Number(process.env.BULK181_QA_SMTP_PORT),secure:false,ignoreTLS:true,auth:undefined,connectionTimeout:5000,greetingTimeout:5000,socketTimeout:8000});
 const recipient=message.to.trim();
 if(!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(recipient))throw new Error('INVALID_NOTIFICATION_RECIPIENT');
 try{await transport.sendMail(production?{from:production.from,to:recipient,subject:message.subject,html:message.html}:{from:'SourceIndia QA <no-reply@localhost.test>',to:process.env.BULK181_QA_MAIL_SINK,subject:message.subject,html:message.html,headers:{'X-SourceIndia-QA-Original-Recipient':recipient}});}finally{transport.close();}
}
export async function emailTemplate(c:PoolConnection,templateId:number,variables:Record<string,string>,fallback='Notification'):Promise<{subject:string;html:string}>{
 const [rows]=await c.execute<RowDataPacket[]>('SELECT subject,message FROM emails WHERE email_id=? LIMIT 1',[templateId]);
 const found=rows[0];if(!found)throw new Error('MISSING_EMAIL_TEMPLATE_'+templateId);
 const raw=found.message;
 let html=Buffer.isBuffer(raw)?raw.toString('utf8'):String(raw??'');
 if(!html.trim())throw new Error('EMPTY_EMAIL_TEMPLATE_'+templateId);
 for(const [name,value] of Object.entries(variables))html=html.replace(new RegExp('\\{\\{\\s*'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s*\\}\\}','g'),()=>value);
 return {subject:String(found.subject||fallback),html};
}
export async function adminEmail(c:PoolConnection):Promise<string>{
 const [rows]=await c.execute<RowDataPacket[]>("SELECT meta_value FROM site_settings WHERE meta_key='site_email' LIMIT 1");
 const value=rows[0]?.meta_value;const email=Buffer.isBuffer(value)?value.toString('utf8'):String(value??'').trim();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('MISSING_ADMIN_EMAIL');return email;
}
