"use client";
import {useEffect,useState,type FormEvent} from "react";
import {useRouter} from "next/navigation";
import {apiFetch} from "@/lib/api";
import {matchRegistrationPostalCity} from "@/lib/registrationPostalCity";
import {useAuth} from "@/context/AuthContext";
type Place={id:number|string;name:string;country_id?:number|string;state_id?:number|string};
type Result={message?:string;success?:boolean;token?:string;user_id?:number|string;user?:Record<string,unknown>};
type FormData={fname:string;lname:string;cname:string;website:string;mobile:string;alternate_number:string;country_code:string;email:string;category:string;elcina_member:string;is_trading:string;products:string;user_category:string;address:string;pinCode:string;country:string;state:string;city:string};
const initial:FormData={fname:"",lname:"",cname:"",website:"",mobile:"",alternate_number:"",country_code:"+91",email:"",category:"",elcina_member:"",is_trading:"",products:"",user_category:"",address:"",pinCode:"",country:"",state:"",city:""};
const post=(path:string,data:object)=>apiFetch<Result>(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
function normalizePlaces(data:unknown):Place[]{if(Array.isArray(data))return data as Place[];if(data&&typeof data==="object"){const o=data as Record<string,unknown>;for(const key of ["data","countries","states","cities","results"]){if(Array.isArray(o[key]))return o[key] as Place[];if(o[key]&&typeof o[key]==="object"&&Array.isArray((o[key] as Record<string,unknown>).data))return (o[key] as {data:Place[]}).data}}return []}
export default function RegistrationPage(){const router=useRouter();const {login,setUser}=useAuth();const [form,setForm]=useState<FormData>(initial);const [countries,setCountries]=useState<Place[]>([]);const [states,setStates]=useState<Place[]>([]);const [cities,setCities]=useState<Place[]>([]);const [otp,setOtp]=useState("");const [otpUserId,setOtpUserId]=useState<number|null>(null);const [otpSent,setOtpSent]=useState(false);const [verified,setVerified]=useState(false);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
 const update=(name:keyof FormData,value:string)=>{setForm(f=>({...f,[name]:value,...(name==="pinCode"&&f.pinCode!==value?{city:""}:{})}));if(name==="email"){setVerified(false);setOtpSent(false);setOtpUserId(null);setOtp("")}};
 useEffect(()=>{apiFetch<unknown>("/signup/countries").then(d=>setCountries(normalizePlaces(d))).catch(()=>{})},[]);
 useEffect(()=>{if(!form.country){setStates([]);return}apiFetch<unknown>(`/signup/states?country_id=${encodeURIComponent(form.country)}`).then(d=>setStates(normalizePlaces(d))).catch(()=>setStates([]))},[form.country]);
 useEffect(()=>{if(!form.state){setCities([]);return}apiFetch<unknown>(`/signup/cities?state_id=${encodeURIComponent(form.state)}`).then(d=>setCities(normalizePlaces(d))).catch(()=>setCities([]))},[form.state]);
 const run=async(fn:()=>Promise<void>)=>{setMessage("");setBusy(true);try{await fn()}catch(e){setMessage(e instanceof Error?e.message:"Request failed")}finally{setBusy(false)}};
 const handlePinBlur=()=>void run(async()=>{
  const pin=form.pinCode.trim();if(!/^\d{6}$/.test(pin))throw Error("Please enter a valid 6-digit PIN code");
  const result=await apiFetch<unknown>(`/location/pincode/${pin}`);
  const postal=Array.isArray(result)&&result.length&&result[0]&&typeof result[0]==="object"?result[0] as Record<string,unknown>:null;
  const offices=postal?.PostOffice;
  if(postal?.Status!=="Success"||!Array.isArray(offices)||!offices.length||!offices[0]||typeof offices[0]!=="object")throw Error("Invalid PIN code or no location found");
  const office=offices[0] as Record<string,unknown>;
  const countryName=String(office.Country??"").trim(),stateName=String(office.State??"").trim(),cityName=String(office.District??"").trim();
  if(!countryName||!stateName||!cityName)throw Error("Incomplete location information for this PIN code");
  const same=(place:Place,name:string)=>place.name.trim().toLowerCase()===name.toLowerCase();
  const matchingCountries=normalizePlaces(await apiFetch<unknown>(`/signup/countries?name=${encodeURIComponent(countryName)}`));
  const country=matchingCountries.find(x=>same(x,countryName));if(!country)throw Error("Country not found in registration locations");
  const countryId=String(country.id);
  const nextStates=normalizePlaces(await apiFetch<unknown>(`/signup/states?country_id=${encodeURIComponent(countryId)}`));
  const state=nextStates.find(x=>same(x,stateName));if(!state)throw Error("State not found in registration locations");
  const stateId=String(state.id);
  const nextCities=normalizePlaces(await apiFetch<unknown>(`/signup/cities?state_id=${encodeURIComponent(stateId)}`));
  const city=matchRegistrationPostalCity(nextCities,offices);
  setStates(nextStates);setCities(nextCities);
  setForm(current=>current.pinCode.trim()===pin?{...current,country:countryId,state:stateId,city:city?String(city.id):""}:current);
  if(!city)setMessage(nextCities.length?`PIN ${pin} found. Please select your City from the dropdown.`:`PIN ${pin} found, but no cities are available for ${stateName}. Please contact support.`);
 });
 const sendOtp=()=>void run(async()=>{if(!/^\S+@\S+\.\S+$/.test(form.email))throw Error("Enter a valid email");if(!/^\d{10}$/.test(form.mobile))throw Error("Please enter a valid 10-digit mobile number.");const r=await post("/signup/send-otp",{email:form.email});const otpId=Number(r.user_id);if(!Number.isSafeInteger(otpId)||otpId<=0)throw Error("OTP response did not include a valid verification ID");setOtpUserId(otpId);setOtp("");setOtpSent(true);setMessage(r.message||"OTP sent")});
 const verifyOtp=()=>void run(async()=>{if(!otpUserId)throw Error("Request a new OTP before verification");const r=await post("/signup/verify-otp",{email:form.email,otp,user_id:otpUserId});if(r.success===false)throw Error(r.message||"Invalid OTP");setVerified(true);setMessage(r.message||"Email verified")});
 const submit=(e:FormEvent)=>{
  e.preventDefault();
  void run(async()=>{
   if(!verified)throw Error("Please verify your email first");
   const required:(keyof FormData)[]=["fname","lname","cname","mobile","email","category","elcina_member","address","pinCode","country","state","city"];
   if(form.category==="0")required.push("products","user_category");
   const missing=required.find(k=>!form[k].trim());
   if(missing)throw Error(`Please enter ${missing}`);
   let result:Result;
   try{result=await post("/signup/register",form)}
   catch(error){
    if(error instanceof Error&&error.message==="API 400: /signup/register"){
     setVerified(false);setOtpSent(false);setOtpUserId(null);setOtp("");
     throw Error("Check your registration details and verify your email again.");
    }
    throw error;
   }
   if(!result.success||!result.token||!result.user)throw Error(result.message||"Registration session unavailable");
   login(result.token);
   setUser(result.user);
   router.push(Number(result.user.is_seller)===1?"/company-edit":"/profile-edit");
  });
 };
 const field=(name:keyof FormData,label:string,required=false,type="text",span="col-md-6",onBlur?:()=>void)=><div className={`${span} mb-3`} key={name}><label className="form-label" htmlFor={`reg-${name}`}>{label}{required&&<sup className="text-danger">*</sup>}</label><input id={`reg-${name}`} type={type} name={name} className="form-control" value={form[name]} onChange={e=>update(name,e.target.value)} onBlur={onBlur} required={required}/></div>;
 const select=(name:keyof FormData,label:string,options:[string,string][],required=false,span="col-md-3")=><div className={`${span} mb-3`} key={name}><label className="form-label" htmlFor={`reg-${name}`}>{label}{required&&<sup className="text-danger">*</sup>}</label><select id={`reg-${name}`} className="form-select" value={form[name]} required={required} onChange={e=>update(name,e.target.value)}><option value="">Select</option>{options.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></div>;
 const place=(name:"country"|"state"|"city",values:Place[])=><div className="col-md-3 mb-3"><label className="form-label" htmlFor={`reg-${name}`}>{name[0].toUpperCase()+name.slice(1)}<sup className="text-danger">*</sup></label><select id={`reg-${name}`} name={name} className="form-control select2" required value={form[name]} onChange={e=>setForm(f=>({...f,[name]:e.target.value,...(name==="country"?{state:"",city:""}:name==="state"?{city:""}:{})}))}><option value="">Select {name}</option>{values.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div>;
 return <div className="container my-5"><div className="card mb-5 commonHead border shadow-none"><div className="card-body py-5 text-center"><h1 className="text-white">Source India Portal Registration</h1></div></div><div className="card"><div className="card-body p-4"><form onSubmit={submit}><div className="row">{field("fname","First Name",true)}{field("lname","Last Name",true)}{field("cname","Company Name",true)}{field("website","Website",false,"url")}<div className="col-md-6 mb-3"><label className="form-label" htmlFor="reg-mobile">Mobile<sup className="text-danger">*</sup></label><div className="input-group"><span className="input-group-text">+91</span><input id="reg-mobile" name="mobile" className="form-control" inputMode="numeric" maxLength={10} value={form.mobile} onChange={e=>update("mobile",e.target.value.replace(/\D/g,"").slice(0,10))} required/></div></div><div className="col-md-6 mb-3"><label className="form-label" htmlFor="reg-email">Email<sup className="text-danger">*</sup></label><div className="d-flex gap-2 align-items-start flex-wrap"><input id="reg-email" name="email" type="email" className="form-control flex-grow-1" style={{width:"45%"}} placeholder="example@email.com" value={form.email} onChange={e=>update("email",e.target.value)} disabled={verified} required/>{!verified&&!otpSent&&<button type="button" className="btn btn-success" disabled={busy} onClick={sendOtp}>Send OTP</button>}{otpSent&&!verified&&<><input id="reg-otp" name="otp" className="form-control" style={{width:100}} placeholder="Enter OTP" aria-label="Email verification OTP" value={otp} onChange={e=>setOtp(e.target.value)}/><button type="button" className="btn btn-primary" disabled={busy} onClick={verifyOtp}>Verify OTP</button><button type="button" className="btn btn-link" disabled={busy} onClick={sendOtp}>Resend OTP</button></>}{verified&&<span className="text-success" role="status">Email verified</span>}</div></div>{field("alternate_number","Alternate Number")}{select("category","Category",[["1","Seller"],["0","Buyer"]],true)}{select("elcina_member","ELCINA Member",[["1","Yes"],["2","No"],["3","Not sure"]],true)}{select("is_trading","Trader",[["0","No"],["1","Yes"]])}{form.category==="0"&&<>{field("products","Products",true)}{select("user_category","User Category",[["brand","Brand"],["ems","EMS"],["oem","OEM"],["component manufacturer","Component Manufacturer"]],true,"col-md-6")}</>}<div className="col-md-12 mb-3"><label className="form-label" htmlFor="reg-address">Address<sup className="text-danger">*</sup></label><textarea id="reg-address" name="address" className="form-control" value={form.address} onChange={e=>update("address",e.target.value)} required/></div>{field("pinCode","Pin Code",true,"text","col-md-3",handlePinBlur)}{place("country",countries)}{place("state",states)}{place("city",cities)}{message&&<div className="col-12" role="status"><p>{message}</p></div>}<div className="col-md-12 text-center mt-4"><button type="submit" className="btn btn-primary px-5" disabled={!verified||busy}>{busy?"Submitting...":"Submit"}</button></div></div></form></div></div></div>
}
