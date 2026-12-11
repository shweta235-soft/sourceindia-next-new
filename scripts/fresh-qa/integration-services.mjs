import fs from 'node:fs/promises';
import path from 'node:path';
import net from 'node:net';
import https from 'node:https';
import {loopbackCertificate} from './secure-sink.mjs';

const listen=server=>new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',()=>ok(server.address().port)));
export async function startIntegrations({root,dir,name,simple,env,secret}){
  const archive='legacy/sourceindia-express',dest=path.join(dir,archive);
  await fs.mkdir(dest,{recursive:true});
  for(const part of ['config','controllers','email_templates','helpers','middleware','models','node_modules','routes','utils','compat-app.cjs','package.json']){
    await fs.cp(path.join(root,archive,part),path.join(dest,part),{recursive:true,filter:async file=>{
      if(path.basename(file).startsWith('.env'))return false;
      if((await fs.lstat(file)).isSymbolicLink())throw Error('Unexpected legacy symlink');
      return true;
    }});
  }
  // Only the disposable copy needs a port override. The archive assumes 3306.
  const config=path.join(dest,'config/database.js'),src=await fs.readFile(config,'utf8');
  if(!src.includes("dialect: 'mysql',")||!Number(env.DB_PORT)||Number(env.DB_PORT)===3306)throw Error('Private legacy port required');
  await fs.writeFile(config,src.replace("dialect: 'mysql',","port: Number(process.env.DB_PORT), dialect: 'mysql',"));
  const id=await simple('ticket_categories',{name:'QA bridge',email:'bridge@qa.invalid'});
  if(!(id>1))throw Error('Expected disposable category');
  const token=secret(),paths=[],{ca,key,cert}=loopbackCertificate(dir);
  const server=https.createServer({key,cert},(req,res)=>{
    paths.push(req.url);
    res.setHeader('Content-Type','application/json');
    if(req.url==='/pincode/452002'){res.statusCode=503;return res.end('{}')}
    if(req.url==='/pincode/452003')return res.end('bad json');
    if(req.url==='/pincode/452004'){res.writeHead(302,{location:'/unexpected'});return res.end()}
    if(req.url==='/pincode/452005')return res.end('{}');
    res.end(JSON.stringify([{Status:'Success',Message:'QA fixture',PostOffice:[{Name:'QA Office',District:'Indore',State:'Madhya Pradesh',Pincode:'452001'}]}]));
  });
  const close=()=>new Promise((ok,fail)=>{server.close(e=>e?fail(e):ok());server.closeAllConnections()});
  const postal=await listen(server);
  try{
    const probe=net.createServer(),port=await listen(probe);
    await new Promise(ok=>probe.close(ok));
    Object.assign(env,{SOURCEINDIA_ENABLE_PRODUCTION_WRITES:'false',SOURCEINDIA_ISOLATED_INTEGRATIONS:'1',
      SOURCEINDIA_INTEGRATION_DB:name,SOURCEINDIA_INTEGRATION_TOKEN:token,SOURCEINDIA_LEGACY_BRIDGE_ENABLED:'1',
      SOURCEINDIA_LEGACY_COMPAT_WRITES:'1',SOURCEINDIA_QA_TICKET_ID:String(id),SOURCEINDIA_INNER_BRIDGE_SECRET:secret(),
      SOURCEINDIA_QA_BRIDGE_PORT:String(port),SOURCEINDIA_QA_POSTAL_PORT:String(postal),NODE_EXTRA_CA_CERTS:ca,
      BULK184_WRITES_ENABLED:'1',BULK184_QA_DB_ACK:name,BULK184_MASS_SYNC_ACK:'I_UNDERSTAND_QA_BULK_REPLACEMENT',
      FRESH_QA_ALLOWED_PORTS:env.FRESH_QA_ALLOWED_PORTS+','+port+','+postal});
    return {id,token,port,paths,name,close};
  }catch(e){await close();throw e}
}
