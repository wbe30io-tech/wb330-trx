"use client";

import { useState, useRef, type FormEvent } from "react";
import { Check, CircleHelp, Clock3, Clipboard, Minus, Plus, ShieldCheck, Zap, Calculator, X } from "lucide-react";
import { formatTRX, count, priceFor, validWallet, PACKS, sampleWallet, sampleRecipients, shortAddress, type Draft, type Pack, type Settings } from "@/lib/rentals";
import { Modal, TrxIcon } from "./shared";

const descriptions: Record<Pack, string> = {
  65000: "Recipient holds USDT",
  131000: "Recipient has no USDT",
};
export const emptyDraft: Draft = { wallet: "", recipient: "", pack: 65000, quantity: 1 };

function Guide({ draft, onClose, apply }: {
  draft: Draft; onClose: () => void; apply: (pack: Pack, recipient: string) => void;
}) {
  const [pack, setPack] = useState<Pack>(draft.pack);
  const [recipient, setRecipient] = useState(draft.recipient);
  const [error, setError] = useState("");
  async function choose(event: FormEvent) {
    event.preventDefault();
    const value = recipient.trim();
    if (value && !await validWallet(value)) return setError("Enter a valid TRON recipient address or leave it blank.");
    if (value && value === draft.wallet.trim()) return setError("Enter a different address from your sending wallet.");
    apply(pack, value);
  }
  return (
    <Modal title="Estimate your energy" onClose={onClose}>
      <p className="description">For this sandbox estimate, choose the USDT balance of the wallet you plan to pay. A live transfer may use a different amount of energy.</p>
      <form className="stack" onSubmit={choose}>
        <div>
          <div className="spread label-row">
            <label htmlFor="recipient">USDT recipient <span className="muted">(optional)</span></label>
            <button type="button" className="text-link" onClick={() => { setRecipient(sampleRecipients[pack]); setError(""); }}>Use sample</button>
          </div>
          <input id="recipient" spellCheck={false} maxLength={64} placeholder="Recipient’s TRON address"
            value={recipient} onChange={e => { setRecipient(e.target.value); setError(""); }} />
          {error && <p role="alert" className="error">{error}</p>}
        </div>
        <div className="choice-list">
          {PACKS.map(size => (
            <button type="button" key={size} aria-pressed={size === pack} className="choice spread"
              onClick={() => {
                if (recipient === sampleRecipients[pack]) setRecipient(sampleRecipients[size]);
                setPack(size);
              }}>
              <span>{descriptions[size]}</span><b>{count(size)}</b>
            </button>
          ))}
        </div>
        <p className="note">The recipient is for comparison only. Energy goes to the wallet sending USDT. Bandwidth is separate.</p>
        <button className="primary">Use {count(pack)} energy</button>
      </form>
    </Modal>
  );
}

type RentalProps = {
  settings: Settings; draft: Draft; setDraft: (draft: Draft) => void;
  submit: (draft: Draft) => Promise<void>; busy: boolean; ready: boolean; problem: string; refresh: () => void;
};

export function Rental({ settings, draft, setDraft, submit, busy, ready, problem, refresh }: RentalProps) {
  const [guide, setGuide] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const rent = priceFor(settings, draft.pack) * draft.quantity;
  function setWallet(wallet: string) {
    setError("");
    setDraft({ ...draft, wallet });
  }
  async function paste() {
    try {
      setWallet((await navigator.clipboard.readText()).trim().slice(0, 80));
      input.current?.focus();
    } catch {
      setError("Paste your address directly into the field.");
      input.current?.focus();
    }
  }
  async function review(event: FormEvent) {
    event.preventDefault();
    const wallet = draft.wallet.trim();
    if (!wallet || !await validWallet(wallet)) {
      setError(wallet ? "Check the TRON address and its checksum." : "Enter your sending address or choose Use sample.");
      input.current?.focus();
      return;
    }
    if (wallet === draft.recipient) {
      setError("The sending wallet and USDT recipient must be different.");
      return;
    }
    setError("");
    await submit({ ...draft, wallet });
  }
  function pick(pack: Pack) {
    setDraft({ ...draft, pack, recipient: pack === draft.pack ? draft.recipient : "" });
  }
  return (
    <>
      <form className="rental panel" onSubmit={review} aria-labelledby="rental-heading">
        <div className="spread rental-head">
          <h2 id="rental-heading">Rent energy</h2>
          <span className="duration"><Clock3 />1 hour</span>
        </div>
        <div className="wallet-field">
          <div className="spread label-row">
            <label htmlFor="sender">Your TRON address</label>
            <button type="button" className="text-link" onClick={() => setWallet(sampleWallet)}>Use sample</button>
          </div>
          <div className="input-wrap">
            <input ref={input} id="sender" value={draft.wallet} autoComplete="off" spellCheck={false}
              className={draft.wallet ? "filled" : ""} maxLength={80} aria-invalid={Boolean(error)}
              aria-describedby="wallet-hint" placeholder="Enter address starting with T"
              onChange={e => setWallet(e.target.value)} />
            {draft.wallet ? <button type="button" className="icon-button" aria-label="Clear address"
              onClick={() => { setWallet(""); input.current?.focus(); }}><X /></button> :
              <button type="button" className="icon-button" aria-label="Paste address" title="Paste address" onClick={paste}><Clipboard /></button>}
          </div>
          <p id="wallet-hint" className={error ? "error" : "hint"} aria-live="polite">
            {error || (draft.wallet === sampleWallet ? "Sample wallet selected for this simulation." : "Use the wallet you’ll send USDT from.")}
          </p>
        </div>
        <div>
          <div className="spread label-row">
            <span id="amount-label">Energy amount</span>
            <button className="text-link" type="button" onClick={() => setGuide(true)}><CircleHelp />Help me choose</button>
          </div>
          <div className="pack-grid" role="group" aria-labelledby="amount-label">
            {PACKS.map(size => (
              <button type="button" className="pack" key={size} aria-pressed={draft.pack === size} onClick={() => pick(size)}>
                <span className="pack-value"><Zap fill="currentColor" />{count(size)}</span>
                <span className="pack-label">{descriptions[size]}</span>
                <span className="checkmark">{draft.pack === size && <Check strokeWidth={3.5} />}</span>
              </button>
            ))}
          </div>
          {draft.recipient && <button type="button" className="recipient-summary" onClick={() => setGuide(true)}>
            <Calculator />USDT recipient {shortAddress(draft.recipient)}
          </button>}
        </div>
        <div className="spread quantity">
          <span>Quantity</span>
          <div className="stepper">
            <button type="button" disabled={draft.quantity <= 1} aria-label="Decrease quantity"
              onClick={() => setDraft({ ...draft, quantity: draft.quantity - 1 })}><Minus /></button>
            <output aria-label="Quantity">{draft.quantity}</output>
            <button type="button" disabled={draft.quantity >= 10} aria-label="Increase quantity"
              onClick={() => setDraft({ ...draft, quantity: draft.quantity + 1 })}><Plus /></button>
          </div>
        </div>
        <div className="rental-total" aria-live="polite">
          <div className="spread"><span>Total energy</span><b>{count(draft.quantity * draft.pack)}</b></div>
          <div className="spread pay-line"><span>You pay</span><strong><TrxIcon />{ready ? formatTRX(rent) : "–"} TRX</strong></div>
        </div>
        {problem && <div className="error" role="alert">{problem} <button type="button" className="text-link" onClick={refresh}>Retry</button></div>}
        <button className="primary" type="submit" disabled={busy || !ready || Boolean(settings.paused)}>
          <Zap fill="currentColor" />{settings.paused ? "Rentals paused" : busy ? "Preparing order…" : "Review order"}
        </button>
        <div className="form-note"><ShieldCheck />Sandbox only. No real TRX will be sent.</div>
      </form>
      {guide && <Guide draft={draft} onClose={() => setGuide(false)}
        apply={(pack, recipient) => { setDraft({ ...draft, pack, recipient }); setGuide(false); setError(""); }} />}
    </>
  );
}
