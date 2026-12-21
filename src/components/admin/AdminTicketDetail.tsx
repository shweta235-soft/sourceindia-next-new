"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { leadDate, leadText } from "@/lib/adminEnquiries";
import { getSupportData, type TicketDetail } from "@/lib/adminSupport";
import { assetUrl } from "@/lib/asset";
import { lifecycleFetch } from "@/lib/lifecycleFetch";
import LegalDescriptionEditor from "./LegalDescriptionEditor";
import SupportDialog, { type SupportAction } from "./SupportDialog";

function TicketAttachment({ file, ticketId }: { file: string; ticketId: string }) {
  if (!file || /[/\\]/.test(file) || !/\.(pdf|jpe?g|png|gif|webp)$/i.test(file)) return null;
  const privateFile = /^b123_[a-f0-9]{32}\.(?:pdf|jpg|jpeg|png|csv|txt|xls|xlsx)$/i.test(file);
  const isImage = /\.(jpe?g|png|gif|webp)$/i.test(file);
  return <TicketAttachmentContent file={file} ticketId={ticketId} privateFile={privateFile} isImage={isImage} />;
}

function TicketAttachmentContent({ file, ticketId, privateFile, isImage }: {
  file: string; ticketId: string; privateFile: boolean; isImage: boolean;
}) {
  const [privateUrl, setPrivateUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!privateFile) return;
    const controller = new AbortController();
    let objectUrl = "";
    void fetch(`/admin/ticket-attachment/${encodeURIComponent(ticketId)}/${encodeURIComponent(file)}`, {
      credentials: "same-origin", cache: "no-store", signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error("Attachment could not be loaded.");
      objectUrl = URL.createObjectURL(await response.blob());
      setPrivateUrl(objectUrl);
    }).catch(() => { if (!controller.signal.aborted) setError("Attachment could not be loaded."); });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setPrivateUrl("");
    };
  }, [file, privateFile, ticketId]);
  const href = privateFile ? privateUrl : assetUrl(`upload/tickets/${encodeURIComponent(file)}`, "");
  if (error) return <span className="text-danger small" role="status">{error}</span>;
  if (!href) return <span className="text-secondary small">Loading attachment…</span>;
  return <a href={href} target="_blank" rel="noopener noreferrer"
    className={isImage ? "d-inline-block border p-2 rounded-1 shadow-sm" : "btn btn-outline-dark text-nowrap"}>
    {isImage ? <>
      <img src={href} alt="Attachment" loading="lazy" decoding="async" style={{ maxWidth: 150, maxHeight: 100 }} />
      <p className="mt-2 mb-0"><small>{file}</small></p>
    </> : <><i className="bx bx-file pe-1" aria-hidden="true" />View Attachment</>}
  </a>;
}

export default function AdminTicketDetail({ ticketId }: { ticketId: string }) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ data?: TicketDetail; error?: string }>();
  const [action, setAction] = useState<SupportAction>();
  const [reply, setReply] = useState("");
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const replyFileRef = useRef<HTMLInputElement>(null);
  const [posting, setPosting] = useState(false);
  const [replyError, setReplyError] = useState("");
  const [replyNotice, setReplyNotice] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ id: ticketId });
    void getSupportData<TicketDetail>("detail", params, controller.signal).then((data) => {
      if (!controller.signal.aborted) setState({ data });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setState({ error: error instanceof Error ? error.message : "Ticket could not be loaded." });
    });
    return () => controller.abort();
  }, [ticketId, attempt]);

  async function postReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const plain = reply.replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").trim();
    if (posting || (!plain && !replyFile)) return;
    setPosting(true);
    setReplyError("");
    setReplyNotice("");
    try {
      if (!state?.data?.ticket.ticket_id) throw new Error("Ticket details are not ready yet.");
      const payload: FormData | string = replyFile
        ? (() => {
            const form = new FormData();
            form.append("id", leadText(state.data!.ticket.ticket_id));
            form.append("message", reply.trim());
            form.append("type", ["jpg", "jpeg", "png"].includes(replyFile.name.split(".").pop()?.toLowerCase() || "") ? "image" : "file");
            form.append("attachment", replyFile);
            return form;
          })()
        : JSON.stringify({ id: leadText(state.data.ticket.ticket_id), message: reply.trim(), type: "reply" });
      const response = await lifecycleFetch("/v2/api/tickets/store-support-ticket-reply", {
        method: "POST", headers: payload instanceof FormData ? undefined : { "Content-Type": "application/json" },
        body: payload, cache: "no-store",
      });
      const result = await response.json().catch(() => null) as { message?: string } | null;
      if (!response.ok) throw new Error(result?.message || `Reply failed (HTTP ${response.status}).`);
      setReply("");
      setReplyFile(null);
      if (replyFileRef.current) replyFileRef.current.value = "";
      setReplyNotice(result?.message || "Reply posted successfully.");
      setAttempt((value) => value + 1);
    } catch (cause) {
      setReplyError(cause instanceof Error ? cause.message : "Reply could not be posted.");
    } finally {
      setPosting(false);
    }
  }

  async function changeTicketStatus() {
    if (action !== "Resolve" && action !== "Cancel") return;
    const response = await lifecycleFetch(`/v2/api/tickets/${encodeURIComponent(ticketId)}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: action === "Resolve" ? 2 : 3 }),
      cache: "no-store",
    });
    const result = await response.json().catch(() => null) as { message?: string } | null;
    if (!response.ok) throw new Error(result?.message || `Ticket status update failed (HTTP ${response.status}).`);
    setReplyNotice(result?.message || (action === "Resolve" ? "Ticket resolved successfully." : "Ticket cancelled successfully."));
    setAttempt((value) => value + 1);
  }

  const ticket = state?.data?.ticket;
  return <>
    <nav className="mb-3" aria-label="Breadcrumb">
      <ol className="breadcrumb mb-0">
        <li className="breadcrumb-item"><Link href="/admin">Home</Link></li>
        <li className="breadcrumb-item"><Link href="/admin/tickets">Tickets</Link></li>
        {ticket && <li className="breadcrumb-item active" aria-current="page">{leadText(ticket.ticket_id)}</li>}
      </ol>
    </nav>
    {!state && <p role="status">Loading ticket…</p>}
    {state?.error && <p role="alert">{state.error} <button className="btn btn-link btn-sm" type="button"
      onClick={() => { setState(undefined); setAttempt((value) => value + 1); }}>Retry</button></p>}
    {state?.data && ticket && (() => {
      const { replies, lastReply } = state.data;
      const name = [leadText(ticket.fname), leadText(ticket.lname)].filter(Boolean).join(" ");
      const details = [
        ["Date Created", leadDate(ticket.created_at)], ["Ticket ID #", leadText(ticket.ticket_id)], ["Title", leadText(ticket.title)],
        ["Category", <span className="badge bg-info" key="category">{leadText(ticket.category_name) || "N/A"}</span>],
        ["Email", leadText(ticket.email)], ["Name", name], ["Phone", leadText(ticket.phone)],
        ["Last Reply", leadDate(lastReply.created_at) || "No replies yet"],
      ] as const;
      return <div className="row">
        <div className="col-lg-4">
          <div className="card"><div className="card-body">
            <h5>Ticket Information</h5>
            <dl className="border-bottom mb-3 pb-3 mt-3">
              {details.map(([label, value]) => <div className="d-flex justify-content-between align-items-center gap-2 mb-2" key={label}>
                <dt className="text-secondary fw-normal">{label}</dt><dd className="mb-0 text-dark text-end text-break">{value}</dd>
              </div>)}
            </dl>
            {["0", "1"].includes(leadText(ticket.status)) && <div className="border-bottom pb-3 mb-3">
              <h5>Issue Resolved/Cancel</h5>
              <div className="d-flex gap-2">
                <button className="btn btn-primary" type="button" onClick={() => setAction("Resolve")}>Resolve</button>
                <button className="btn btn-danger" type="button" onClick={() => setAction("Cancel")}>Cancel</button>
              </div>
            </div>}
          </div></div>
        </div>
        <div className="col-lg-8">
          <div className="card mb-4"><div className="card-body">
            <h5 className="mb-3">Add Reply</h5>
            <form onSubmit={postReply}>
              <div className="mb-3"><LegalDescriptionEditor key={attempt} description="" label="Reply message" onChange={setReply} /></div>
              <div className="mb-3"><input ref={replyFileRef} className="form-control" type="file" aria-label="Reply attachment"
                onChange={(event) => setReplyFile(event.target.files?.[0] ?? null)} /></div>
              <button className="btn btn-primary" type="submit" disabled={posting || (!reply.replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").trim() && !replyFile)}>
                {posting ? "Posting…" : "Post"}
              </button>
              {replyError && <p className="alert alert-danger mt-3 mb-0" role="alert">{replyError}</p>}
              {replyNotice && <p className="alert alert-success mt-3 mb-0" role="status">{replyNotice}</p>}
            </form>
          </div></div>
          <h5 className="text-dark mb-3">Conversation</h5>
          {replies.length ? replies.map((reply, index) => <article className="card mb-4" key={leadText(reply.id) || index}>
            <div className="card-body d-flex flex-wrap justify-content-between align-items-center gap-4">
              <div className="text-break">
                <p className="text-secondary">{name} <strong className="badge bg-primary me-2 py-1 small">{leadText(reply.sender_type) || leadText(reply.added_by)}</strong></p>
                <p className="text-secondary">replied on {leadDate(reply.createdAt || reply.created_at)}</p>
                <div className="mb-2" style={{ whiteSpace: "pre-wrap" }}>
                  {leadText(reply.description || reply.reply).replace(/<br\s*\/?\s*>|<\/p\s*>/gi, "\n").replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").trim()}
                </div>
              </div>
              <TicketAttachment file={leadText(reply.attachment)} ticketId={leadText(ticket.tickets_id ?? ticket.id)} />
            </div>
          </article>) : <p className="text-muted">No replies yet.</p>}
        </div>
      </div>;
    })()}
    {action && <SupportDialog action={action} close={() => setAction(undefined)} onConfirm={changeTicketStatus} />}
  </>;
}
