/** BULK247: map native password responses without turning input errors into 502. */
export type NativePasswordBody={success?:unknown;message?:unknown;error?:unknown}|null;
export type PasswordResolution={status:number;message:string};
export function resolveNativePasswordResponse(status:number,body:NativePasswordBody):PasswordResolution{
 const raw=typeof body?.message==='string'?body.message.trim():'';
 const text=raw.toLowerCase().replace(/[.!]\s*$/,'');
 const confirmed=status>=200&&status<300&&body?.success!==false&&!body?.error&&
  (body?.success===true||text==='password changed successfully');
 if(confirmed)return {status:200,message:'Password changed successfully.'};
 if((status===400||status===401)&&text==='old password is incorrect')
  return {status:422,message:'Old password is incorrect.'};
 if(status===400){
  if(text==='all fields are required')return {status:400,message:'All fields are required.'};
  if(text==='new password and confirm password do not match')return {status:400,message:'New password and confirm password do not match.'};
  if(/^new password must be 8[–-]1024 characters$/.test(text))
   return {status:400,message:'New password must be 8–1024 characters.'};
  return {status:400,message:'Invalid password details. Check all fields and use at least 8 characters.'};
 }
 if(status===401)return {status:401,message:'Please sign in again.'};
 if(status===403)return {status:403,message:'Password update blocked by server settings or request origin.'};
 if(status===404)return {status:404,message:'Account not found. Please sign in again.'};
 if(status===429)return {status:429,message:'Too many attempts. Wait before trying again.'};
 if(status===503)return {status:503,message:'Password service configuration is unavailable.'};
 if(status>=500)return {status,message:'Password service error. Try signing in with your new password before retrying.'};
 return {status:502,message:'The password service did not confirm the change. Try signing in with your new password before retrying.'};
}
