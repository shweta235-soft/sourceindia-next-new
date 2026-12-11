export function insist(condition,message){if(!condition)throw Error(message);}
// Reuse only successful fixture logins within this disposable sandbox.
// Dedicated login, password and OTP contracts still make their own HTTP requests.
const sessions = new WeakMap();
export async function signIn(s,role) {
  if (role !== 'buyer' && role !== 'seller') return login(s,role);
  // Module runners wrap the sandbox but share its database connection.
  const scope = s.db ?? s;
  let roles = sessions.get(scope);
  if (!roles) {
    roles = new Map();
    sessions.set(scope,roles);
  }
  if (!roles.has(role)) roles.set(role,await login(s,role));
  return {...roles.get(role)};
}
async function login(s,role){const body={email:role+'@qa.invalid',password:s.pass};if(role==='admin'){const r=await s.request('POST','/api/admin-session',body);const cookie=r.headers.get('set-cookie')?.match(/si_admin_session=([^;]+)/)?.[1];insist(r.status===200&&cookie,'Dummy Admin login failed (HTTP '+r.status+')');return {cookie:'si_admin_session='+cookie};}const r=await s.request('POST','/v2/api/signup/login',body);insist(r.status===200&&typeof r.data?.token==='string'&&Number(r.data.user?.id)===s.fixtures[role],'Dummy '+role+' login failed (HTTP '+r.status+')');return{authorization:'Bearer '+r.data.token};}
