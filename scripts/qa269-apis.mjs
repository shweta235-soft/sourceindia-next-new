import {discover} from './qa264-engine.mjs';
import {readConfig} from './qa268-sandbox.mjs';
import {attest,authenticate} from './qa268-auth.mjs';
import {readProbes} from './qa269-api-reads.mjs';
import {categoryFlows} from './qa269-category-flows.mjs';
import {keyOf,finish,apiObservation} from './qa269-core.mjs';
export async function runApis(progress=()=>{}){const c=readConfig();await attest(c);const inventory=discover();progress('Existing reviewed read probes (API only)');const {sessions,checks}=await authenticate(c);const reads=await readProbes(c,sessions,inventory);const rows=new Map(reads.map(x=>[keyOf(x),apiObservation(x)]));const writes=await categoryFlows(c,sessions,inventory,progress);for(const [key,value] of writes.result)rows.set(key,value);return finish('apis',inventory,rows,{database:c.database,authentication:checks,cleanupOK:writes.cleanupOK});}