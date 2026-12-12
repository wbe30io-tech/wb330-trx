"use client";

import { useState, type FormEvent } from "react";
import { Download, Settings2 } from "lucide-react";
import { calendarDay, dailyReport, formatTRX, formatTime, orderLabel, orderStatus, type Snapshot, type Command, type Settings, type Order } from "@/lib/rentals";
import { Modal } from "./shared";
import { OrderList } from "./orders";

function exportCSV(orders: Order[], day: string, now: number) {
  const rows = dailyReport(orders, day);
  const data = [
    ["mode", "day_utc_plus_8", "order_id", "sender", "recipient", "energy", "status", "paid_trx", "supply_trx", "refund_trx", "net_trx", "created_utc_plus_8"],
    ...rows.map(({ order, paid, cost, refund, net }) => [
      "sandbox", day, orderLabel(order.id), order.wallet, order.recipient || "", order.package * order.quantity,
      orderStatus(order, now), paid / 100, cost / 100, refund / 100, net / 100, formatTime(order.created),
    ]),
  ];
  const csv = data.map(row => row.map(v => '"' + String(v).replaceAll('"', '""') + '"').join(",")).join("\r\n");
  const href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = href;
  link.download = "Web30-sandbox-" + day + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

type SettingsProps = {
  settings: Settings; spent: number; close: () => void; busy: boolean; problem: string;
  change: (cmd: Command) => Promise<boolean>;
};

function RentalSettings({ settings, spent, close, change, busy, problem }: SettingsProps) {
  const [original] = useState(settings);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const read = (key: string) => Math.round(Number(values.get(key)) * 100);
    const saved = await change({ action: "settings", settings: {
      small_price: read("small"), large_price: read("large"), supply_budget: read("budget"),
      paused: values.has("paused") ? 1 : 0, revision: original.revision,
    } });
    if (saved) close();
  }
  return <Modal title="Rental settings" onClose={close}>
    <form className="stack" onSubmit={save}>
      <p className="note">Changes apply to new quotes in your sandbox. Existing orders keep their ten-minute price lock.</p>
      <div className="price-inputs">
        <label>65,000 energy (TRX)<input type="number" name="small" min="0.01" step="0.01" max={10000} required defaultValue={original.small_price / 100} /></label>
        <label>131,000 energy (TRX)<input type="number" name="large" min="0.01" step="0.01" max={10000} required defaultValue={original.large_price / 100} /></label>
      </div>
      <label>Total supplier budget (TRX)
        <input type="number" name="budget" min={spent / 100} step="0.01" max={1000000} required defaultValue={original.supply_budget / 100} />
      </label>
      <p className="note">{formatTRX(spent)} TRX allocated. Simulated supply costs are 2.20 and 4.40 TRX per package.</p>
      <label className="test-toggle"><input type="checkbox" name="paused" defaultChecked={Boolean(original.paused)} />Pause new rentals</label>
      {problem && <p role="alert" className="error">{problem}</p>}
      <button className="primary" disabled={busy}>Save settings</button>
    </form>
  </Modal>;
}

export function Operations({ data, now, select, busy, problem, change, clear }: {
  data: Snapshot; now: number; select: (id: string) => void; clear: () => void;
  busy: boolean; problem: string; change: (cmd: Command) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [manualDay, setManualDay] = useState<string | null>(null);
  const day = manualDay ?? calendarDay(now);
  const report = dailyReport(data.orders, day);
  const total = (field: "paid" | "cost" | "refund" | "net") => report.reduce((sum, r) => sum + r[field], 0);
  const available = data.settings.supply_budget - data.spent;
  const reviews = data.orders.filter(order => orderStatus(order, now) === "Needs review").length;
  return (
    <>
      <div className="spread page-heading">
        <h1>{data.guest ? "Operations demo" : "Operations"}</h1>
        <button className="subtle" onClick={() => { clear(); setEditing(true); }}><Settings2 />Rental settings</button>
      </div>
      {data.guest && <p className="note">These orders and settings belong only to this browser’s sandbox.</p>}
      <div className="ops-status">
        <span>New rentals <b>{data.settings.paused ? "Paused" : "Open"}</b></span>
        <span>Supplier balance <b>{formatTRX(available)} TRX</b></span>
        <span>Needs review <b>{reviews}</b></span>
      </div>
      {available < 2000 && <p className="note warning">Low supplier balance. Adjust your sandbox budget in Rental settings.</p>}
      <section className="report panel">
        <div className="spread">
          <h2>Daily settlement</h2>
          <div className="inline-fields">
            <input aria-label="Settlement day in UTC+8" type="date" max={calendarDay(now)} value={day} onChange={e => setManualDay(e.target.value)} />
            <button className="subtle" disabled={!day} onClick={() => exportCSV(data.orders, day, now)}><Download />Export CSV</button>
          </div>
        </div>
        <dl className="metrics">
          <div><dt>Received</dt><dd>{formatTRX(total("paid"))}</dd></div>
          <div><dt>Supply cost</dt><dd>{formatTRX(total("cost"))}</dd></div>
          <div><dt>Refunded</dt><dd>{formatTRX(total("refund"))}</dd></div>
          <div><dt>Net cash flow</dt><dd>{formatTRX(total("net"))}</dd></div>
        </dl>
        <p className="note">Simulated TRX only. Each payment, delivery and refund is counted on its own date (UTC+8).</p>
      </section>
      <h2 className="records-title">Order management</h2>
      <OrderList orders={data.orders} now={now} select={select} operations />
      {editing && <RentalSettings settings={data.settings} spent={data.spent} busy={busy} change={change}
        problem={problem} close={() => { setEditing(false); clear(); }} />}
    </>
  );
}
