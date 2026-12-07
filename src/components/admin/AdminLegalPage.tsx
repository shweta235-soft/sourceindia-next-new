"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import LegalDescriptionEditor from "./LegalDescriptionEditor";
import legalStyles from "./admin-legal-page.module.css";
import styles from "./catalog-master.module.css";

type PageContent = { title: string; description: string };
type PageResponse = Partial<PageContent> & { data?: Partial<PageContent> };

export default function AdminLegalPage({ pageId, title }: { pageId: 8 | 9; title: string }) {
  const [result, setResult] = useState<{ page?: PageContent; failed?: boolean }>();
  const [attempt, setAttempt] = useState(0);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<PageResponse>(`pages/${pageId}`, { signal: controller.signal }).then((response) => {
      const page = response?.data ?? response;
      if (typeof page?.title !== "string" || typeof page.description !== "string") throw new Error("Invalid page response.");
      if (!controller.signal.aborted) {
        setDraftTitle(page.title); setDraftDescription(page.description);
        setSaveError(""); setNotice("");
        setResult({ page: { title: page.title, description: page.description } });
      }
    }).catch(() => { if (!controller.signal.aborted) setResult({ failed: true }); });
    return () => controller.abort();
  }, [pageId, attempt]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !draftTitle.trim() || !draftDescription.trim()) {
      setSaveError("Title and description are required."); return;
    }
    setSaving(true); setSaveError(""); setNotice("");
    try {
      const url = new URL("/admin/content-write", location.origin);
      url.searchParams.set("kind", "page"); url.searchParams.set("op", "update");
      url.searchParams.set("id", String(pageId));
      const response = await fetch(url.toString(), { method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: draftTitle.trim(), description: draftDescription }), cache: "no-store" });
      const data = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(data.message || `Page update failed (${response.status}).`);
      setNotice(data.message || "Page updated.");
    } catch (failure) { setSaveError(failure instanceof Error ? failure.message : "Page could not be updated."); }
    finally { setSaving(false); }
  }

  return <div className={`p-0 ${styles.master}`}>
    <div className="mb-2">
      <h1 className={`h4 mb-1 ${styles.heading} ${legalStyles.heading}`}>{title}</h1>
      <nav aria-label="Breadcrumb" className="d-none d-sm-block mb-3">
        <ol className={`breadcrumb mb-0 ${legalStyles.breadcrumb}`}>
          <li className="breadcrumb-item"><Link href="/admin">Home</Link></li>
          <li className="breadcrumb-item">Pages</li>
          <li className="breadcrumb-item active" aria-current="page">{title}</li>
        </ol>
      </nav>
    </div>
    <div className="card"><div className="card-body">
      <h5 className="card-title mb-3">Edit {title}</h5>
      {!result ? <p role="status">Loading...</p> : result.failed ? <p role="alert">
        Failed to load page. <button type="button" className="btn btn-sm btn-link" onClick={() => {
          setResult(undefined);
          setAttempt((previous) => previous + 1);
        }}>Retry</button>
      </p> : result.page && <form onSubmit={save}>
        <div className="mb-3">
          <label htmlFor="legal-page-title" className="form-label">Title</label>
          <input id="legal-page-title" className="form-control" value={draftTitle} onChange={(event) => setDraftTitle(event.target.value)} maxLength={255} required placeholder="Title" />
        </div>
        <div className="mb-3">
          <LegalDescriptionEditor description={result.page.description} onChange={setDraftDescription} />
        </div>
        {saveError && <p role="alert" className="text-danger">{saveError}</p>}
        {notice && <p role="status" className="text-success">{notice}</p>}
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Updating…" : "Update"}</button>
      </form>}
    </div></div>
  </div>;
}