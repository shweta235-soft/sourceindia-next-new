/** BULK232: strict, PII-free response shape checks for signed Admin GETs only. */
export const cases = Object.freeze([
  {key:'circulars',path:'/admin/circular-data?action=list&page=1&limit=25',shape:'grid',fields:['id','title']},
  {key:'enquiries',path:'/admin/enquiry-data?action=list&view=dashboard&page=1&limit=25',shape:'grid',fields:['id']},
  {key:'mail-history',path:'/admin/mail-history-data?action=list&page=1&limit=25',shape:'grid',fields:['id','mail_code']},
  {key:'roles',path:'/admin/management-data?kind=roles&action=list&page=1&limit=25',shape:'grid',fields:['id','name']},
  {key:'buyers',path:'/admin/member-data?kind=buyers&action=list&page=1&limit=25',shape:'grid',fields:['id']},
  {key:'front-menu',path:'/admin/menu-data?kind=front',shape:'menu'},
  {key:'countries',path:'/admin/report-data?action=options&source=countries',shape:'options'},
  {key:'site-settings',path:'/admin/site-settings-data',shape:'settings'},
  {key:'contacts',path:'/admin/submission-data?kind=contacts&page=1&limit=25',shape:'grid',fields:['id']},
  {key:'tickets',path:'/admin/support-data?action=tickets&page=1&limit=25',shape:'grid',fields:['id']},
  {key:'history',path:'/admin/user-history-data?action=list&page=1&limit=25',shape:'grid',fields:['id','steps','status','is_approve','is_delete','role']},
]);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const nonNegInt=x=>Number.isSafeInteger(x)&&x>=0;
export function checkPayload(definition,value){
  if(definition.shape==='grid'){
    if(!obj(value)||!Array.isArray(value.data)||!nonNegInt(value.totalRecords)||!nonNegInt(value.filteredRecords))return 'missing data/totalRecords/filteredRecords';
    if(value.filteredRecords>value.totalRecords)return 'filteredRecords exceeds totalRecords';
    if(value.data.length>25)return 'page has more than 25 rows';
    if(value.data.some(x=>!obj(x)))return 'grid rows are not objects';
    if(value.data.length && definition.fields.some(k=>!Object.hasOwn(value.data[0],k)))return 'grid row missing expected fields';
    return null;
  }
  if(definition.shape==='menu'){
    if(!obj(value)||!Array.isArray(value.rows)||!nonNegInt(value.headerCount)||!nonNegInt(value.footerCount))return 'missing front-menu rows/counts';
    if(value.rows.some(x=>!obj(x)||!Object.hasOwn(x,'id')))return 'invalid front-menu row';
    return null;
  }
  if(definition.shape==='options'){
    if(!Array.isArray(value)||value.some(x=>!obj(x)||!Object.hasOwn(x,'id')||!Object.hasOwn(x,'name')))return 'invalid options array';
    return null;
  }
  if(definition.shape==='settings'){
    if(!obj(value)||Object.keys(value).length===0)return 'empty or invalid settings object';
    if(Object.keys(value).some(x=>/(?:^|_)(password|secret|token|api_key)(?:_|$)/i.test(x)))return 'settings expose secret-like fields';
    return null;
  }
  return 'unsupported response contract';
}
export function safeLocalBase(input){
  let url;
  try{url=new URL(input);}catch{throw Error('Invalid BULK232_NEXT_URL');}
  if(url.protocol!=='http:'||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)
    throw Error('BULK232 requires a local HTTP origin (127.0.0.1 or localhost)');
  return url.origin;
}
export function normalizeSessionCookie(input){
  const raw=String(input??'').trim();
  const value=raw.startsWith('si_admin_session=')?raw.slice('si_admin_session='.length):raw;
  if(value.length>2048||!/^[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}$/.test(value))throw Error('Invalid signed Admin cookie format');
  return 'si_admin_session='+value;
}