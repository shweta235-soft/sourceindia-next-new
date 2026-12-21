"use client";
import {useEffect,useRef,useState,type FormEvent} from "react";
import Link from "next/link";
import {apiFetch} from "@/lib/api";
import {useAuth} from "@/context/AuthContext";
import {accountLoginDestination} from "@/lib/accountLoginRedirect";
type ApiResponse={message?:string;token?:string;user?:Record<string,unknown>;userId?:number|string;success?:boolean;resetToken?:string};
const post=(path:string,body:object)=>apiFetch<ApiResponse>(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
export default function LoginPage(){
 const {login,isLoggedIn,loadingUser}=useAuth();const leaving=useRef(false);const [email,setEmail]=useState("");const [password,setPassword]=useState("");const [otp,setOtp]=useState("");const [userId,setUserId]=useState<string|number|null>(null);const [otpMode,setOtpMode]=useState(false);const [showPassword,setShowPassword]=useState(false);const [remember,setRemember]=useState(false);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const [modal,setModal]=useState<"forgot"|"verify"|"reset"|null>(null);const [resetEmail,setResetEmail]=useState("");const [resetOtp,setResetOtp]=useState("");const [resetToken,setResetToken]=useState("");const [newPassword,setNewPassword]=useState("");const [confirmPassword,setConfirmPassword]=useState("");
 useEffect(()=>{try{const saved=localStorage.getItem("si_remember_email");if(saved){setEmail(saved);setRemember(true)}}catch{}},[]);
 const action=async(fn:()=>Promise<void>)=>{setMessage("");setBusy(true);try{await fn()}catch(e){setMessage(e instanceof Error?e.message:"Request failed")}finally{setBusy(false)}};
 useEffect(() => {
  if (!loadingUser && isLoggedIn && !leaving.current) {
   leaving.current = true;
   window.location.replace(accountLoginDestination(window.location.search));
  }
 }, [isLoggedIn, loadingUser]);

 function submit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (busy || leaving.current) return;
  void action(async () => {
   if (!/^\S+@\S+\.\S+$/.test(email)) throw Error("Invalid email format");
   if (!otpMode && !password) throw Error("Password is required");
   if (otpMode && !otp) throw Error("OTP is required");
   const result = otpMode
    ? await post("/signup/verify-login-otp", { userId, otp })
    : await post("/signup/login", { email, password });
   if (!result.token) throw Error(result.message || "Login failed");

   login(result.token);
   try {
    if (remember) localStorage.setItem("si_remember_email", email);
    else localStorage.removeItem("si_remember_email");
   } catch {
    // The optional remembered email should not interrupt a successful login.
   }
   leaving.current = true;
   window.location.replace(accountLoginDestination(window.location.search));
  });
 }
 const sendLoginOtp=()=>void action(async()=>{if(!/^\S+@\S+\.\S+$/.test(email))throw Error("Enter a valid email");const r=await post("/signup/send-login-otp",{email});if(!r.userId)throw Error(r.message||"Failed to send OTP");setUserId(r.userId);setOtpMode(true);setMessage(r.message||"OTP sent")});
 const forgot=(e:FormEvent)=>{e.preventDefault();void action(async()=>{setResetToken("");setResetOtp("");const r=await post("/signup/forgot-password",{email:resetEmail});setMessage(r.message||"Request submitted");setModal("verify")})};
 const verify=(e:FormEvent)=>{e.preventDefault();void action(async()=>{const r=await post("/signup/verify-forgot-otp",{email:resetEmail,otp:resetOtp});if(!r.resetToken)throw Error("Password reset verification token was not returned");setResetToken(r.resetToken);setMessage(r.message||"OTP verified");setModal("reset")})};
 const reset=(e:FormEvent)=>{e.preventDefault();void action(async()=>{if(!resetToken)throw Error("Verify OTP before resetting the password");if(newPassword!==confirmPassword)throw Error("Passwords do not match");const r=await post("/signup/reset-password",{email:resetEmail,newPassword,confirmPassword,resetToken});setResetToken("");setResetOtp("");setNewPassword("");setConfirmPassword("");setMessage(r.message||"Password reset successful");setModal(null)})};
 return <><div className="container my-5"><div className="form-container shadow-sm"><h3 className="text-center mb-4 color-primary">LOGIN</h3><form onSubmit={submit}><div className="mb-3"><label htmlFor="login-email" className="form-label">Enter Your Email</label><div className="input-group"><span className="input-group-text"><i className="bx bx-envelope"/></span><input id="login-email" name="email" type="email" className="form-control" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} disabled={otpMode} required/></div></div>{otpMode?<div className="mb-3"><label htmlFor="login-otp" className="form-label">Enter OTP</label><input id="login-otp" name="otp" className="form-control" value={otp} onChange={e=>setOtp(e.target.value)} placeholder="Enter OTP" required/></div>:<div className="mb-3"><label htmlFor="login-password" className="form-label">Enter Password</label><div className="input-group"><span className="input-group-text"><i className="bx bx-lock-alt"/></span><input id="login-password" name="password" className="form-control" type={showPassword?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password" required/><button type="button" className="input-group-text" onClick={()=>setShowPassword(v=>!v)} aria-label="Show or hide password" aria-pressed={showPassword}><i className={`bx ${showPassword?"bx-show":"bx-hide"}`} aria-hidden="true"/></button></div></div>}<div className="d-grid mb-3"><button className="btn btn-primary" disabled={busy}>{otpMode?"VERIFY OTP":"LOGIN"}</button></div>{otpMode&&<div className="text-center mb-3"><button type="button" className="btn btn-link" disabled={busy} onClick={sendLoginOtp}>Resend OTP</button></div>}<div className="text-center mb-3"><strong>OR</strong><div><button type="button" className="btn btn-outline-secondary mt-2" onClick={sendLoginOtp} disabled={busy||otpMode}>Get an OTP on Your Email</button></div></div>{!otpMode&&<div className="d-flex justify-content-sm-between justify-content-center align-items-center flex-sm-row flex-column"><div className="form-check"><input id="rememberMe" type="checkbox" className="form-check-input" checked={remember} onChange={e=>setRemember(e.target.checked)}/><label htmlFor="rememberMe" className="form-check-label">Remember Me</label></div><button type="button" className="btn btn-link p-0 text-decoration-none" onClick={()=>{setResetEmail(email);setResetToken("");setResetOtp("");setModal("forgot");setMessage("")}}>Forgot Password?</button></div>}<div className="text-center mt-3">Don&apos;t have an account? <Link href="/registration">Sign Up</Link></div>{message&&!modal&&<p id="login-message" className="mt-3 text-center" role="status">{message}</p>}</form></div></div>{modal&&<><div className="modal show" style={{display:"block"}} role="dialog" aria-modal="true" aria-labelledby="login-modal-title"><div className="modal-dialog modal-dialog-centered"><div className="modal-content"><div className="modal-header"><h5 id="login-modal-title" className="modal-title">{modal==="forgot"?"Forgot Password":modal==="verify"?"Verify OTP":"Reset Password"}</h5><button type="button" className="btn-close" onClick={()=>{setResetToken("");setResetOtp("");setModal(null)}} aria-label="Close"/></div><div className="modal-body"><form onSubmit={modal==="forgot"?forgot:modal==="verify"?verify:reset}>{modal==="forgot"?<><label htmlFor="reset-email" className="form-label">Enter your registered email</label><input id="reset-email" name="email" className="form-control mb-3" type="email" required value={resetEmail} onChange={e=>{setResetEmail(e.target.value);setResetToken("");setResetOtp("")}}/></>:modal==="verify"?<><label htmlFor="reset-otp" className="form-label">Enter OTP sent to your email</label><input id="reset-otp" name="otp" className="form-control mb-3" required value={resetOtp} onChange={e=>setResetOtp(e.target.value)}/></>:<><label htmlFor="reset-new-password" className="form-label">New Password</label><input id="reset-new-password" name="newPassword" type="password" className="form-control mb-3" required value={newPassword} onChange={e=>setNewPassword(e.target.value)}/><label htmlFor="reset-confirm-password" className="form-label">Confirm Password</label><input id="reset-confirm-password" name="confirmPassword" type="password" className="form-control mb-3" required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></>}{message&&<p role="status">{message}</p>}<button className="btn btn-primary w-100" disabled={busy}>{busy?"Please wait...":modal==="forgot"?"Send Reset Link":modal==="verify"?"Verify OTP":"Reset Password"}</button></form></div></div></div></div><div className="modal-backdrop show"/></>}</>;
}
