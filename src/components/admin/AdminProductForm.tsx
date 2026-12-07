"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { changeHierarchy, hierarchyFields, hierarchyPaths, ProductImage, ProductSelect, productStatuses, text, type ProductRow } from "./ProductFields";
import styles from "./catalog-master.module.css";

const flags = [
  ["is_gold", "Gold"], ["is_featured", "Featured"], ["is_recommended", "Recommended"], ["best_product", "Best Product"],
] as const;
const formStatuses = productStatuses.filter(({ id }) => id !== 2);

/** Admin cookies have Path=/admin. Never load protected sellers from /v2/api in the browser. */
type SellerChoice = { id: number; company_name: string };
function AdminSellerSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [choices, setChoices] = useState<SellerChoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/admin/product-sellers", { signal: controller.signal, credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Seller options HTTP ${response.status}`);
        const data: unknown = await response.json();
        if (!Array.isArray(data) || !data.every((row) => row && typeof row.id === "number" && typeof row.company_name === "string")) {
          throw new Error("Invalid seller option response");
        }
        return data as SellerChoice[];
      })
      .then((items) => { if (!controller.signal.aborted) { setChoices(items); setLoading(false); } })
      .catch(() => { if (!controller.signal.aborted) { setFailed(true); setLoading(false); } });
    return () => controller.abort();
  }, []);
  return <>
    <label className="form-label required" htmlFor="admin-product-seller">User</label>
    <select id="admin-product-seller" className="form-select" value={value} onChange={(event) => onChange(event.target.value)}
      disabled={loading || failed} required>
      <option value="">{loading ? "Loading users..." : "Select user"}</option>
      {value && !choices.some((item) => String(item.id) === value) && <option value={value}>{value}</option>}
      {choices.map((item) => <option value={item.id} key={item.id}>{item.company_name}</option>)}
    </select>
    {failed && <small className="text-danger" role="status">Seller options could not be loaded. Check Admin session.</small>}
  </>;
}

function Fields({ product }: { product?: ProductRow }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(
    [...hierarchyFields.map(([field]) => field), "user_id", "keyword_id", "status", "application",
      "title", "code", "article_number", "short_description", "description",
      ...flags.map(([field]) => field)]
      .map((field) => [field, text(product?.[field]) || (flags.some(([flag]) => flag === field) ? "0" : "")]),
  ));
  const [files, setFiles] = useState<File[]>([]);
  const endpoints = hierarchyPaths(values, false);
  const images = Array.isArray(product?.images) ? product.images as ProductRow[] : [];
  const setValue = (field: string, value: string) => setValues((previous) => ({ ...previous, [field]: value }));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(""); setSuccess("");
    const id = text(product?.id ?? product?.product_id);
    if (!values.title?.trim() || !values.short_description?.trim() || !values.user_id || !values.category ||
        !["0", "1"].includes(values.status)) {
      setError("Enter seller, product title, category, specifications and status (Public or Draft)."); return;
    }
    if (!id && !files.length) { setError("Choose at least one product image."); return; }
    if (files.length > 10 || files.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size < 12 || file.size > 5 * 1024 * 1024)) {
      setError("Choose up to 10 JPEG, PNG or WebP images, maximum 5 MB each."); return;
    }
    const numeric = new Set(["user_id", "category", "sub_category", "item_category_id", "item_subcategory_id", "item_id", "keyword_id",
      "status", "is_gold", "is_featured", "is_recommended", "best_product"]);
    const payload: Record<string, string | number> = {};
    for (const [key, value] of Object.entries(values)) {
      if (!value.trim()) continue;
      payload[key] = numeric.has(key) ? Number(value) : value.trim();
    }
    setBusy(true);
    try {
      let response: Response;
      if (id) {
        response = await fetch(`/admin/product-write?id=${encodeURIComponent(id)}`, {
          method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        const body = new FormData();
        for (const [key, value] of Object.entries(payload)) body.set(key, String(value));
        for (const file of files) body.append("files", file);
        response = await fetch("/admin/product-write", { method: "POST", credentials: "same-origin", body });
      }
      const result: unknown = await response.json().catch(() => null);
      const message = result && typeof result === "object" && "message" in result
        ? String((result as { message: unknown }).message) : `Product request failed (${response.status}).`;
      if (!response.ok) throw Error(message);
      if (id && files.length) {
        const images = new FormData();
        for (const file of files) images.append("files", file);
        const added = await fetch(`/admin/product-write?op=images&id=${encodeURIComponent(id)}`, {
          method: "POST", credentials: "same-origin", body: images,
        });
        if (!added.ok) {
          const details: unknown = await added.json().catch(() => null);
          const reason = details && typeof details === "object" && "message" in details
            ? String((details as {message: unknown}).message) : `HTTP ${added.status}`;
          setError(`Product details saved, but images could not be added: ${reason}`);
          return;
        }
      }
      setSuccess(id ? "Product updated successfully." : "Product created successfully.");
      router.push("/admin/products");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Product save failed.");
    } finally { setBusy(false); }
  }

  return <form className="row g-3" onSubmit={(event) => void submit(event)}>
    {error && <div className="col-12"><div className="alert alert-danger" role="alert">{error}</div></div>}
    {success && <div className="col-12"><div className="alert alert-success" role="status">{success}</div></div>}
    <div className="col-md-8"><div className="card"><div className="card-body p-4">
      <div className="row">
        <div className="col-12 mb-3"><AdminSellerSelect value={values.user_id} onChange={(value) => setValue("user_id", value)} /></div>
        <div className="col-12 mb-3">
          <label className="form-label required" htmlFor="product-title">Product/Service Name</label>
          <input id="product-title" type="text" className="form-control" placeholder="Product Name" value={values.title} onChange={(event) => setValue("title", event.target.value)} required />
        </div>
        {[["code", "Sku"], ["article_number", "Part Number"]].map(([field, label]) => <div className="col-md-6 mb-3" key={field}>
          <label className="form-label" htmlFor={field}>{label}</label>
          <input id={field} type="text" className="form-control" value={values[field]} onChange={(event) => setValue(field, event.target.value)} />
        </div>)}
        <div className="col-12 d-flex flex-wrap gap-3 mb-3">
          {flags.map(([field, label]) => <div key={field} className="form-check">
            <input className="form-check-input" id={field} type="checkbox" checked={values[field] === "1"} onChange={(event) => setValue(field, event.target.checked ? "1" : "0")} />
            <label className="form-check-label" htmlFor={field}>{label}</label>
          </div>)}
        </div>
        <div className="col-md-6 mb-3"><ProductSelect label="Status" entries={formStatuses} emptyLabel="Select here"
          value={values.status} onChange={(value) => setValue("status", value)} required /></div>
        <div className="col-md-6 mb-3"><ProductSelect label="Applications" endpoint="applications"
          value={values.application} onChange={(value) => setValue("application", value)} emptyLabel="Select application" /></div>
        <div className="col-12 mb-3">
          <label className="form-label" htmlFor="short-description">Short Specifications</label>
          <textarea id="short-description" className="form-control" rows={3} placeholder="Short Specifications" value={values.short_description} onChange={(event) => setValue("short_description", event.target.value)} required />
        </div>
        <div className="col-12">
          <label className="form-label" htmlFor="long-description">Long Specifications</label>
          <textarea id="long-description" className="form-control" rows={6} value={values.description} onChange={(event) => setValue("description", event.target.value)} />
        </div>
      </div>
    </div></div></div>
    <div className="col-md-4"><div className="card"><div className="card-body p-4">
      {hierarchyFields.map(([field, label], index) => <div className="mb-3" key={field}>
        {field === "item_id" && <div className="mb-3">
          <ProductSelect label="Keyword" endpoint={values.item_subcategory_id ? `keywords/by-subcategory/${encodeURIComponent(values.item_subcategory_id)}` : ""}
            value={values.keyword_id} onChange={(value) => setValue("keyword_id", value)} emptyLabel="Select Keyword" />
        </div>}
        <ProductSelect label={field === "item_id" ? "Items" : label} endpoint={endpoints[index]} value={values[field]}
          emptyLabel={`Select ${label}`} required={index < 2} onChange={(value) => setValues((previous) => ({
            ...changeHierarchy(previous, index, value),
            ...(index < 4 ? { keyword_id: "" } : {}),
          }))} />
      </div>)}
      <label className="form-label required d-block" htmlFor="product-files">Product Images</label>
      <input className="form-control" id="product-files" type="file" accept="image/png,image/jpeg,image/webp" multiple
        onChange={(event) => setFiles(Array.from(event.target.files ?? []))} />
      {files.length > 0 && <ul className="small mt-2 ps-3 mb-0">{files.map((file, index) =>
        <li key={`${file.name}-${index}`}>{file.name}</li>)}</ul>}
      {images.length > 0 && <div className="d-flex flex-wrap gap-2 mt-3">
        {images.map((image, index) => <ProductImage key={text(image.id) || index} file={image.file} size={80} />)}
      </div>}
    </div></div></div>
    <div className="col-12 text-end mt-2"><button type="submit" className="btn btn-sm btn-primary px-4 mt-3" disabled={busy}>
      {busy ? "Saving…" : product ? "Update" : "Save"}
    </button></div>
  </form>;
}

export default function AdminProductForm({ productId }: { productId?: string }) {
  const [result, setResult] = useState<{ id: string; product?: ProductRow; failed?: boolean }>();
  const title = productId ? "Edit Product" : "Add Product";
  useEffect(() => {
    if (!productId) return;
    const id = productId;
    const controller = new AbortController();
    apiFetch<ProductRow>(`products/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then((product) => {
        if (!product || !("id" in product)) throw new Error("Invalid product response");
        if (!controller.signal.aborted) setResult({ id, product });
      })
      .catch(() => { if (!controller.signal.aborted) setResult({ id, failed: true }); });
    return () => controller.abort();
  }, [productId]);

  const current = result?.id === productId ? result : undefined;
  return <div className={styles.master}>
    <div className="d-flex justify-content-between align-items-center flex-wrap mb-2">
      <nav aria-label="breadcrumb" className="page-breadcrumb mb-3">
        <ol className="breadcrumb mb-0">
          <li className="breadcrumb-item"><Link href="/admin">Home</Link></li>
          <li className="breadcrumb-item"><Link href="/admin/products">Products</Link></li>
          <li className="breadcrumb-item active" aria-current="page">{title}</li>
        </ol>
      </nav>
      <Link href="/admin/products" className="btn btn-primary mb-2">Back</Link>
    </div>
    {productId && current?.failed ? <p className="alert alert-danger" role="alert">Product could not be loaded.</p> :
      productId && !current ? <p role="status">Loading product...</p> :
        <Fields key={productId ?? "new"} product={current?.product} />}
  </div>;
}
