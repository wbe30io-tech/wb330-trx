"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy, X } from "lucide-react";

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

// TRON media kit geometry, https://tron.network/resources/
export function TronMark() {
  return <svg viewBox="26 20 356 366" fill="currentColor" stroke="none" aria-hidden="true" focusable="false">
    <path d="M281.47,79.08L51.81,46.8l128.27,317.5,176.81-226.3-75.42-58.92ZM314.13,133.86l-74.64,15.97,38.82-43.95,35.81,27.98ZM254.05,98.51l-47.91,54.24-95.16-74.34,143.07,20.11ZM177.86,297.25L96.79,96.58l98.47,76.93-17.39,123.74ZM200.7,300.45l17.21-122.43,94.19-20.15-111.39,142.58Z" />
  </svg>;
}

export function TrxIcon() {
  return <span className="trx-icon" aria-hidden="true"><TronMark /></span>;
}
