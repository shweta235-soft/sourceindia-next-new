"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import TicketReplyDraft from "./TicketReplyDraft";
import { assetUrl } from "@/lib/asset";
import { getTrackedTicket, keepTrackedTicket, type TicketDetails } from "@/lib/publicSupport";
import SupportPortal from "./SupportPortal";
import TrackSupportTicket from "./TrackSupportTicket";

function date(value?: string) {
  if (!value) return "";
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed.toLocaleString() : "";
}

function replyText(value: string) {
  const template = document.createElement("template");
  template.innerHTML = value.replace(/<br\s*\/?\s*>/gi, "\n").replace(/<\/(?:p|div|li|h[1-6])>/gi, "$&\n");
  template.content.querySelectorAll("script, style, noscript").forEach((node) => node.remove());
  return template.content.textContent?.trim() ?? "";
}

function Reply({ entry, ticket }: { entry: TicketDetails["replies"][number]; ticket: TicketDetails }) {
  const [message, setMessage] = useState("");
  const [privateAttachmentUrl, setPrivateAttachmentUrl] = useState("");
  const [attachmentError, setAttachmentError] = useState("");
  useEffect(() => { setMessage(replyText(entry.message)); }, [entry.message]);
  const privateAttachment = /^b123_[a-f0-9]{32}\.(?:pdf|jpg|jpeg|png|csv|txt|xls|xlsx)$/i.test(entry.attachment);
  useEffect(() => {
    if (!privateAttachment || !entry.attachment || !ticket.attachmentEmail || !ticket.id || !ticket.number) return;
    const controller = new AbortController();
    let objectUrl = "";
    setAttachmentError("");
    void fetch(`/v2/api/tickets/attachments/${encodeURIComponent(ticket.id)}/${encodeURIComponent(entry.attachment)}`, {
      headers: { "X-Ticket-Email": ticket.attachmentEmail, "X-Ticket-Number": ticket.number },
      cache: "no-store",
      signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error("Attachment could not be loaded.");
      objectUrl = URL.createObjectURL(await response.blob());
      setPrivateAttachmentUrl(objectUrl);
    }).catch(() => {
      if (!controller.signal.aborted) setAttachmentError("Attachment could not be loaded.");
    });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setPrivateAttachmentUrl("");
    };
  }, [entry.attachment, privateAttachment, ticket.attachmentEmail, ticket.id, ticket.number]);
  const attachment = entry.attachment && !privateAttachment
    ? assetUrl(`upload/tickets/${encodeURIComponent(entry.attachment)}`, "")
    : privateAttachmentUrl;
  return <div className="card mb-4">
    <div className="card-body d-flex flex-wrap justify-content-between align-items-start gap-4">
      <div className="flex-grow-1 text-break">
        <div className="mb-1 text-secondary">
          <p>{entry.name} {entry.sender && <strong className="badge bg-primary me-2 py-1 small">{entry.sender}</strong>}</p>
          {entry.date && <p>replied on {date(entry.date)}</p>}
        </div>
        <div className="mb-2" style={{ whiteSpace: "pre-wrap" }}>{message}</div>
      </div>
      {attachment && (/\.(jpe?g|png)$/i.test(entry.attachment)
        ? <a href={attachment} target="_blank" rel="noopener noreferrer" className="d-inline-block border p-2 rounded-1 shadow-sm">
          <img src={attachment} alt="Attachment" className="img-fluid" loading="lazy" decoding="async" referrerPolicy="no-referrer" style={{ maxWidth: 150, maxHeight: 100 }} />
          <p className="mt-2 mb-0"><small>{entry.attachment}</small></p>
        </a>
        : <a href={attachment} target="_blank" rel="noopener noreferrer" className="btn btn-outline-dark">
          <i className="bx bx-file pe-1" aria-hidden="true" />View Attachment
        </a>)}
      {privateAttachment && !attachment && !attachmentError && <span className="text-secondary small">Loading attachment…</span>}
      {attachmentError && <span className="text-danger small" role="status">{attachmentError}</span>}
    </div>
  </div>;
}

function Ticket({ ticket, onTracked }: { ticket: TicketDetails; onTracked: (ticket: TicketDetails) => void }) {
  async function refreshTicket() {
    const response = await fetch("/api/support/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ number: ticket.number, email: ticket.email }),
    });
    const body = await response.json().catch(() => null) as TicketDetails | { message?: string } | null;
    if (!response.ok || !body || !("replies" in body)) {
      throw new Error(body && "message" in body ? body.message || "Ticket refresh failed." : "Ticket refresh failed.");
    }
    keepTrackedTicket(body);
    onTracked(body);
  }
  const fields: [string, ReactNode][] = [
    ["Date Created", date(ticket.created)], ["Ticket ID #", ticket.number], ["Title", ticket.title],
    ["Category", <span className="badge bg-info">{ticket.category || "N/A"}</span>],
    ["Email", ticket.email], ["Name", ticket.name], ["Phone", ticket.phone],
    ["Last Reply", date(ticket.replies.at(-1)?.date) || "No replies yet"],
  ];

  return <SupportPortal title={ticket.id ? `${ticket.title} - ${ticket.id}` : ticket.title} subtitle={ticket.number}>
    <div className="row g-3">
      <div className="col-lg-4">
        <div className="card"><div className="card-body">
          <h2 className="h5 headinginfo">Ticket Information</h2>
          <dl className="border-bottom mb-3 pb-3 mt-3">
            {fields.map(([label, value]) => <div className="d-flex justify-content-between align-items-start gap-2 mb-2" key={label}>
              <dt className="fw-normal text-secondary">{label}</dt><dd className="mb-0 text-end text-break">{value || "—"}</dd>
            </div>)}
          </dl>
          {ticket.previous.length > 0 && <>
            <h3 className="h5">My Previous Tickets</h3>
            <ul className="mb-3">
              {ticket.previous.map((item) => <li key={item.number}>
                <Link href={`/ticket/view/${encodeURIComponent(item.number)}`}>{item.number}</Link>
              </li>)}
            </ul>
          </>}
          <Link href="/get-support/trackticket" className="btn btn-secondary btn-sm">Back</Link>
        </div></div>
      </div>
      <div className="col-lg-8">
        <TicketReplyDraft ticketNumber={ticket.number} replyToken={ticket.replyToken} onPosted={refreshTicket} />
        <h2 className="h5 headinginfo text-dark mb-3">Conversation</h2>
        <div className="conversationSection">
          {ticket.replies.length ? [...ticket.replies].reverse().map((entry, i) => <Reply key={entry.id || i} entry={entry} ticket={ticket} />)
            : <p className="text-muted">No replies yet.</p>}
        </div>
      </div>
    </div>
  </SupportPortal>;
}

export default function SupportTicketDetails({ number }: { number: string }) {
  const [ticket, setTicket] = useState<TicketDetails>();
  useEffect(() => { setTicket(getTrackedTicket(number)); }, [number]);
  return ticket && ticket.number.toUpperCase() === number.toUpperCase() ? <Ticket ticket={ticket} onTracked={setTicket} />
    : <SupportPortal><TrackSupportTicket initialNumber={number} onTracked={setTicket} /></SupportPortal>;
}
