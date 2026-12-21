"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { displayText } from "@/lib/userDashboard";
import { lifecycleFetch } from "@/lib/lifecycleFetch";
import SupportPortal from "./SupportPortal";

type Step = "email" | "otp" | "ticket" | "done";
type TicketResponse = {
  success?: boolean | number;
  message?: string;
  ticket_id?: string | number;
  token?: string;
};

async function ticketPost(path: string, payload: Record<string, string> | FormData): Promise<TicketResponse> {
  const multipart = payload instanceof FormData;
  const response = await lifecycleFetch(`/v2/api/tickets/${path}`, {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: multipart ? undefined : { "Content-Type": "application/json" },
    body: multipart ? payload : JSON.stringify(payload),
  });
  const result: unknown = await response.json().catch(() => null);
  const data = result && typeof result === "object" && !Array.isArray(result)
    ? result as TicketResponse
    : null;
  if (!response.ok || data?.success === false) {
    throw new Error(data?.message || `Ticket request failed (HTTP ${response.status}).`);
  }
  return data ?? {};
}

export default function CreateSupportTicket() {
  const { user } = useAuth();
  const [enteredEmail, setEnteredEmail] = useState<string>();
  const [step, setStep] = useState<Step>("email");
  const [previewOnly, setPreviewOnly] = useState(false);
  const [pendingTicketId, setPendingTicketId] = useState("");
  const [createdTicketId, setCreatedTicketId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const email = enteredEmail ?? displayText(user?.email);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Support request failed.");
    } finally {
      setBusy(false);
    }
  }

  function sendOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    void run(async () => {
      const result = await ticketPost("send-otp", { email: email.trim(), created_by: "Guest" });
      const id = String(result.ticket_id ?? "");
      if (!/^\d+$/.test(id) || Number(id) < 1) throw new Error("OTP response did not include a valid ticket ID.");
      setPendingTicketId(id);
      setPreviewOnly(false);
      setStep("otp");
      setNotice(result.message || "OTP sent. Check your email in Mailpit.");
    });
  }

  function verifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (previewOnly) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const values = new FormData(form);
    const otp = String(values.get("otp") ?? "").trim();
    void run(async () => {
      const result = await ticketPost("verify-otp", { email: email.trim(), otp });
      const verifiedId = String(result.ticket_id ?? "");
      if (!/^\d+$/.test(verifiedId) || verifiedId !== pendingTicketId) {
        throw new Error("Email verification response did not match the pending ticket.");
      }
      setStep("ticket");
      setNotice(result.message || "Email verified.");
    });
  }

  function submitTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (previewOnly) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const values = new FormData(form);
    const fields: Record<string, string> = {
      email: email.trim(),
      ticket_id: pendingTicketId,
      first_name: String(values.get("first_name") ?? "").trim(),
      last_name: String(values.get("last_name") ?? "").trim(),
      phone: String(values.get("phone") ?? "").trim(),
      title: String(values.get("title") ?? "").trim(),
      message: String(values.get("message") ?? "").trim(),
      added_by: "Guest",
    };
    const attachment = values.get("attachment");
    const payload = attachment instanceof File && attachment.size > 0
      ? (() => {
          const multi = new FormData();
          for (const [key, value] of Object.entries(fields)) multi.append(key, value);
          multi.append("attachment", attachment);
          return multi;
        })()
      : fields;
    void run(async () => {
      const result = await ticketPost("store-ticket", payload);
      const number = String(result.ticket_id ?? "");
      if (!/^SOURCE-INDIA-\d{8}-\d{3}$/.test(number)) {
        throw new Error("Ticket was submitted, but the response did not include a valid ticket number.");
      }
      setCreatedTicketId(number);
      setStep("done");
      setNotice(result.message || "Ticket created successfully.");
    });
  }

  return <SupportPortal><div className="card shadow-sm border-0"><div className="card-body p-4">
    {step === "email" && <>
      <h2 className="h5 mb-3">Enter your Email</h2>
      <form onSubmit={sendOtp}>
        <div className="row py-2"><div className="col-md-4 mb-3">
          <label className="form-label" htmlFor="support-email">Email <sup className="text-danger">*</sup></label>
          <input id="support-email" name="email" type="email" className="form-control" placeholder="Enter Email"
            value={email} onChange={(event) => setEnteredEmail(event.target.value)} required maxLength={254} />
        </div></div>
        <div className="mt-3 d-flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary px-4" disabled={busy}>{busy ? "Sending..." : "Send OTP"}</button>
          <Link href="/get-support" className="btn btn-secondary text-decoration-none">Back</Link>
          <button type="button" className="btn btn-link text-decoration-none" onClick={() => { setPreviewOnly(true); setStep("otp"); setNotice("Preview only: OTP was not sent."); setError(""); }}>
            Preview OTP step
          </button>
        </div>
      </form>
    </>}

    {step === "otp" && <>
      <h2 className="h5 mb-3">Verify your Email</h2>
      <p>Enter the 4-digit OTP sent to <strong>{email}</strong>.</p>
      <form onSubmit={verifyOtp}>
        <div className="row"><div className="col-md-4 mb-3">
          <label className="form-label" htmlFor="support-otp">OTP <sup className="text-danger">*</sup></label>
          <input id="support-otp" name="otp" className="form-control" inputMode="numeric" pattern="[0-9]{4}"
            maxLength={4} autoComplete="one-time-code" required />
        </div></div>
        <div className="d-flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary" disabled={busy || previewOnly}>{busy ? "Verifying..." : "Verify OTP"}</button>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { setStep("email"); setPendingTicketId(""); setPreviewOnly(false); setNotice(""); setError(""); }}>Back</button>
          {previewOnly && <button type="button" className="btn btn-link text-decoration-none" onClick={() => setStep("ticket")}>Preview ticket form</button>}
        </div>
      </form>
    </>}

    {step === "ticket" && <>
      <h2 className="h5 mb-3">Create Ticket</h2>
      <form onSubmit={submitTicket}>
        <div className="row">
          <div className="col-md-4 mb-3"><label className="form-label" htmlFor="ticket-first">First Name*</label>
            <input id="ticket-first" name="first_name" className="form-control" autoComplete="given-name" defaultValue={displayText(user?.fname)} maxLength={150} required /></div>
          <div className="col-md-4 mb-3"><label className="form-label" htmlFor="ticket-last">Last Name</label>
            <input id="ticket-last" name="last_name" className="form-control" autoComplete="family-name" defaultValue={displayText(user?.lname)} maxLength={150} /></div>
          <div className="col-md-4 mb-3"><label className="form-label" htmlFor="ticket-phone">Phone Number</label>
            <input id="ticket-phone" name="phone" type="tel" className="form-control" autoComplete="tel" defaultValue={displayText(user?.mobile)} maxLength={40} /></div>
          <div className="col-md-6 mb-3"><label className="form-label" htmlFor="ticket-title">Title*</label>
            <input id="ticket-title" name="title" className="form-control" maxLength={1000} required /></div>
          <div className="col-md-6 mb-3"><label className="form-label" htmlFor="ticket-email">Email*</label>
            <input id="ticket-email" className="form-control" type="email" value={email} readOnly /></div>
          <div className="col-12 mb-3"><label className="form-label" htmlFor="ticket-message">Message*</label>
            <textarea id="ticket-message" name="message" className="form-control" rows={6} maxLength={20000} required /></div>
          <div className="col-12 mb-3"><label className="form-label" htmlFor="ticket-attachment">Attachment</label>
            <input id="ticket-attachment" name="attachment" type="file" className="form-control" /></div>
        </div>
        <div className="d-flex gap-2">
          <button type="submit" className="btn btn-primary" disabled={busy || previewOnly}>{busy ? "Submitting..." : "Submit Ticket"}</button>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setStep("otp")}>Back</button>
        </div>
      </form>
    </>}

    {step === "done" && <div role="status">
      <h2 className="h5">Support ticket created</h2>
      <p>Your ticket number is <strong>{createdTicketId}</strong>.</p>
      <Link className="btn btn-primary text-decoration-none" href="/get-support/trackticket">Track a Ticket</Link>
    </div>}

    {error && <p className="alert alert-danger mt-3 mb-0" role="alert">{error}</p>}
    {notice && step !== "done" && <p className="alert alert-success mt-3 mb-0" role="status">{notice}</p>}
  </div></div></SupportPortal>;
}
