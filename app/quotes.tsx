"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, Bookmark, Check, ChevronRight, Download, Search, Trash2 } from "lucide-react";
import { count, formatTime, formatTRX, initialSettings, shortAddress, type Settings, type Draft } from "@/lib/rentals";
import { CopyText, Modal, TrxIcon } from "./shared";

export type Quote = Draft & { rate: number; created: number; id: string };
const key = "web30.quotes.v1";
const label = (q: Quote) => "W30-" + q.id;
const total = (q: Quote) => q.rate * q.quantity;

function isQuote(q: Quote) {
  return q && /^[0-9A-F]{12}$/.test(q.id) && (q.pack === 65000 || q.pack === 131000) &&
    (q.wallet === "" || /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(q.wallet)) &&
    Number.isSafeInteger(q.created) && q.created > 0 && q.created < 8640000000000000 &&
    Number.isInteger(q.quantity) && q.quantity > 0 && q.quantity <= 10 &&
    Number.isInteger(q.rate) && q.rate >= 1 && q.rate <= 1000000;
}
export function readQuotes(): Quote[] {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(saved) ? saved.filter(isQuote) : [];
  } catch { return []; }
}
export function writeQuotes(quotes: Quote[]) {
  try {
    localStorage.setItem(key, JSON.stringify(quotes));
    return true;
  } catch { return false; }
}

function download(quotes: Quote[]) {
  const lines = [
    ["Quote ID", "Created (UTC+8)", "TRON sender", "Energy per package", "Quantity", "Total energy", "Hours", "Rate (TRX)", "Estimated cost (TRX)"],
    ...quotes.map(q => [label(q), formatTime(q.created), q.wallet, q.pack, q.quantity, q.pack * q.quantity, 1, (q.rate / 100).toFixed(2), (total(q) / 100).toFixed(2)]),
  ];
  const csv = lines.map(row => row.map(value => '"' + String(value).replaceAll('"','""') + '"').join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], {type: "text/csv;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = quotes.length === 1 ? label(quotes[0]) + ".csv" : "Web30-quotes.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function Rates({ settings, apply, close }: { settings: Settings; apply: (next: Settings) => void; close: () => void }) {
  const [prices, setPrices] = useState([String(settings.small_price / 100), String(settings.large_price / 100)]);
  function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = prices.map(v => Math.round(Number(v) * 100));
    if (values.some(n => !Number.isSafeInteger(n) || n < 1 || n > 1000000)) return;
    apply({ ...settings, small_price: values[0], large_price: values[1] });
    close();
  }
  return <Modal title="Package rates" onClose={close}>
    <p className="description">Enter your supplier’s one-hour rates in TRX. These prices apply to new quotes in this tab.</p>
    <form onSubmit={update}>
      {[65000, 131000].map((n, i) => <div className="rate-field" key={n}>
        <label htmlFor={"rate" + i}>{count(n)} energy (TRX)</label>
        <input type="number" inputMode="decimal" required id={"rate" + i} min="0.01" max="10000" step="0.01"
          value={prices[i]} onChange={event => setPrices(prices.map((p, j) => j === i ? event.target.value : p))} />
      </div>)}
      <div className="dialog-actions"><button className="primary">Apply rates</button>
        <button type="button" className="quiet" onClick={() => setPrices([String(initialSettings.small_price / 100), String(initialSettings.large_price / 100)])}>Reset to reference rates</button>
      </div>
    </form>
  </Modal>;
}

export function QuoteSheet({ item, saved, close, update, reuse, error }: {
  item: Quote; saved: boolean; close: () => void; update: (remove: boolean) => void; reuse: () => void; error: string;
}) {
  const [confirm, setConfirm] = useState(false);
  return <Modal title="Rental quote" onClose={close}>
    <div className="spread order-ref">
      <CopyText value={label(item)} />
      {saved && <span className="saved-note" role="status"><Check />Saved</span>}
    </div>
    {item.wallet && <div className="address-readout"><span>TRON sender</span><CopyText value={item.wallet} /></div>}
    <div className="detail-lines" style={{ marginTop: 20 }}>
      <div className="spread"><span>Energy package</span><b>{count(item.pack)} × {item.quantity}</b></div>
      <div className="spread"><span>Total energy</span><b>{count(item.pack * item.quantity)}</b></div>
      <div className="spread"><span>Duration</span><b>1 hour</b></div>
      <div className="spread"><span>Price per package</span><b>{formatTRX(item.rate)} TRX</b></div>
      <div className="spread total-quote"><span>Estimated cost</span><b className="price-badge"><TrxIcon />{formatTRX(total(item))} TRX</b></div>
    </div>
    <p className="note">Rates are indicative. Rental orders and payments are currently unavailable.</p>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="dialog-actions">
      {confirm ? <>
        <p className="note">Remove this quote from your browser?</p>
        <button className="primary" onClick={() => update(true)}>Remove quote</button>
        <button className="quiet" onClick={() => setConfirm(false)}>Keep quote</button>
      </> : <>
        {!saved ? <button className="primary" onClick={() => update(false)}><Bookmark />Save quote</button> :
          <button className="primary" onClick={reuse}>Use these details</button>}
        <div className="quote-tools" style={{ marginTop: 6 }}>
          <button className="subtle" onClick={() => download([item])}><Download />Export CSV</button>
          {saved ? <button className="subtle" onClick={() => setConfirm(true)}><Trash2 />Remove</button> :
            <button className="subtle" onClick={close}>Edit quote</button>}
        </div>
        {saved && location.hash !== "#quotes" && <a href="#quotes" className="quiet">View saved quotes</a>}
      </>}
    </div>
  </Modal>;
}

export function SavedQuotes({quotes, select}: {quotes: Quote[]; select: (item: Quote) => void}) {
  const [query,setQuery] = useState("");
  const needle = query.toLowerCase().trim().replaceAll(",", "");
  const filtered = quotes.filter(q => [label(q), q.wallet, String(q.pack), String(q.pack * q.quantity)].some(v => v.toLowerCase().includes(needle)));
  return <>
    <div className="spread page-heading">
      <h1>Saved quotes</h1>
      {filtered.length > 0 && <button className="subtle" onClick={() => download(filtered)}><Download />Export CSV</button>}
    </div>
    <p className="description">Quotes are saved in this browser. Times are shown in UTC+8.</p>
    <a className="text-link" href="#rent"><ArrowLeft />Back to calculator</a>
    <section className="panel list-panel">
      {quotes.length > 0 && <div className="search"><Search /><input type="search" placeholder="Search by quote, address or energy" aria-label="Search quotes" value={query} onChange={e=>setQuery(e.target.value)} /></div>}
      {filtered.length ? <div className="orders">
        {filtered.map(q => <button className="order-row quote-row" key={q.id} onClick={() => select(q)}>
          <span className="order-info"><b>{label(q)}</b><span>{formatTime(q.created)}</span></span>
          <span className="order-info"><b>{count(q.pack * q.quantity)} energy</b><span>{q.wallet ? shortAddress(q.wallet) : count(q.pack) + " × " + q.quantity}</span></span>
          <span className="row-amount">{formatTRX(total(q))} TRX</span>
          <span className="status">1 hour</span><ChevronRight />
        </button>)}
      </div> : <div className="empty-list"><Bookmark />
        <h3>{quotes.length ? "No quotes match your search" : "No saved quotes yet"}</h3>
        {quotes.length ? <button className="subtle" onClick={() => setQuery("")}>Clear search</button> : <a className="subtle" href="#rent">Calculate rental cost</a>}
      </div>}
    </section>
  </>;
}
