"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { leadText } from "@/lib/adminEnquiries";

type Fields = Record<string, string>;
type Location = { id: string; name: string };
const blank: Fields = {
  fname: "", lname: "", email: "", password: "", mobile: "", alternate_number: "",
  country: "", state: "", city: "", zipcode: "", user_company: "", website: "",
  is_trading: "0", elcina_member: "2", user_category: "", address: "", products: "",
};
function rows(input: unknown, idKey: string): Location[] {
  const data = Array.isArray(input) ? input :
    input && typeof input === "object" && "data" in input ? (input as { data: unknown }).data : [];
  return Array.isArray(data) ? data.filter((r): r is Record<string, unknown> => !!r && typeof r === "object")
    .map((r) => ({ id: String(r[idKey] ?? r.id ?? ""), name: String(r.name ?? "") }))
    .filter((r) => r.id && r.name) : [];
}
async function locations(path: string, idKey: string, signal: AbortSignal): Promise<Location[]> {
  const response = await fetch(`/v2/api/location/${path}`, { cache: "no-store", signal });
  if (!response.ok) throw Error("Locations are temporarily unavailable.");
  return rows(await response.json(), idKey);
}
function toFields(initial?: Record<string, unknown>): Fields {
  return Object.fromEntries(Object.keys(blank).map((key) => [key,
    key === "password" ? "" : initial && initial[key] !== null && initial[key] !== undefined
      ? leadText(initial[key]) : blank[key]]));
}
const maxImage = 2 * 1024 * 1024;
function validImage(file: File | null) {
  return file === null || (["image/png", "image/jpeg", "image/webp"].includes(file.type) && file.size > 12 && file.size <= maxImage);
}

export default function MemberBuyerForm({ initial, id }: { initial?: Record<string, unknown>; id?: string }) {
  const router = useRouter();
  const editing = Boolean(id);
  const [form, setForm] = useState<Fields>(() => toFields(initial));
  const [countries, setCountries] = useState<Location[]>([]);
  const [states, setStates] = useState<Location[]>([]);
  const [cities, setCities] = useState<Location[]>([]);
  const [profileFile, setProfileFile] = useState<File | null>(null);
  const [companyFile, setCompanyFile] = useState<File | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  useEffect(() => { setForm(toFields(initial)); }, [initial]);
  useEffect(() => {
    const c = new AbortController();
    void locations("countries", "country_id", c.signal).then(setCountries).catch(() => {});
    return () => c.abort();
  }, []);
  useEffect(() => {
    const c = new AbortController();
    if (form.country) void locations(`states/${encodeURIComponent(form.country)}`, "state_id", c.signal)
      .then(setStates).catch(() => { if (!c.signal.aborted) setStates([]); });
    else setStates([]);
    return () => c.abort();
  }, [form.country]);
  useEffect(() => {
    const c = new AbortController();
    if (form.state) void locations(`cities/${encodeURIComponent(form.state)}`, "city_id", c.signal)
      .then(setCities).catch(() => { if (!c.signal.aborted) setCities([]); });
    else setCities([]);
    return () => c.abort();
  }, [form.state]);
  function change(key: string, value: string) {
    setError(""); setSuccess("");
    setForm((current) => ({ ...current, [key]: value,
      ...(key === "country" ? { state: "", city: "" } : {}),
      ...(key === "state" ? { city: "" } : {}) }));
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    if (!form.fname.trim() || !form.lname.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)
      || !/^[6-9]\d{9}$/.test(form.mobile) || !form.country || !form.state || !form.city
      || !form.zipcode.trim() || !form.user_company.trim() || !form.address.trim()
      || (!editing && (form.password.length < 8 || form.password.length > 72))) {
      setError("Complete all required fields. Password must be 8–72 characters and mobile must be a valid 10-digit number."); return;
    }
    if ((!editing && (!profileFile || !companyFile)) || !validImage(profileFile) || !validImage(companyFile)) {
      setError("Choose valid profile and company images (PNG, JPEG or WebP, maximum 2 MB each)."); return;
    }
    setWorking(true); setError(""); setSuccess("");
    const data = new FormData();
    for (const [key, value] of Object.entries(form)) {
      if (key === "password" && editing) continue;
      data.set(key, value);
    }
    if (profileFile) data.set("file", profileFile);
    if (companyFile) data.set("company_file", companyFile);
    try {
      const url = `/admin/buyer-write${id ? `?id=${encodeURIComponent(id)}` : ""}`;
      const response = await fetch(url, { method: editing ? "PUT" : "POST", credentials: "same-origin", body: data });
      const result: unknown = await response.json().catch(() => null);
      const message = result && typeof result === "object" && "message" in result
        ? String((result as { message: unknown }).message) : `Request failed (${response.status}).`;
      if (!response.ok) throw Error(message);
      setSuccess(editing ? "Buyer updated successfully." : "Buyer created successfully.");
      if (!editing) setForm({ ...blank });
      // Route only after the server confirms the transaction succeeded.
      window.setTimeout(() => router.push("/admin/buyers"), 700);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save buyer."); }
    finally { setWorking(false); }
  }
  const fields: Array<{key:string; label:string; type?:string; required?:boolean; span?:string}> = [
    {key:"fname", label:"First Name", required:true}, {key:"lname", label:"Last Name", required:true},
    {key:"email", label:"Email", type:"email", required:true},
    ...(!editing ? [{key:"password", label:"Password", type:"password", required:true}] : []),
    {key:"mobile", label:"Mobile", type:"tel", required:true},
    {key:"alternate_number", label:"Alternate Number", type:"tel"},
    {key:"zipcode", label:"Post Code", required:true},
    {key:"user_company", label:"Company Name", required:true},
    {key:"website", label:"Website", type:"url"},
    {key:"address", label:"Address", required:true, span:"col-md-8"},
    {key:"products", label:"Products", span:"col-12"},
  ];
  return <form onSubmit={(e) => void submit(e)} className="card mb-3" aria-label={editing ? "Edit Buyer" : "Add Buyer"}>
    <div className="card-header bg-white"><h5 className="mb-0">{editing ? "Edit" : "Add"} Buyer</h5></div>
    <div className="card-body">
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {success && <div className="alert alert-success" role="status">{success}</div>}
      <h6>User Details</h6>
      <div className="row g-3">
        {fields.slice(0,7).map(({key,label,type,required,span}) => <div className={span || "col-md-4"} key={key}>
          <label htmlFor={`buyer-${key}`} className="form-label">{label}{required ? " *" : ""}</label>
          <input id={`buyer-${key}`} type={type || "text"} className="form-control" required={required}
            autoComplete={key === "password" ? "new-password" : "off"} value={form[key] ?? ""}
            onChange={(e)=>change(key,e.target.value)} />
        </div>)}
        {(["country", "state", "city"] as const).map((key) => <div className="col-md-4" key={key}>
          <label htmlFor={`buyer-${key}`} className="form-label">{key[0].toUpperCase()+key.slice(1)} *</label>
          <select className="form-select" id={`buyer-${key}`} required value={form[key]}
            onChange={(e)=>change(key,e.target.value)}>
            <option value="">Select {key}</option>
            {(key === "country" ? countries : key === "state" ? states : cities).map((x) =>
              <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </div>)}
        <div className="col-md-6"><label className="form-label" htmlFor="buyer-photo">Profile Image {!editing && "*"}</label>
          <input id="buyer-photo" className="form-control" type="file" accept="image/png,image/jpeg,image/webp"
            required={!editing} onChange={(e)=>setProfileFile(e.target.files?.[0] || null)} /></div>
      </div>
      <h6 className="mt-4">Company Details</h6>
      <div className="row g-3">
        {fields.slice(7).map(({key,label,type,required,span}) => <div className={span || "col-md-6"} key={key}>
          <label htmlFor={`buyer-${key}`} className="form-label">{label}{required ? " *" : ""}</label>
          {key === "products" || key === "address" ? <textarea rows={2} id={`buyer-${key}`} className="form-control" required={required}
            value={form[key]} onChange={(e)=>change(key,e.target.value)} /> :
            <input id={`buyer-${key}`} type={type || "text"} className="form-control" required={required}
              value={form[key]} onChange={(e)=>change(key,e.target.value)} />}
        </div>)}
        <div className="col-md-4"><label htmlFor="buyer-trading" className="form-label">Trader</label>
          <select id="buyer-trading" className="form-select" value={form.is_trading} onChange={(e)=>change("is_trading",e.target.value)}>
            <option value="0">No</option><option value="1">Yes</option></select></div>
        <div className="col-md-4"><label htmlFor="buyer-elcina" className="form-label">ELCINA Member *</label>
          <select id="buyer-elcina" className="form-select" value={form.elcina_member} onChange={(e)=>change("elcina_member",e.target.value)}>
            <option value="1">Yes</option><option value="2">No</option><option value="3">Not Sure</option></select></div>
        <div className="col-md-4"><label htmlFor="buyer-category" className="form-label">User Category</label>
          <select id="buyer-category" className="form-select" value={form.user_category} onChange={(e)=>change("user_category",e.target.value)}>
            <option value="">Select Category</option>
            {["Brand","EMS","OEM","Component Manufacturer"].map((name) => <option key={name} value={name.toLowerCase()}>{name}</option>)}
          </select></div>
        <div className="col-md-6"><label htmlFor="buyer-company-image" className="form-label">Company Image {!editing && "*"}</label>
          <input id="buyer-company-image" type="file" className="form-control" accept="image/png,image/jpeg,image/webp"
            required={!editing} onChange={(e)=>setCompanyFile(e.target.files?.[0] || null)} /></div>
      </div>
      <div className="d-flex justify-content-between mt-4">
        <button type="button" className="btn btn-secondary" onClick={() => { setForm(toFields(initial)); setError(""); setSuccess(""); }}>Reset</button>
        <button type="submit" className="btn btn-primary" disabled={working}>{working ? "Saving…" : editing ? "Update Buyer" : "Save Buyer"}</button>
      </div>
    </div>
  </form>;
}
