"use client";

import { useState, useRef, type FormEvent } from "react";
import { Check, CircleHelp, Clock3, Clipboard, Minus, Plus, ShieldCheck, Zap, X } from "lucide-react";
import { formatTRX, count, priceFor, validWallet, PACKS, type Draft, type Pack, type Settings } from "@/lib/rentals";
import { Modal, TronMark, TrxIcon } from "./shared";

const descriptions: Record<Pack, string> = {
  65000: "Recipient holds USDT",
  131000: "Recipient has no USDT",
};
export const emptyDraft: Draft = { wallet: "", recipient: "", pack: 65000, quantity: 1 };

function Guide({ draft, onClose, apply }: {
  draft: Draft; onClose: () => void; apply: (pack: Pack) => void;
}) {
  const [pack, setPack] = useState<Pack>(draft.pack);
  return <Modal title="Choose your energy amount" onClose={onClose}>
    <p className="description">Does the receiving address currently hold USDT on TRON?</p>
    <div className="stack">
      <div className="choice-list">
        {PACKS.map(size => <button type="button" key={size} aria-pressed={pack === size} className="choice spread"
          onClick={() => setPack(size)}>
          <span>{size === 65000 ? "Yes, it holds USDT" : "No, its balance is zero"}</span><b>{count(size)}</b>
        </button>)}
      </div>
      <p className="note">These amounts are planning estimates. Check your wallet’s energy estimate before sending USDT. Bandwidth is a separate resource.</p>
      <button className="primary" onClick={() => apply(pack)}>Use {count(pack)} energy</button>
    </div>
  </Modal>;
}

type RentalProps = {
  settings: Settings; draft: Draft; setDraft: (draft: Draft) => void;
  submit: (draft: Draft) => void; onRate: () => void;
};

export function Rental({ settings, draft, setDraft, submit, onRate }: RentalProps) {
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
    if (wallet && !await validWallet(wallet)) {
      setError(crypto.subtle ? "Check your TRON address or leave the field blank." : "Address verification is unavailable here. Leave this field blank.");
      input.current?.focus();
      return;
    }

    setError("");
    submit({ ...draft, wallet });
  }
  function pick(pack: Pack) {
    setDraft({ ...draft, pack, recipient: pack === draft.pack ? draft.recipient : "" });
  }
  return (
    <>
      <form id="calculator" tabIndex={-1} className="rental panel" onSubmit={review} aria-labelledby="rental-heading">
        <div className="spread rental-head">
          <div className="calculator-title"><span className="calculator-mark"><TronMark /></span><h2 id="rental-heading">Energy calculator</h2></div>
          <span className="duration"><Clock3 />1 hour</span>
        </div>
        <div className="wallet-field">
          <div className="spread label-row">
            <label htmlFor="sender">TRON address <span className="muted">(optional)</span></label>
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
            {error || "Use the public address you send USDT from."}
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
                <span className="pack-rate">{formatTRX(priceFor(settings, size))} TRX <small>/ pack</small></span>
                <span className="checkmark">{draft.pack === size && <Check strokeWidth={3.5} />}</span>
              </button>
            ))}
          </div>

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
          <div className="spread unit"><span>Rate per package</span><button type="button" className="text-link" onClick={onRate}>{formatTRX(priceFor(settings, draft.pack))} TRX · Edit</button></div>
          <div className="spread"><span>Total energy</span><b>{count(draft.quantity * draft.pack)}</b></div>
          <div className="spread pay-line"><span>Estimated cost</span><strong><TrxIcon />{formatTRX(rent)} TRX</strong></div>
        </div>
        <button className="primary" type="submit">
          <Zap fill="currentColor" />View quote
        </button>
        <div className="form-note"><ShieldCheck />No wallet connection required</div>
      </form>
      {guide && <Guide draft={draft} onClose={() => setGuide(false)}
        apply={(pack) => { setDraft({ ...draft, pack }); setGuide(false); setError(""); }} />}
    </>
  );
}
