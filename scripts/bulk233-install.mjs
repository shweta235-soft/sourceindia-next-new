/** BULK233: narrow preflight-guarded repair. No DB mutations, no Express bridge. */
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import ts from 'typescript';
const utf8='utf8';
const changes=new Map();
const pending=new Map();
function read(p){assert.ok(existsSync(p),'BULK233 missing source '+p);return readFileSync(p,utf8)}
function once(text,oldValue,newValue,label){
  const n=text.split(oldValue).length-1;
  if(n!==1)throw new Error('BULK233 SAFE STOP: '+label+' anchor count '+n+' after CRLF normalization; source differs from installer expectation. No files committed.');
  return text.replace(oldValue,newValue);
}
function edit(p,apply,marker){
  const original=read(p);
  if(original.includes(marker))return;
  // Windows Git worktrees commonly have CRLF. Match all anchors against LF-normalized
  // text, but restore the file's original newline convention before writing.
  const crlf=original.includes('\r\n');
  const normalized=original.replace(/\r\n/g,'\n');
  const updated=apply(normalized);
  if(updated===normalized||!updated.includes(marker))throw new Error('BULK233 SAFE STOP: missing '+p+' repair marker');
  const next=crlf?updated.replace(/\n/g,'\r\n'):updated;
  pending.set(p,next);changes.set(p,original);
  console.log('BULK233 PREFLIGHT OK: '+p+' ('+(crlf?'CRLF':'LF')+')');
}
const sellerMarker='// BULK233_AUTO_CHART_RANGE_GUARD';
const buyerMarker='// BULK233_AUTO_BUYER_CHART_COMPAT';
const memberMarker='// BULK233_NATIVE_SELLER_BASELINE_RECOVERY';
try{
 edit('src/lib/localBulk171Sellers.ts',s=>{
   const anchor="const delta=(new Date(end+'T00:00:00Z').getTime()-new Date(start+'T00:00:00Z').getTime())/86400000;";
   return once(s,anchor,
     "// BULK233_AUTO_CHART_RANGE_GUARD: auto-selected history may exceed 10 years; keep explicit date-range errors.\n    if(!q.has('startDate')){const recent=plusDays(end,-365);if(start<recent)start=recent;}\n    "+anchor,'Seller chart range');
 },sellerMarker);
 edit('src/lib/localBulk168Buyers.ts',s=>{
   s=once(s,"if(!paramPlan(req,['startDate','endDate']))return error(400,'Invalid query.');",
     "// BULK233_AUTO_BUYER_CHART_COMPAT: align the chart query contract with Seller ALLACTIVE.\n    if(!paramPlan(req,['startDate','endDate','type']))return error(400,'Invalid query.');\n    const chartType=q.get('type');if(chartType!==null&&chartType!=='ALLACTIVE')return error(400,'Invalid chart type.');",'Buyer chart allowlist');
   // Find the actual chart block via the TypeScript syntax tree rather than its whitespace.
   // The local checkout may declare `today,start` together, or `start` separately.
   const sf=ts.createSourceFile('buyer.ts',s,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
   const branches=[];
   const walk=node=>{if(ts.isIfStatement(node)&&/\bwhich\s*===?\s*['"]chart['"]/.test(node.expression.getText(sf)))branches.push(node);ts.forEachChild(node,walk);};
   walk(sf);
   if(branches.length!==1||!ts.isBlock(branches[0].thenStatement))throw Error('BULK233 SAFE STOP: expected one Buyer chart block, got '+branches.length);
   const chart=branches[0].thenStatement;
   const vars=[];
   for(const statement of chart.statements)if(ts.isVariableStatement(statement)){
      for(const declaration of statement.declarationList.declarations){if(ts.isIdentifier(declaration.name))vars.push({name:declaration.name.text,statement});}
   }
   const starts=vars.filter(v=>v.name==='start'),ends=vars.filter(v=>v.name==='end');
   if(starts.length!==1||ends.length!==1)throw Error('BULK233 SAFE STOP: chart start/end declaration not unique (start='+starts.length+', end='+ends.length+')');
   const validation=chart.statements.filter(node=>ts.isIfStatement(node)&&/\bstart\s*>\s*end\b/.test(node.expression.getText(sf))&&/3660/.test(node.getText(sf)));
   if(validation.length!==1)throw Error('BULK233 SAFE STOP: chart max-ten-year validation not unique (found '+validation.length+')');
   const resultReturns=chart.statements.filter(node=>ts.isReturnStatement(node)&&node.expression&&/^json\(result\)$/.test(node.expression.getText(sf)));
   if(resultReturns.length!==1)throw Error('BULK233 SAFE STOP: chart result return not unique (found '+resultReturns.length+')');
   const validationAt=validation[0].getStart(sf),returnAt=resultReturns[0].getStart(sf),returnEnd=resultReturns[0].getEnd();
   const startStmt=starts[0].statement;
   const startDeclAt=startStmt.getStart(sf);
   const declarationText=startStmt.getText(sf);
   // `const today=...,start=...` must become `let` so only default start can be clamped.
   if(!/^(const|let)\b/.test(declarationText))throw Error('BULK233 SAFE STOP: unsupported Buyer chart start declaration');
   if(startDeclAt>=validationAt||ends[0].statement.getStart(sf)>=validationAt||validationAt>=returnAt)throw Error('BULK233 SAFE STOP: Buyer chart declaration/validation order changed');
   const replacements=[];
   if(declarationText.startsWith('const'))replacements.push({from:startDeclAt,to:startDeclAt+5,value:'let'});
   replacements.push({from:validationAt,to:validationAt,value:
     "// BULK233_BUYER_DEFAULT_DATE_AST: bound only implicit history; preserve explicit dates.\n    if(!q.has('startDate') && start && end){const minStart=addDays(end,-365);if(start<minStart)start=minStart;}\n    "});
   replacements.push({from:returnAt,to:returnEnd,value:"return json(chartType==='ALLACTIVE'?result.map(x=>({date:x.date,value:x.Total,volume:x.Total})):result);"});
   for(const r of replacements.sort((a,b)=>b.from-a.from))s=s.slice(0,r.from)+r.value+s.slice(r.to);
   return s;
 },buyerMarker);
 edit('src/app/admin/member-data/route.ts',s=>{
   const first='import {nativeAdminGet} from \'@/lib/localBulk224NativeAdminGet\';';
   s=once(s,first,first+"\nimport {bulk233SellerBaseline} from '@/lib/localBulk233SellerBaseline';",'member data import');
   const anchor='  } catch (error) {\n    if (error instanceof UpstreamError && error.status === 404 && action === "detail")';
   return once(s,anchor,`  } catch (error) {\n    // BULK233_NATIVE_SELLER_BASELINE_RECOVERY: only when rich native seller GET fails on server error.\n    // Preserve signed Admin guard, scoped filters, and real SQL counts; never forge rows/counts.\n    if(kind === 'sellers' && action === 'list' && error instanceof UpstreamError && error.status === 503){\n      try { const baseline=await bulk233SellerBaseline(input);if(baseline)return json(baseline); }catch{ /* original 502 remains when baseline also unavailable */ }\n    }\n    if (error instanceof UpstreamError && error.status === 404 && action === "detail")`,'member data catch');
 },memberMarker);
 const helper='src/lib/localBulk233SellerBaseline.ts';
 if(!existsSync(helper))throw new Error('BULK233 SAFE STOP: seller baseline helper not staged');
 const helperContent=read(helper);
 for(const value of ['localAccountDatabase','u.is_seller=1','u.is_delete=0','u.member_role=1','u.is_complete=1','u.is_approve=1','COUNT(*)','LIMIT ? OFFSET ?'])assert.ok(helperContent.includes(value),'Missing safe seller baseline '+value);
 // Fail closed if unknown previous patch. Stage all sources only once, after the complete preflight succeeds.
 for(const [p,c] of pending)writeFileSync(p,c,utf8);
 let test=spawnSync(process.execPath,['--test','scripts/bulk233-contract.test.mjs'],{encoding:'utf8',timeout:120000});
 if(test.stdout)process.stdout.write(test.stdout);
 if(test.stderr)process.stderr.write(test.stderr);
 if(test.status!==0)throw new Error('BULK233 contract test failed after patch');
 let audit=spawnSync(process.execPath,['scripts/bulk233-admin-audit.mjs'],{encoding:'utf8',timeout:120000});
 if(audit.stdout)process.stdout.write(audit.stdout);
 if(audit.stderr)process.stderr.write(audit.stderr);
 if(audit.status!==0)throw new Error('BULK233 source inventory failed');
 console.log('BULK233 patch staged: '+pending.size+' source files; audit report created. Native runtime data parity NOT verified.');
}catch(e){
 for(const [p,old] of changes)if(pending.has(p)){try{writeFileSync(p,old,utf8)}catch{}}
 console.error(e instanceof Error?e.message:'Unknown BULK233 error');
 process.exitCode=1;
}