"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type ClassicEditor from "@ckeditor/ckeditor5-build-classic";
import { lifecycleFetch } from "@/lib/lifecycleFetch";

/** Owner-authenticated guest reply composer for a ticket that was just tracked. */
export default function TicketReplyDraft({ ticketNumber, replyToken, onPosted }: {
  ticketNumber: string; replyToken?: string; onPosted: () => Promise<void>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  type EditorWithModel = ClassicEditor & {
    model: { document: { on: (event: "change:data", callback: () => void) => void } };
  };
  const editor = useRef<EditorWithModel | null>(null);
  const [html, setHtml] = useState("");
  const [plain, setPlain] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!host.current) return;
    const root = document.createElement("div");
    host.current.appendChild(root);
    let cancelled = false;
    let instance: EditorWithModel | null = null;

    // The installed CKEditor declaration requires `label` and does not list
    // `toolbar`. Passing a named object permits the runtime toolbar setting
    // without an unsafe type assertion or excess-property check.
    const editorConfig = {
      initialData: "",
      label: "Message",
      toolbar: ["heading", "|", "bold", "italic", "link", "bulletedList", "numberedList", "|", "undo", "redo"],
    };

    void import("@ckeditor/ckeditor5-build-classic")
      .then(({ default: Editor }) => Editor.create(root, editorConfig))
      .then((created) => {
        if (cancelled) { void created.destroy(); return; }
        const typedEditor = created as EditorWithModel;
        instance = typedEditor;
        editor.current = typedEditor;
        typedEditor.model.document.on("change:data", () => {
          const value = created.getData();
          setHtml(value);
          const node = document.createElement("div");
          node.innerHTML = value;
          setPlain(node.textContent?.trim() ?? "");
        });
        setStatus("ready");
      })
      .catch(() => { if (!cancelled) setStatus("fallback"); });

    return () => {
      cancelled = true;
      editor.current = null;
      if (instance) void instance.destroy().catch(() => {});
      else root.remove();
    };
  }, []);

  const clear = () => {
    editor.current?.setData("");
    setHtml("");
    setPlain("");
    setFile(null);
    if (input.current) input.current.value = "";
  };

  async function postReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (posting || !replyToken || (!plain.trim() && !file)) return;
    setPosting(true);
    setError("");
    setNotice("");
    try {
      const fields = { id: ticketNumber, token: replyToken, message: html.trim() || plain.trim() };
      const payload: FormData | string = file
        ? (() => {
            const form = new FormData();
            for (const [key, value] of Object.entries(fields)) form.append(key, value);
            form.append("type", ["jpg", "jpeg", "png"].includes(file.name.split(".").pop()?.toLowerCase() || "") ? "image" : "file");
            form.append("attachment", file);
            return form;
          })()
        : JSON.stringify({ ...fields, type: "reply" });
      const response = await lifecycleFetch("/v2/api/tickets/store-support-ticket-reply", {
        method: "POST",
        headers: payload instanceof FormData ? undefined : { "Content-Type": "application/json" },
        body: payload,
        cache: "no-store",
      });
      const result = await response.json().catch(() => null) as { message?: string } | null;
      if (!response.ok) throw new Error(result?.message || `Reply failed (HTTP ${response.status}).`);
      await onPosted();
      clear();
      setNotice(result?.message || "Reply posted successfully.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Reply could not be posted.");
    } finally {
      setPosting(false);
    }
  }

  return <div className="card mb-4"><div className="card-body">
    <h2 className="h5 headinginfo mb-3">Add Reply</h2>
    <form onSubmit={postReply}>
      <div className="mb-3">
        <label className="form-label" htmlFor="ticket-reply-editor">Message</label>
        <div id="ticket-reply-editor" ref={host} role="group" aria-label="Rich text reply editor" aria-busy={status === "loading"} />
        {status === "loading" && <p className="small text-secondary mt-2" role="status">Loading editor...</p>}
        {status === "fallback" && <textarea className="form-control" rows={6} aria-label="Reply message" value={plain}
          onChange={(event) => { setPlain(event.target.value); setHtml(event.target.value); }} />}
      </div>
      <div className="mb-3">
        <label className="form-label" htmlFor="ticket-reply-attachment">Attachment</label>
        <input ref={input} id="ticket-reply-attachment" type="file" className="form-control"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        {file && <p className="text-secondary small mt-2 mb-0">Selected: {file.name} ({Math.ceil(file.size / 1024)} KB)</p>}
      </div>
      <div className="d-flex flex-wrap gap-2 align-items-center">
        <button type="submit" className="btn btn-primary" disabled={posting || !replyToken || (!plain.trim() && !file)}>
          {posting ? "Posting…" : "Post"}
        </button>
        <button type="button" className="btn btn-outline-secondary" disabled={!html && !file} onClick={clear}>Clear draft</button>
      </div>
      {!replyToken && <p className="text-secondary small mt-3 mb-0" role="status">Track this ticket with its email and number to enable replies.</p>}
      {error && <p className="alert alert-danger mt-3 mb-0" role="alert">{error}</p>}
      {notice && <p className="alert alert-success mt-3 mb-0" role="status">{notice}</p>}
    </form>
  </div></div>;
}
