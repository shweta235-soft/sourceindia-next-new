import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {randomBytes} from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const mysql=require('mysql2/promise');

// The configured server is used only for SHOW metadata. All DDL, grants,
// fixtures and teardown run in a fresh loopback instance with its own datadir.
export async function privateMaria(root,out,bin){
  const cfg=require('@next/env').loadEnvConfig(root,true,console,true).combinedEnv;
  if(!['localhost','127.0.0.1','::1'].includes(cfg.DB_HOST))throw Error('Local metadata source required');
  const source=await mysql.createConnection({host:cfg.DB_HOST,port:Number(cfg.DB_PORT||3306),user:cfg.DB_USER,password:cfg.DB_PASSWORD,database:cfg.DB_NAME});
  const definitions=[];
  try{
    const [tables]=await source.query('SHOW FULL TABLES');
    if(!tables.length||(await source.query('SHOW TRIGGERS'))[0].length)throw Error('Expected tables without triggers');
    for(const row of tables){
      const [name,type]=Object.values(row);
      if(type!=='BASE TABLE'||!/^\w+$/.test(name))throw Error('Unsupported schema object');
      const ddl=(await source.query('SHOW CREATE TABLE `'+name+'`'))[0][0]['Create Table'];
      if(!ddl.startsWith('CREATE TABLE `'+name+'`')||/REFERENCES\s+`[^`]+`\s*\.|DATA DIRECTORY|INDEX DIRECTORY|ENGINE\s*=\s*(?:FEDERATED|CONNECT|SPIDER)/i.test(ddl))throw Error('Unsafe table definition');
      definitions.push(ddl);
    }
  }finally{await source.end()}
  const probe=net.createServer();
  await new Promise((ok,fail)=>probe.once('error',fail).listen(0,'127.0.0.1',ok));
  const port=probe.address().port;
  await new Promise(ok=>probe.close(ok));
  const dir=fs.mkdtempSync(path.join(out,'private-maria-')),data=path.join(dir,'data');
  const password=randomBytes(32).toString('hex'),database='qa_metadata_'+randomBytes(6).toString('hex');
  let child,connection,closed=false;
  async function close(){
    if(closed)return;
    if(connection){await connection.query('SHUTDOWN').catch(()=>{});connection.destroy()}
    if(child?.pid&&child.exitCode===null&&child.signalCode===null){
      for(let i=0;i<80&&child.exitCode===null&&child.signalCode===null;i++)await wait(100);
      if(child.exitCode===null&&child.signalCode===null)child.kill();
    }
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:8,retryDelay:300});
    closed=true;
  }
  try{
    const opts={cwd:dir,windowsHide:true,stdio:'ignore',env:{...process.env,MYSQL_HOME:dir}};
    try{execFileSync(path.join(bin,'mysql_install_db.exe'),['--datadir='+data,'--port='+port,'--password='+password],opts)}
    catch{throw Error('Private MariaDB initialization failed')}
    child=spawn(path.join(bin,'mysqld.exe'),['--no-defaults','--basedir='+path.dirname(bin),'--datadir='+data,'--tmpdir='+dir,'--bind-address=127.0.0.1','--port='+port,'--skip-name-resolve','--local-infile=0','--secure-file-priv='+dir,'--log-error='+path.join(dir,'server.err')],opts);
    let launchError;child.on('error',e=>launchError=e);
    for(let i=0;i<100&&!connection;i++){
      if(launchError||child.exitCode!==null)throw Error('Private MariaDB stopped during startup');
      try{connection=await mysql.createConnection({host:'127.0.0.1',port,user:'root',password,connectTimeout:1000})}
      catch(e){if(e.code!=='ECONNREFUSED')throw e;await wait(200)}
    }
    if(!connection)throw Error('Private MariaDB did not start');
    const [[proof]]=await connection.query('SELECT @@datadir AS dir,@@port AS port');
    if(path.resolve(proof.dir).toLowerCase()!==path.resolve(data).toLowerCase()||Number(proof.port)!==port){
      connection.destroy();connection=null;throw Error('Private DB identity mismatch');
    }
    await connection.query('CREATE DATABASE `'+database+'` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    await connection.query('USE `'+database+'`');
    await connection.query('SET FOREIGN_KEY_CHECKS=0');
    for(const ddl of definitions)await connection.query(ddl);
    await connection.query('SET FOREIGN_KEY_CHECKS=1');
    const config={DB_HOST:'127.0.0.1',DB_PORT:String(port),DB_USER:'root',DB_PASSWORD:password,DB_NAME:database};
    return {close,tables:definitions.length,config};
  }catch(e){await close();throw e}
}
