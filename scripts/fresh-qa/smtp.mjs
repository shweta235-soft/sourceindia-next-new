import net from 'node:net';
export async function mailSink(){const messages=[];const sockets=new Set();const server=net.createServer(s=>{sockets.add(s);s.on('close',()=>sockets.delete(s));s.on('error',()=>{});let buf='',data=false,lines=[],rcpt=[];s.write('220 QA local sink\r\n');s.on('data',b=>{buf+=b.toString('utf8');if(buf.length>2_000_000){s.destroy();return;}let i;while((i=buf.indexOf('\n'))>=0){const line=buf.slice(0,i).replace(/\r$/,'');buf=buf.slice(i+1);if(data){if(line==='.') {messages.push({rcpt:[...rcpt],raw:lines.join('\n')});lines=[];data=false;s.write('250 queued locally\r\n');}else lines.push(line.replace(/^\.\./,'.'));continue;}if(/^EHLO|^HELO/i.test(line))s.write('250 QA-local\r\n');else if(/^MAIL FROM:/i.test(line)){rcpt=[];s.write('250 OK\r\n');}else if(/^RCPT TO:/i.test(line)){rcpt.push(line);s.write('250 OK\r\n');}else if(/^DATA$/i.test(line)){data=true;lines=[];s.write('354 End with dot\r\n');}else if(/^QUIT/i.test(line)){s.end('221 bye\r\n');}else s.write('250 OK\r\n');}});});await new Promise((res,rej)=>{server.once('error',rej);server.listen(0,'127.0.0.1',res);});return{port:server.address().port,messages,close:async()=>{for(const s of sockets)s.destroy();await new Promise(r=>server.close(r));}};}
export function otpFrom(messages, email, from = 0, digits = 6) {
  if (![4, 6].includes(digits)) throw Error('Unsupported OTP length');
  const recipient = email.trim().toLowerCase();
  for (const m of messages.slice(from).reverse()) {
    const raw = m.raw.replace(/\r\n/g, '\n');
    const sep = raw.indexOf('\n\n');
    if (sep < 0) continue;
    const headers = raw.slice(0, sep).replace(/\n[ \t]+/g, ' ');
    const original = headers.match(/^X-SourceIndia-QA-Original-Recipient:[ \t]*([^\n]+)$/im)?.[1];
    const matches = original
      ? original.trim().toLowerCase() === recipient
      : m.rcpt.some(line => /^RCPT TO:\s*<?([^>\s]+)>?/i.exec(line)?.[1].toLowerCase() === recipient);
    if (!matches) continue;
    const body = raw.slice(sep + 2);
    const text = /Content-Transfer-Encoding:\s*base64/i.test(headers)
      ? Buffer.from(body.replace(/\s/g, ''), 'base64').toString('utf8')
      : body.replace(/=\n/g, '').replace(/=([A-F0-9]{2})/gi, (_, x) => String.fromCharCode(parseInt(x, 16)));
    const pattern = digits === 4 ? /\b[1-9]\d{3}\b/g : /\b[1-9]\d{5}\b/g;
    const codes = new Set(text.match(pattern) ?? []);
    if (codes.size === 1) return [...codes][0];
    throw Error('Expected one distinct OTP in the latest matching local email');
  }
  throw Error('OTP not found in local SMTP capture');
}
