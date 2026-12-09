import {accountKeys} from './account-contract-tests.mjs';
import {adminContracts} from './admin-contract-tests.mjs';
import {gatewayKeys} from './admin-gateway-tests.mjs';
import {historyKeys} from './admin-history-tests.mjs';
import {catalogKeys} from './catalog-tests.mjs';
import {contentWriteKeys} from './content-write-tests.mjs';
import {dashboardMediaProductKeys} from './dashboard-media-product-tests.mjs';
import {enquiryTicketKeys} from './enquiry-ticket-tests.mjs';
import {finalKeys} from './final-endpoint-tests.mjs';
import {hierarchyKeys} from './hierarchy-tests.mjs';
import {keywordProductKeys} from './keyword-product-tests.mjs';
import {nativeAdminAccountKeys} from './native-admin-account-tests.mjs';
import {nativeContentKeys} from './native-content-tests.mjs';
import {nativeEnquiryKeys} from './native-enquiry-tests.mjs';
import {operationKeys} from './operations-contract-tests.mjs';
import {publicContracts} from './public-contract-tests.mjs';
import {remainingKeys} from './remaining-workflow-tests.mjs';
import {sharedContracts} from './shared-contract-tests.mjs';
import {v2ContentKeys} from './v2-content-tests.mjs';
// The original runner generates the following keys from its CRUD and account loops.
export const originalKeys=[...['ticket_categories','faq_categories','faqcategories','roles','membership_plan','shortcut/shortcut_menus'].flatMap(x=>{const b='/v2/api/'+x;return ['POST '+b,'GET '+b,'GET '+b+'/[id]','GET '+b+'/count','GET '+b+'/server-side','PUT '+b+'/[id]','PATCH '+b+'/[id]/status','PATCH '+b+'/[id]/delete_status','DELETE '+b+'/[id]','DELETE '+b+'/delete-selected'];}),...['signup','users'].flatMap(x=>{const b='/v2/api/'+x;return ['GET '+b+'/profile',...['login','send-otp','verify-otp','register','forgot-password','verify-forgot-otp','reset-password','send-login-otp','verify-login-otp'].map(y=>'POST '+b+'/'+y)];})];
export function registryAudit(apis,index){const groups={accounts:accountKeys,admin:adminContracts.map(x=>x.key),gateways:gatewayKeys,history:historyKeys,catalog:catalogKeys(),contentWrite:contentWriteKeys,dashboardMedia:dashboardMediaProductKeys,enquiryTicket:enquiryTicketKeys,final:finalKeys,hierarchy:hierarchyKeys,keywords:keywordProductKeys,nativeAdmin:nativeAdminAccountKeys,nativeContent:nativeContentKeys,nativeEnquiry:nativeEnquiryKeys,operations:operationKeys,public:publicContracts.map(x=>x.key),remaining:remainingKeys,shared:sharedContracts.map(x=>x.key),v2Content:v2ContentKeys,original:originalKeys};const owners=new Map();for(const [name,keys] of Object.entries(groups))for(const key of new Set(keys)){const a=owners.get(key)??[];a.push(name);owners.set(key,a);}const actual=new Set(apis.map(x=>x.key));return {registered:apis.filter(x=>owners.has(x.key)).length,missing:apis.filter(x=>!owners.has(x.key)).map(x=>x.key),overlapping:apis.filter(x=>(owners.get(x.key)?.length??0)>1).map(x=>({key:x.key,modules:owners.get(x.key)})),staleIndex:Object.keys(index).filter(k=>!actual.has(k)),extraCandidateKeys:[...owners.keys()].filter(k=>!actual.has(k)),groups:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.filter(x=>actual.has(x)).length]))};}
