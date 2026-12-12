"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, FlaskConical, History, Menu, RefreshCw, Settings2, Wallet, Zap, X, ClipboardCheck } from "lucide-react";
import { initialSettings, type Draft, type Command, type Snapshot, type Order } from "@/lib/rentals";
import { Modal } from "./shared";
import { emptyDraft, Rental } from "./rental";
import { OrderDetails, OrderList } from "./orders";
import { Operations } from "./operations";

const navigation = [
  { id: "rent", label: "Rent energy" },
  { id: "how-it-works", label: "How it works" },
  { id: "faq", label: "FAQ" },
];
const questions = [
  ["What is TRON Energy?", "Energy is a TRON network resource used when a smart contract runs. Sending TRC-20 USDT uses energy and bandwidth. With enough energy in your sending wallet, less TRX may be needed for the contract call."],
  ["Which address receives the energy?", "Enter the public address of your own TRON wallet that sends USDT. A live delegation requires an activated personal account. The USDT recipient is separate and never receives the rented energy."],
  ["Should I choose 65,000 or 131,000?", "For this example, choose 65,000 when the recipient already has USDT or 131,000 when their USDT balance is zero. Actual consumption depends on network and contract state. Use Help me choose to try either scenario."],
  ["When does the hour begin?", "The hour starts when delivery is confirmed. The quote lasts ten minutes before payment. The order page shows both timers and retains a record when a rental ends."],
  ["Can I try it without a wallet?", "Yes. Choose Use sample, review the order and select Simulate payment. This sandbox uses sample pricing and simulated receipts. No funds move, no energy is delegated on-chain, and no private key is needed."],
];
const steps = [
  { icon: Wallet, title: "Enter your wallet", text: "Use your TRON sending address or try the sample wallet." },
  { icon: Zap, title: "Choose an amount", text: "Select an energy package and check the total rental cost." },
  { icon: ClipboardCheck, title: "Track your rental", text: "Simulate payment, then follow delivery and time remaining in My orders." },
];

function Brand() {
  return <a className="brand" href="#rent" aria-label="Web30 home"><img src="/favicon.svg" width="44" height="36" alt="" />Web30</a>;
}

function Header({ section, onSandbox }: { section: string; onSandbox: () => void }) {
  const [open, setOpen] = useState(false);
  const isOrders = section === "orders";
  return <header>
    <div className="shell header-inner">
      <Brand />
      <nav className={open ? "main-nav open" : "main-nav"} aria-label="Main menu" id="main-nav">
        {navigation.map(item => <a href={"#" + item.id} key={item.id}
          onClick={() => setOpen(false)} aria-current={section === item.id ? "page" : undefined}>{item.label}</a>)}
        <a href="#operations" className="mobile-ops" onClick={() => setOpen(false)}>Operations</a>
      </nav>
      <div className="header-actions">
        <button className="sandbox-link" onClick={() => { setOpen(false); onSandbox(); }} aria-label="About sandbox mode"><FlaskConical />Sandbox</button>
        <a className="orders-link" href="#orders" aria-current={isOrders ? "page" : undefined} onClick={() => setOpen(false)}><History />My orders</a>
        <button aria-label={open ? "Close menu" : "Open menu"} aria-controls="main-nav" aria-expanded={open}
          className="icon-button menu-btn" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      </div>
    </div>
  </header>;
}

function Information() {
  return (
    <div className="info-area">
      <section className="shell steps" id="how-it-works">
        <h2>How it works</h2>
        <div className="steps-grid">
          {steps.map(({ icon: Icon, title, text }) => <div className="step" key={title}>
            <span className="step-icon"><Icon /></span>
            <div><h3>{title}</h3><p>{text}</p></div>
          </div>)}
        </div>
      </section>
      <section className="shell faq" id="faq">
        <h2>Frequently asked questions</h2>
        <div className="questions">
          {questions.map(([title, text]) => <details key={title}>
            <summary>{title}<ChevronDown /></summary>
            <p>{text}</p>
          </details>)}
        </div>
      </section>
    </div>
  );
}

let transientGuestKey = "";

function newGuestKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

function guestKey() {
  if (transientGuestKey) return transientGuestKey;
  const storageKey = "web30.guest.v1";
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved && /^[0-9a-f]{64}$/.test(saved)) return saved;
    const created = newGuestKey();
    localStorage.setItem(storageKey, created);
    return created;
  } catch {
    // Storage can be unavailable inside an embedded or private browser.
    transientGuestKey = newGuestKey();
    return transientGuestKey;
  }
}

async function callApi(command?: Command): Promise<Snapshot> {
  const headers = new Headers({ "X-Web30-Guest": guestKey() });
  if (command) {
    headers.set("Content-Type", "application/json");
    headers.set("X-Web30-Sandbox", "1");
  }
  const response = await fetch("/api/rentals", {
    method: command ? "POST" : "GET", headers, cache: "no-store",
    body: command ? JSON.stringify(command) : undefined,
  });
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("The sandbox is unavailable. Refresh to reconnect.");
  }
  const result = await response.json() as Snapshot | { error: string };
  if ("error" in result) throw new Error(result.error);
  if (!response.ok) throw new Error("Unable to load orders.");
  return result;
}

function message(error: unknown) {
  return error instanceof Error ? error.message : "Connection lost. Please retry.";
}

export default function Home() {
  const [section, setSection] = useState("rent");
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [data, setData] = useState<Snapshot | null>(null);
  const [time, setTime] = useState(0);
  const [networkError, setNetworkError] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState("");
  const [about, setAbout] = useState(false);
  const offset = useRef(0);
  const latest = useRef(0);
  const sending = useRef(false);
  const attempt = useRef({ key: "", id: "" });
  const selectedOrder = data?.orders.find(o => o.id === selected);
  const workspace = section === "orders" || section === "operations";

  const accept = useCallback((snapshot: Snapshot) => {
    offset.current = snapshot.serverTime - Date.now();
    setTime(snapshot.serverTime);
    setData(snapshot);
    setNetworkError("");
  }, []);

  const refresh = useCallback(async () => {
    if (sending.current) return;
    const ticket = ++latest.current;
    try {
      const result = await callApi();
      if (ticket === latest.current) accept(result);
    } catch (err) {
      if (ticket === latest.current) setNetworkError(message(err));
    }
  }, [accept]);

  useEffect(() => {
    function navigate() {
      const target = window.location.hash.slice(1) || "rent";
      setSection(target);
      setSelected("");
      setProblem("");
      setAbout(false);
      requestAnimationFrame(() => {
        if (target === "how-it-works" || target === "faq") {
          document.getElementById(target)?.scrollIntoView();
        } else window.scrollTo({ top: 0 });
      });
      void refresh();
    }
    navigate();
    window.addEventListener("hashchange", navigate);
    function onFocus() { if (!document.hidden) void refresh(); }
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("hashchange", navigate);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [refresh]);

  useEffect(() => {
    if (!selected && !workspace) return;
    setTime(Date.now() + offset.current);
    const timer = setInterval(() => setTime(Date.now() + offset.current), 1000);
    return () => clearInterval(timer);
  }, [selected, workspace]);

  async function change(command: Command) {
    if (sending.current) return false;
    sending.current = true;
    ++latest.current;
    setBusy(true);
    setProblem("");
    try {
      const result = await callApi(command);
      accept(result);
      return true;
    } catch (err) {
      setProblem(message(err));
      try { accept(await callApi()); }
      catch (retryError) { setNetworkError(message(retryError)); }
      return false;
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  async function create(draft: Draft) {
    if (!data) return;
    const revision = data.settings.revision;
    const key = JSON.stringify({ draft, revision });
    if (attempt.current.key !== key) {
      attempt.current = { key, id: crypto.randomUUID().replaceAll("-", "") };
    }
    const id = attempt.current.id;
    if (await change({ action: "create", draft, revision, id })) {
      attempt.current.key = "";
      setSelected(id);
    }
  }

  function repeat(order: Order) {
    setDraft({ wallet: order.wallet, recipient: order.recipient || "", quantity: order.quantity, pack: order.package });
    setProblem("");
    setSelected("");
    window.location.hash = "rent";
  }
  const clear = () => setProblem("");
  function select(id: string) { clear(); setSelected(id); }
  const retry = () => { clear(); void refresh(); };

  return (
    <div className="site" id="rent">
      <Header section={section} onSandbox={() => setAbout(true)} />
      {!workspace ? <main>
        <div className="hero">
          <div className="shell hero-grid">
            <div className="intro">
              <div className="intro-copy">
                <h1>TRON Energy<br/><em>on demand.</em></h1>
                <p>Lower your USDT transfer fees with a one-hour energy rental on TRON.</p>
              </div>
              <div className="sculpture">
                <img src="/energy.webp" alt="" fetchPriority="high" width="1536" height="1024" />
              </div>
            </div>
            <Rental settings={data?.settings ?? initialSettings} draft={draft} setDraft={setDraft}
              submit={create} busy={busy} ready={Boolean(data)} problem={networkError || (selected ? "" : problem)} refresh={retry} />
          </div>
        </div>
        <Information />
      </main> : <main className="shell workspace">
        {networkError && <div role="alert" className="error">{networkError} <button className="text-link" onClick={retry}>Retry</button></div>}
        {!data && !networkError && <p className="note">Loading sandbox…</p>}
        {data && (section === "orders" ? <>
          <div className="spread page-heading">
            <h1>My orders</h1>
            <button className="subtle" onClick={retry}><RefreshCw />Refresh</button>
          </div>
          <p className="description">{data.guest ? "Guest orders are available in this browser." : "Your sandbox rentals and receipts."} Times are shown in UTC+8.</p>
          <OrderList orders={data.orders} now={time} select={select} />
        </> : <Operations data={data} now={time} select={select} clear={clear}
          problem={problem} busy={busy} change={change} />)}
      </main>}
      <footer>
        <div className="shell footer-inner">
          <Brand />
          <a href="#operations" className="ops-link"><Settings2 />Operations</a>
        </div>
      </footer>
      {about && <Modal title="Sandbox mode" onClose={() => setAbout(false)}>
        <p className="description">Try Web30 with sample addresses. Prices, supplier balances, payments and energy delivery are simulated. No wallet connection is needed.</p>
        <p className="description">{data?.guest ? "This browser has its own demo orders and settings. Clearing site data removes access to them." : "Your sandbox saves orders and settings so you can revisit receipts and test refunds."}</p>
        <a href="#operations" className="primary" onClick={() => setAbout(false)}>Open operations</a>
      </Modal>}
      {selectedOrder && <OrderDetails key={selected} order={selectedOrder} now={time}
        busy={busy} problem={problem} change={change} close={() => select("")} repeat={repeat} />}
    </div>
  );
}
