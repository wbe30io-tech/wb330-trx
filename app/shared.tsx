"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy, X } from "lucide-react";
import { orderStatus, type Order } from "@/lib/rentals";

export function Modal({ title, onClose, children }: {
  title: string; onClose: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="modal-title" onCancel={onClose}
      onClick={event => { if (event.target === ref.current) onClose(); }}>
      <div className="modal-content">
        <div className="spread modal-head">
          <h2 id="modal-title">{title}</h2>
          <button className="icon-button" aria-label="Close" onClick={onClose}><X /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function CopyText({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setError(false);
      setTimeout(() => setCopied(false), 1700);
    } catch {
      setError(true);
    }
  }
  return (
    <span className="copy-text">
      <span>{value}</span>
      <button className="icon-button" aria-label={copied ? "Copied" : "Copy " + value} onClick={copy}>
        {copied ? <Check color="var(--accent)" /> : <Copy />}
      </button>
      {error && <small>Select the value to copy it manually.</small>}
    </span>
  );
}

export function Status({ order, now }: { order: Order; now: number }) {
  const status = orderStatus(order, now);
  return <span className="status" data-status={status}>{status}</span>;
}

export function TrxIcon() {
  return <span className="trx-icon" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round">
      <path d="M3 4 17 6.8l3.5 3.1L11.2 21 3 4Z M3 4l10.3 7.4L17 6.8M13.3 11.4l7.2-1.5M13.3 11.4 11.2 21"/>
    </svg>
  </span>;
}
