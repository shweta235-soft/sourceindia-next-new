"use client";

/** Visible error/success feedback without claiming a write succeeded before server acceptance. */
export default function AdminStatusToast({ success, error }: { success?: string; error?: string }) {
  const message = error || success;
  if (!message) return null;
  return <div className="position-fixed top-0 end-0 p-3" style={{ zIndex: 1100, maxWidth: 440 }}>
    <div role={error ? "alert" : "status"} className={`toast show border-0 text-bg-${error ? "danger" : "success"}`} aria-live={error ? "assertive" : "polite"}>
      <div className="toast-body">{message}</div>
    </div>
  </div>;
}
