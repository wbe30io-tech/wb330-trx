"use client";

import { useState } from "react";
import { Check, ChevronRight, Clock3, LoaderCircle, ReceiptText, Search, TriangleAlert } from "lucide-react";
import { CopyText, Modal, Status, TrxIcon } from "./shared";
import { count, formatTime, formatTRX, orderLabel, orderStatus, shortAddress, timeLeft, LEASE_MS, QUOTE_MS, type Command, type Order } from "@/lib/rentals";

export function OrderList({ orders, now, select, operations = false }: {
  orders: Order[]; now: number; select: (id: string) => void; operations?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(operations && orders.some(o => orderStatus(o, now) === "Needs review") ? "Needs review" : "All");
  const query = search.trim().toLowerCase();
  const filtered = orders.filter(order => {
    const status = orderStatus(order, now);
    if (filter !== "All" && status !== filter) return false;
    return [orderLabel(order.id), order.wallet, order.recipient ?? ""].some(s => s.toLowerCase().includes(query));
  });
  return (
    <section className="list-panel panel">
      <div className="order-tools">
        <div className="search">
          <Search /><input type="search" aria-label="Search orders" placeholder="Search order ID or address" value={search}
            onChange={e => setSearch(e.currentTarget.value)} />
        </div>
        <div className="select-box">
          <select aria-label="Filter by status" value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="All">All statuses</option>
            {["Awaiting payment", "Delivering", "Active", "Completed", "Needs review", "Refunded", "Expired", "Cancelled"].map(option =>
              <option key={option}>{option}</option>)}
          </select>
          <ChevronRight />
        </div>
      </div>
      {filtered.length === 0 ? <div className="empty-list">
        <ReceiptText size={34} />
        <h3>{orders.length ? "No matching orders" : "No rentals yet"}</h3>
        {orders.length ?
          <button className="subtle" onClick={() => { setFilter("All"); setSearch(""); }}>Clear filters</button> :
          <a href="#rent" className="subtle">Rent energy</a>}
      </div> : <div className="orders">
        {filtered.map(order =>
          <button key={order.id} className="order-row" onClick={() => select(order.id)}>
            <span className="order-info"><b>{orderLabel(order.id)}</b><span>{formatTime(order.created)}</span></span>
            <span className="order-info"><b>{shortAddress(order.wallet)}</b><span>{count(order.quantity * order.package)} energy</span></span>
            <span className="row-amount">{formatTRX(order.price)} TRX</span>
            <Status order={order} now={now} /><ChevronRight />
          </button>
        )}
      </div>}
    </section>
  );
}

function Timeline({ order, now }: { order: Order; now: number }) {
  const status = orderStatus(order, now);
  const held = status === "Needs review";
  const delivering = status === "Delivering";
  const stages = [
    { label: "Order created", timestamp: order.created },
    { label: "Payment simulated", timestamp: order.paid },
    { label: order.refunded ? "Refund simulated" : held ? "Delivery failed" :
      delivering ? "Delivering energy…" : "Energy delivered", timestamp: order.refunded ?? order.delivered },
  ];
  return <ol className="timeline">
    {stages.map(({ label, timestamp }) =>
      <li key={label} className={held && !timestamp ? "failed" : ""}>
        <span className="timeline-icon">
          {timestamp && timestamp <= now ? <Check /> : delivering ? <LoaderCircle className="spin" /> : <TriangleAlert />}
        </span>
        <span>{label}</span>
        {timestamp && timestamp <= now && <time>{formatTime(timestamp).slice(-8)}</time>}
      </li>
    )}
  </ol>;
}

type DetailProps = {
  order: Order; now: number; busy: boolean; problem: string; close: () => void;
  change: (cmd: Command) => Promise<boolean>; repeat: (order: Order) => void;
};

export function OrderDetails({ order, now, busy, problem, change, close, repeat }: DetailProps) {
  const [fail, setFail] = useState(false);
  const [confirmRefund, setConfirmRefund] = useState(false);
  const status = orderStatus(order, now);
  const pending = status === "Awaiting payment";
  const active = status === "Active";
  const id = order.id;
  const reference = orderLabel(id);
  return (
    <Modal title={pending ? "Review order" : "Order details"} onClose={close}>
      <div className="spread order-ref"><CopyText value={reference} /><Status order={order} now={now} /></div>
      <div className="address-readout">
        <span>Energy receiving wallet</span>
        <CopyText value={order.wallet} />
        {order.recipient && <><span>USDT recipient</span><CopyText value={order.recipient} /></>}
      </div>
      <div className="detail-lines">
        <div className="spread"><span>Energy</span><b>{count(order.package)} × {order.quantity}</b></div>
        <div className="spread"><span>Rental duration</span><b>1 hour</b></div>
        <div className="spread"><span>Rental cost</span><b className="price-badge"><TrxIcon />{formatTRX(order.price)} TRX</b></div>
      </div>
      {pending && <>
        <div className="quote-expiry"><Clock3 />Price locked for {timeLeft(order.created + QUOTE_MS - now)}</div>
        <p className="note">Sandbox checkout simulates payment and delivery. No transfer or wallet connection is needed.</p>
        <label className="test-toggle"><input type="checkbox" checked={fail} onChange={e => setFail(e.target.checked)} />Test a failed delivery</label>
      </>}
      {order.paid && <Timeline order={order} now={now} />}
      {active && order.delivered && <div className="active-box">
        <b>{count(order.package * order.quantity)} energy simulated</b>
        <span>{timeLeft(order.delivered + LEASE_MS - now)} left in this rental</span>
      </div>}
      {status === "Expired" && <p className="note">The ten-minute quote has expired. Start a new order to get the current price.</p>}
      {status === "Needs review" && <p className="note warning">The simulated supplier could not deliver. Retry once the supplier budget is available or issue a sandbox refund.</p>}
      {status === "Refunded" && <p className="note">The sandbox refund is recorded in the daily report.</p>}
      {order.paid && <details className="receipts">
        <summary>Sandbox receipts</summary>
        <div className="receipt-details">
          <span>Payment</span><CopyText value={"SIM-PAY-" + reference} />
          {order.delivered && order.delivered <= now && <>
            <span>Delegation</span><CopyText value={"SIM-DEL-" + reference} />
            <span>End time (UTC+8)</span><b>{formatTime(order.delivered + LEASE_MS)}</b>
          </>}
          {order.refunded && <><span>Refund</span><CopyText value={"SIM-REF-" + reference} /></>}
        </div>
      </details>}
      {problem && <p role="alert" className="error">{problem}</p>}
      <div className="dialog-actions">
        {pending && <>
          <button className="primary" disabled={busy} onClick={() => change({ action: "pay", id, fail })}>Simulate payment</button>
          <button className="quiet" disabled={busy} onClick={() => change({ action: "cancel", id })}>Cancel order</button>
        </>}
        {status === "Needs review" && (confirmRefund ? <>
          <button className="primary" disabled={busy} onClick={() => change({ action: "refund", id })}>Confirm refund of {formatTRX(order.price)} TRX</button>
          <button className="quiet" onClick={() => setConfirmRefund(false)}>Go back</button>
        </> : <>
          <button className="primary" disabled={busy} onClick={() => change({ action: "retry", id })}>Retry delivery</button>
          <button className="quiet" disabled={busy} onClick={() => setConfirmRefund(true)}>Simulate refund</button>
        </>)}
        {status === "Delivering" && <button className="primary" onClick={close}>Close</button>}
        {active && <button className="primary" onClick={() => { close(); window.location.hash = "orders"; }}>View my orders</button>}
        {["Cancelled", "Expired", "Completed", "Refunded"].includes(status) &&
          <button className="primary" onClick={() => repeat(order)}>Start a new order</button>}
      </div>
    </Modal>
  );
}
