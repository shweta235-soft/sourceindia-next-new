import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

// NODE_OPTIONS parses backslashes inside quoted strings as escapes. Node accepts
// forward-slash absolute drive/UNC paths on Windows, including paths with spaces.
export function preloadOptions(absolutePath, platform = process.platform) {
  const win = platform === 'win32';
  if (!(win ? path.win32 : path.posix).isAbsolute(absolutePath)) throw Error('QA preload path must be absolute');
  const normalized = win ? absolutePath.replaceAll('\\', '/') : absolutePath;
  if (/["\r\n\0]/.test(normalized)) throw Error('Invalid QA preload path');
  return '--require "' + normalized.replaceAll('\\','\\\\') + '"';
}

export function preparePreload(source, workspace) {
  if (!fs.statSync(source).isFile()) throw Error('QA network guard is missing');
  const target = path.join(workspace, 'fresh-qa-network-guard.cjs');
  fs.copyFileSync(source, target, fs.constants.COPYFILE_EXCL);
  return preloadOptions(target);
}

// Verify both the top-level process and a subprocess inheriting NODE_OPTIONS.
// The guard must reject an IPC target synchronously, before any connection occurs.
export function verifyPreload(cwd, env) {
  const probe = `const assert=require('node:assert/strict'); const net=require('node:net'); assert.throws(()=>new net.Socket().connect({path:'fresh-qa-preflight-no-connection'}),/QA network:/);`;
  const code = `${probe} const result=require('node:child_process').spawnSync(process.execPath,['-e',${JSON.stringify(probe)}],{env:process.env,encoding:'utf8',timeout:5000,windowsHide:true}); if(result.status!==0){process.stderr.write(result.stderr||String(result.error||'Inherited preload failed'));process.exit(1);} console.log('QA_PRELOAD_OK');`;
  const result = spawnSync(process.execPath, ['-e', code], {cwd,env,encoding:'utf8',timeout:15000,windowsHide:true,maxBuffer:128*1024});
  if(result.error || result.status!==0 || !result.stdout?.includes('QA_PRELOAD_OK')) throw Error('QA network preload preflight failed: '+(result.error?.message || result.stderr || 'exit '+result.status));
}

export function startupLogLines(chunk, secrets = []) {
  let value=String(chunk);
  for(const secret of secrets) if(secret) value=value.replaceAll(secret,'[REDACTED]');
  // Preserve the start of the stack, especially "Cannot find module".
  return value.split(/\r?\n/).filter(x=>x.trim()).flatMap(x=>x.match(/.{1,300}/g)||[]);
}
