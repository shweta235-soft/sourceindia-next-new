// Additional opt-in for the six incomplete catalogue and newsletter operations.
// Each caller must also enforce its existing operation-specific write gate.
export function isolatedUploadsEnabled(env:NodeJS.ProcessEnv=process.env){
  return env.NODE_ENV==='development' && env.SOURCEINDIA_ENABLE_PRODUCTION_WRITES==='false'
    && env.SOURCEINDIA_ISOLATED_UPLOADS==='1'
    && /^sourceindia_qa_[a-f0-9]{12}$/.test(env.DB_NAME??'')
    && env.SOURCEINDIA_ISOLATED_UPLOAD_DB===env.DB_NAME
    && env.DB_HOST==='127.0.0.1' && /^siqa_[a-f0-9]{12}$/.test(env.DB_USER??'')
    && env.DB_USER==='siqa_'+env.DB_NAME?.slice(-12);
}

// Upload permission alone must never authorize permanent deletion.
export function isolatedDeletesEnabled(env:NodeJS.ProcessEnv=process.env){
  return isolatedUploadsEnabled(env) && env.SOURCEINDIA_QA_PERMANENT_DELETE==='1'
    && env.SOURCEINDIA_QA_DELETE_DB===env.DB_NAME;
}
