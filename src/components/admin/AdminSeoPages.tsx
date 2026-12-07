"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import CreatableSelect from "react-select/creatable";
import { apiFetch } from "@/lib/api";
import { assetUrl } from "@/lib/asset";
import { leadText, type LeadListResult, type LeadRecord } from "@/lib/adminEnquiries";
import DashboardTable, { type DashboardColumn } from "./DashboardTable";
import ReportsBreadcrumb from "./ReportsBreadcrumb";
import styles from "./catalog-master.module.css";

type Keyword = { label: string; value: string };

function Keywords({ value, onChange }: { value: readonly Keyword[]; onChange: (values: readonly Keyword[]) => void }) {
  const id = useId();
  const [input, setInput] = useState("");
  const add = (text: string) => {
    const values = text.split(",").map((word) => word.trim()).filter(Boolean);
    onChange([...new Set([...value.map((item) => item.value), ...values])].map((word) => ({ label: word, value: word })));
    setInput("");
  };
  return <>
    <label htmlFor={id} className="form-label">Meta Keywords</label>
    <CreatableSelect<Keyword, true> inputId={id} instanceId={id} isMulti value={value} inputValue={input} menuIsOpen={false}
      onInputChange={(text, meta) => { if (meta.action === "input-change") setInput(text); }}
      onChange={onChange} components={{ DropdownIndicator: null, IndicatorSeparator: null }}
      placeholder="Type keyword and add comma"
      onKeyDown={(event) => {
        if (event.key === "," || (event.key === "Enter" && input.trim())) {
          event.preventDefault(); add(input);
        }
      }} />
    <small><strong>Note:</strong> Separate keywords with commas, or press Enter.</small>
    <input type="hidden" name="meta_keywords" value={[...new Set([...value.map((v) => v.value), ...input.split(",").map((v) => v.trim()).filter(Boolean)])].join(",")} />
  </>;
}

function SeoImage({ value, size, preview }: { value: unknown; size: number; preview?: string }) {
  const raw = leadText(value).replace(/^\/+/, "");
  const src = preview || (/^upload\/seo\/si190-[a-f0-9]{32}\.(png|jpg|jpeg|webp)$/.test(raw) ? `/${raw}` : assetUrl(raw));
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} width={size} height={size} className={styles.image} alt="" loading="lazy"
      onError={(event) => { if (!event.currentTarget.src.endsWith("/default.png")) event.currentTarget.src = "/default.png"; }} />
  );
}

function SeoForm({ row, reset, onSaved }: { row?: LeadRecord; reset: () => void; onSaved: (message: string) => void }) {
  const [preview, setPreview] = useState("");
  const [fileError, setFileError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [keywords, setKeywords] = useState<readonly Keyword[]>(() =>
    [...new Set(leadText(row?.meta_keywords).split(",").map((word) => word.trim()).filter(Boolean))]
      .map((word) => ({ label: word, value: word })));
  const imageUrl = useRef("");
  useEffect(() => () => { if (imageUrl.current) URL.revokeObjectURL(imageUrl.current); }, []);
  const id = leadText(row?.id);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || fileError) return;
    if (row && !/^[1-9]\d*$/.test(id)) { setError("Invalid SEO record ID."); return; }
    const formData = new FormData(event.currentTarget);
    const file = formData.get("meta_image");
    if (!(file instanceof File) || file.size === 0) formData.delete("meta_image");
    if (!String(formData.get("title") || "").trim()) { setError("Title is required."); return; }
    if (!row && !String(formData.get("slug") || "").trim()) { setError("Slug is required."); return; }
    const url = new URL("/admin/content-write", location.origin);
    url.searchParams.set("kind", "seo");
    url.searchParams.set("op", row ? "update" : "create");
    if (row) url.searchParams.set("id", id);
    setSaving(true); setError("");
    try {
      const response = await fetch(url.toString(), { method: row ? "PUT" : "POST", body: formData, cache: "no-store" });
      const body = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(body.message || `SEO save failed (${response.status}).`);
      onSaved(body.message || (row ? "SEO page updated." : "SEO page created."));
    } catch (failure) { setError(failure instanceof Error ? failure.message : "SEO page could not be saved."); }
    finally { setSaving(false); }
  }

  return <form onSubmit={save}>
    <h2 className="h5 mb-3">{row ? "Edit Seo Pages" : "Add Seo Pages"}</h2>
    <div className="mb-3">
      <label htmlFor="seo-title" className="form-label required">Title</label>
      <input id="seo-title" name="title" className="form-control" placeholder="Title" defaultValue={leadText(row?.title)} maxLength={255} required />
    </div>
    {!row && <div className="mb-3">
      <label htmlFor="seo-slug" className="form-label required">Slug</label>
      <input id="seo-slug" name="slug" className="form-control" placeholder="Slug" maxLength={255} required />
    </div>}
    <div className="mb-3">
      <label htmlFor="seo-meta-title" className="form-label">Meta Title</label>
      <input id="seo-meta-title" name="meta_title" className="form-control" placeholder="Meta Title" defaultValue={leadText(row?.meta_title)} />
    </div>
    <div className="mb-3"><Keywords value={keywords} onChange={setKeywords} /></div>
    <div className="mb-3">
      <label htmlFor="seo-description" className="form-label">Description</label>
      <textarea id="seo-description" name="meta_description" className="form-control" placeholder="Description" defaultValue={leadText(row?.meta_description)} />
    </div>
    <div className="mb-3">
      <label htmlFor="seo-file" className="form-label">Meta Image</label>
      <input id="seo-file" name="meta_image" type="file" className={`form-control${fileError ? " is-invalid" : ""}`}
        accept="image/jpeg,image/png,image/webp" onChange={(event) => {
          if (imageUrl.current) URL.revokeObjectURL(imageUrl.current);
          imageUrl.current = "";
          const file = event.target.files?.[0];
          const invalid = file && (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 2 * 1024 * 1024);
          setFileError(invalid ? "Choose a JPG, PNG or WebP image up to 2 MB." : "");
          if (invalid) event.target.value = "";
          if (file && !invalid) imageUrl.current = URL.createObjectURL(file);
          setPreview(imageUrl.current);
        }} />
      {fileError && <div className="invalid-feedback">{fileError}</div>}
      {(preview || row?.meta_image) ? <div className="mt-3"><SeoImage value={row?.meta_image} preview={preview} size={150} /></div> : null}
    </div>
    {error && <p role="alert" className="text-danger">{error}</p>}
    <div className="d-flex justify-content-between">
      <button type="button" className="btn btn-secondary btn-sm" onClick={reset} disabled={saving}>{row ? "Cancel" : "Reset"}</button>
      <button type="submit" className="btn btn-primary btn-sm" disabled={saving || Boolean(fileError)}>{saving ? "Saving…" : row ? "Update" : "Save"}</button>
    </div>
  </form>;
}

const metadataColumns = [
  ["title", "Title"], ["slug", "Slug"], ["meta_title", "Meta Title"], ["meta_keywords", "Meta Keywords"],
] as const;

export default function AdminSeoPages() {
  const [form, setForm] = useState<{ key: number; row?: LeadRecord; pending?: boolean; error?: string }>({ key: 0 });
  const [total, setTotal] = useState(0);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const detailRequest = useRef<AbortController | undefined>(undefined);
  const formPanel = useRef<HTMLDivElement>(null);
  useEffect(() => () => detailRequest.current?.abort(), []);

  const load = useCallback(async (query: URLSearchParams, signal: AbortSignal) => {
    const result = await apiFetch<LeadListResult>(`seo_pages/server-side?${query}`, { signal });
    if (!Array.isArray(result?.data) || !Number.isFinite(result.totalRecords) || !Number.isFinite(result.filteredRecords)) {
      throw new Error("SEO pages could not be loaded.");
    }
    if (!signal.aborted) setTotal(result.totalRecords);
    return result;
  }, []);

  function reset() {
    detailRequest.current?.abort();
    setForm((previous) => ({ key: previous.key + 1 }));
  }

  function edit(row: LeadRecord) {
    const id = leadText(row.id);
    if (!/^\d+$/.test(id)) return;
    detailRequest.current?.abort();
    const controller = new AbortController();
    detailRequest.current = controller;
    setForm((previous) => ({ key: previous.key + 1, row, pending: true }));
    formPanel.current?.scrollIntoView({ block: "nearest" });
    apiFetch<LeadRecord>(`seo_pages/${id}`, { signal: controller.signal }).then((detail) => {
      if (!detail || typeof detail !== "object" || Array.isArray(detail)) throw new Error("Invalid SEO detail response.");
      if (!controller.signal.aborted) setForm((previous) => ({ key: previous.key + 1, row: { ...row, ...detail } }));
    }).catch(() => {
      if (!controller.signal.aborted) setForm((previous) => ({ key: previous.key + 1, row, error: "Full SEO details could not be loaded." }));
    });
  }

  function saved(message: string) {
    setNotice(message); setActionError(""); reset(); setRevision((value) => value + 1);
  }

  async function remove(row: LeadRecord) {
    const id = leadText(row.id);
    if (!/^[1-9]\d*$/.test(id) || deletingId) return;
    if (!window.confirm(`Permanently delete SEO page "${leadText(row.title)}"? This cannot be undone.`)) return;
    setDeletingId(id); setActionError(""); setNotice("");
    try {
      const url = new URL("/admin/content-write", location.origin);
      url.searchParams.set("kind", "seo"); url.searchParams.set("op", "delete"); url.searchParams.set("id", id);
      const response = await fetch(url.toString(), { method: "DELETE", cache: "no-store" });
      const data = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(data.message || `Delete failed (${response.status}).`);
      saved(data.message || "SEO page deleted.");
    } catch (failure) { setActionError(failure instanceof Error ? failure.message : "SEO page could not be deleted."); }
    finally { setDeletingId(""); }
  }

  const columns: DashboardColumn[] = [
    { key: "meta_image", label: "Image", sortable: false, render: (row) => <SeoImage value={row.meta_image} size={50} /> },
    ...metadataColumns.map(([key, label]) => ({ key, label, render: (row: LeadRecord) => leadText(row[key]) })),
    { key: "action", label: "Action", sortable: false, render: (row) => <div className="dropdown">
      <button type="button" className="btn btn-sm btn-light" data-bs-toggle="dropdown" aria-expanded="false"
        aria-label={`Actions for ${leadText(row.title) || "SEO page"}`}>
        <i className="bx bx-dots-vertical-rounded" aria-hidden="true" />
      </button>
      <ul className="dropdown-menu">
        <li><button type="button" className="dropdown-item" onClick={() => edit(row)}>
          <i className="bx bx-edit me-2" aria-hidden="true" />Edit
        </button></li>
        <li><button type="button" className="dropdown-item text-danger" disabled={Boolean(deletingId)} onClick={() => void remove(row)}>
          <i className="bx bx-trash me-2" aria-hidden="true" />Delete
        </button></li>
      </ul>
    </div> },
  ];

  return <div className={styles.master}>
    <div className="d-flex flex-wrap align-items-center justify-content-between mb-2">
      <div>
        <h1 className={`mb-1 ${styles.heading}`}>Seo Pages{total > 0 && <span className={`badge ms-2 ${styles.count}`}>{total}</span>}</h1>
        <ReportsBreadcrumb page="Seo Pages" title="Seo Pages List" />
      </div>
      <button type="button" className="btn btn-primary mb-2" onClick={reset}>Add Seo Pages</button>
    </div>
    {notice && <p role="status" className="text-success">{notice}</p>}
    {actionError && <p role="alert" className="text-danger">{actionError}</p>}
    <div className="row g-3">
      <div className="col-md-4" ref={formPanel}>
        <div className="card"><div className="card-body">
          {form.pending ? <p role="status">Loading SEO details...</p> : <>
            {form.error && <p role="alert">{form.error}</p>}
            <SeoForm key={form.key} row={form.row} reset={reset} onSaved={saved} />
          </>}
        </div></div>
      </div>
      <div className="col-md-8">
        <DashboardTable key={revision} title="Seo Pages List" columns={columns} load={load} hideHeading />
      </div>
    </div>
  </div>;
}