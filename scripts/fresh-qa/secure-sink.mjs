import net from 'node:net';
import tls from 'node:tls';
import fs from 'node:fs';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';

// Ephemeral leaf certificate. Only the sandbox child trusts it. No system
// certificate store changes, no relay, no plaintext credentials.
export function loopbackCertificate(dir) {
  const ca=path.join(dir,'capture.pem');
  const key=execFileSync('pwsh',['-NoProfile','-NonInteractive','-Command',`
    $ErrorActionPreference='Stop'
    $rsa=[Security.Cryptography.RSA]::Create(2048)
    $req=[Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=localhost',$rsa,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
    $san=[Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
    $san.AddDnsName('localhost')
    $san.AddIpAddress([Net.IPAddress]::Loopback)
    $req.CertificateExtensions.Add($san.Build())
    $cert=$req.CreateSelfSigned([DateTimeOffset]::UtcNow.AddMinutes(-5),[DateTimeOffset]::UtcNow.AddHours(3))
    [IO.File]::WriteAllText($env:QA_CERT,$cert.ExportCertificatePem())
    $rsa.ExportPkcs8PrivateKeyPem()
  `],{env:{...process.env,QA_CERT:ca},windowsHide:true});
  return {ca,key,cert:fs.readFileSync(ca)};
}
export async function secureSink(dir){
  const {ca,key}=loopbackCertificate(dir);
  const secureContext=tls.createSecureContext({key,cert:fs.readFileSync(ca)});
  const password=randomBytes(24).toString('hex'), messages=[], sockets=new Set();
  const server=net.createServer(raw=>{
    sockets.add(raw);
    raw.on('close',()=>sockets.delete(raw));
    raw.on('error',()=>raw.destroy());
    raw.setTimeout(20000,()=>raw.destroy());
    raw.write('220 localhost capture\r\n');
    function listen(socket,encrypted){
      let buf='',authenticated=false,rcpt=[],lines=null;
      const reply=line=>socket.write(line+'\r\n');
      function read(chunk){
        buf+=chunk.toString();
        if(buf.length>65536)return socket.destroy();
        while(buf.includes('\n')){
          const i=buf.indexOf('\n'),line=buf.slice(0,i).trimEnd();
          buf=buf.slice(i+1);
          if(lines){
            if(line!=='.'){lines.push(line.replace(/^\.\./,'.'));continue;}
            messages.push({rcpt,raw:lines.join('\n')});lines=null;rcpt=[];reply('250 captured');
          }else if(/^EHLO /i.test(line))reply('250-localhost\r\n250 '+(encrypted?'AUTH PLAIN':'STARTTLS'));
          else if(!encrypted&&line==='STARTTLS'){
            socket.off('data',read);reply('220 Ready');
            const wrapped=new tls.TLSSocket(socket,{isServer:true,secureContext});
            wrapped.on('error',()=>raw.destroy());listen(wrapped,true);return;
          }else if(encrypted&&line.startsWith('AUTH PLAIN ')){
            authenticated=Buffer.from(line.slice(11),'base64').toString()==='\0qa\0'+password;
            reply(authenticated?'235 OK':'535 denied');
          }else if(line==='QUIT')return socket.end('221 bye\r\n');
          else if(!authenticated)reply('530 TLS and authentication required');
          else if(/^MAIL FROM:/i.test(line)){rcpt=[];reply('250 OK');}
          else if(/^RCPT TO:<[^<>\s]+@qa\.invalid>$/i.test(line)){rcpt.push(line);reply('250 OK');}
          else if(line==='DATA'&&rcpt.length){lines=[];reply('354 continue');}
          else reply('550 denied');
        }
      }
      socket.on('data',read);
    }
    listen(raw,false);
  });
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  return {ca,password,messages,port:server.address().port,async close(){
    for(const socket of sockets)socket.destroy();
    await new Promise(resolve=>server.close(resolve));
  }};
}
