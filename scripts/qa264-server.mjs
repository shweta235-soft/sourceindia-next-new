import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {discover} from './qa264-engine.mjs';
import {run268} from './qa268-run.mjs';
const token=randomBytes(24).toString('hex');let active=false;
const ui=fs.readFileSync(new URL('./qa264-dashboard.html',import.meta.url),'utf8');
const server=http.createServer(async(req,res)=>{const send=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj));};
 if(req.headers.host!=='127.0.0.1:3040')return send(403,{error:'Local host required'});
 if(req.method==='GET'&&req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'"});return res.end(ui.replace('__QA_TOKEN__',token));}
 if(req.headers['x-qa-token']!==token)return send(403,{error:'Invalid dashboard token'});
 if(req.method==='GET'&&req.url==='/inventory'){try{return send(200,discover());}catch(e){return send(500,{error:String(e)});}}
 if(req.method!=='POST'||!['/apis','/routes','/writes'].includes(req.url))return send(404,{error:'Not found'});
 if(active)return send(409,{error:'Test already running'});active=true;try{const result=await run268(req.url.slice(1),process.cwd());const dir=path.join(process.cwd(),'qa-reports');fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,`qa268-${result.mode}-${Date.now()}.json`),JSON.stringify(result,null,2));send(200,result);}catch(e){send(500,{error:String(e)});}finally{active=false;}
});server.requestTimeout=0;server.listen(3040,'127.0.0.1',()=>console.log('QA Dashboard: http://127.0.0.1:3040 (QA sandbox must run on port 3001)'));