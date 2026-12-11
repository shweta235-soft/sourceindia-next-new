// No remote host, arbitrary upstream or request-supplied database is accepted.
export function integrationEnabled(env:NodeJS.ProcessEnv=process.env){
  const db=env.DB_NAME??'';
  return env.NODE_ENV==='development' && env.SOURCEINDIA_ENABLE_PRODUCTION_WRITES==='false'
    && env.SOURCEINDIA_ISOLATED_INTEGRATIONS==='1' && env.DB_HOST==='127.0.0.1'
    && /^sourceindia_qa_[a-f0-9]{12}$/.test(db) && env.SOURCEINDIA_INTEGRATION_DB===db
    && env.DB_USER==='siqa_'+db.slice(-12);
}
export function integrationPort(value:string|undefined){
  const port=Number(value);
  if(!integrationEnabled()||!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid isolated service configuration');
  return port;
}
