// Shared reporting primitives only; route and API runners remain independent.
export function mergeModuleResults(target, incoming, module){
 const rank={PASS:0,BLOCKED:1,FAIL:2};
 for(const [key,value] of incoming){
  const old=target.get(key),attempt={module,status:value.status,detail:value.detail,cases:value.cases??[]};
  const winner=old&&rank[old.status]>=rank[value.status]?old:value;
  target.set(key,{...winner,attempts:[...(old?.attempts??[]),attempt]});
 }
}
export function applyRestrictions(results,index){
 for(const [key,entry] of results){if(index[key]==='source-disabled-operation'&&entry.status==='PASS')results.set(key,{...entry,status:'BLOCKED',detail:'Restricted/external operation: successful check is not positive functional coverage'});}
}
export async function executeModules(modules,s,items,results,log,signal,root){
 const reports=[];
 for(const [label,runner] of modules){
  if(signal?.aborted)throw Error('Cancelled');
  const local=new Map();let calls=0,error=null;const start=Date.now();
  log('Module started: '+label);
  try{await runner({...s,request:(...args)=>{calls++;return s.request(...args);}},items,local,log,signal,root);}catch(e){error=String(e.message).slice(0,250);log(label+' stopped: '+error);}
  mergeModuleResults(results,local,label);
  reports.push({module:label,reported:local.size,httpCalls:calls,ms:Date.now()-start,error});
  log('Module finished: '+label+' | '+local.size+' results | '+calls+' HTTP requests'+(error?' | ERROR':''));
 }
 return {modules:reports,errors:reports.filter(x=>x.error).map(x=>x.module+': '+x.error),workflowVariantsVerified:false};
}
