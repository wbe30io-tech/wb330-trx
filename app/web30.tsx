"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Bookmark, Menu, Wallet, Zap, X, ClipboardCheck, ShieldCheck } from "lucide-react";
import { initialSettings, priceFor, type Draft } from "@/lib/rentals";
import { Modal } from "./shared";
import { emptyDraft, Rental } from "./rental";
import { SavedQuotes, readQuotes, writeQuotes, QuoteSheet, Rates, type Quote } from "./quotes";

const navigation = [
  { id: "rent", label: "Calculator" },
  { id: "how-it-works", label: "How it works" },
  { id: "faq", label: "FAQ" },
];
const questions = [
  ["What is TRON Energy?", "Energy is the resource TRON uses to run smart contracts. A TRC-20 USDT transfer uses both energy and bandwidth. Renting energy can reduce the amount of TRX a wallet spends on contract execution."],
  ["Which address should I use?", "Use the public TRON address you send USDT from. That’s the wallet that needs energy. You can also leave the address blank to compare costs."],
  ["How much energy do I need?", "For a single transfer, start with 65,000 if the recipient holds USDT, or 131,000 if the balance is zero. Actual requirements can change. Check your wallet before you transfer."],
  ["How is the rental cost calculated?", "Web30 multiplies the rate per package by the quantity you select. You can edit either rate to compare supplier prices. These estimates exclude bandwidth and other network fees."],
  ["Can I place a rental order?", "Orders and payments are currently unavailable. You can save quotes in this browser or export them for your records. A saved quote does not reserve energy or lock a price."],
];
const steps = [
  { icon: Wallet, title: "Identify the sender", text: "Add your public sending address to label a quote, or leave it blank." },
  { icon: Zap, title: "Choose your energy", text: "Select a package and quantity. Adjust the TRX rate to match your supplier." },
  { icon: ClipboardCheck, title: "Compare costs", text: "Review the total, save quotes in your browser and export the details." },
];

function Brand() {
  return <a className="brand" href="#rent" aria-label="Web30 home"><img src="/favicon.svg" width="44" height="36" alt="" />Web30</a>;
}

function Header({ section, privacy }: { section: string; privacy: () => void }) {
  const [open, setOpen] = useState(false);
  const isQuotes = section === "quotes";
  return <header>
    <div className="shell header-inner">
      <Brand />
      <nav className={open ? "main-nav open" : "main-nav"} aria-label="Main menu" id="main-nav">
        {navigation.map(item => <a href={"#" + item.id} key={item.id}
          onClick={() => setOpen(false)} aria-current={section === item.id ? "page" : undefined}>{item.label}</a>)}
      </nav>
      <div className="header-actions">
        <button className="rate-link" onClick={() => { setOpen(false); privacy(); }}><ShieldCheck />Privacy</button>
        <a className="orders-link" href="#quotes" aria-current={isQuotes ? "page" : undefined} onClick={() => setOpen(false)}><Bookmark />Saved quotes</a>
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

export function Web30() {
  const [section, setSection] = useState("rent");
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [settings, setSettings] = useState(initialSettings);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [selected, setSelected] = useState<Quote>();
  const [privacy, setPrivacy] = useState(false);
  const [rates, setRates] = useState(false);
  const [error, setError] = useState("");
  const close = () => { setSelected(undefined); setError(""); };

  useEffect(() => {
    function navigate() {
      const target = window.location.hash.slice(1) || "rent";
      setSection(target);
      setPrivacy(false);
      setRates(false);
      close();
      setQuotes(readQuotes());
      requestAnimationFrame(() => {
        if (target === "how-it-works" || target === "faq") {
          document.getElementById(target)?.scrollIntoView();
        } else window.scrollTo({ top: 0 });
      });
    }
    const sync = () => setQuotes(readQuotes());
    navigate();
    window.addEventListener("hashchange", navigate);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("storage", sync);
    };
  }, []);

  function review(entry: Draft) {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    setSelected({ ...entry, rate: priceFor(settings, entry.pack), created: Date.now(), id });
  }

  function update(item: Quote, remove: boolean) {
    const others = readQuotes().filter(q => q.id !== item.id);
    const next = remove ? others : [item, ...others];
    if (!writeQuotes(next)) {
      setError("This browser has blocked storage. You can still download the quote.");
      return;
    }
    setQuotes(next);
    setError("");
    if (remove) close();
  }

  function reuse(item: Quote) {
    setDraft({ wallet: item.wallet, pack: item.pack, quantity: item.quantity, recipient: "" });
    setSettings({ ...settings, [item.pack === 65000 ? "small_price" : "large_price"]: item.rate });
    close();
    location.hash = "rent";
  }

  return <div className="site" id="rent">
    <Header section={section} privacy={() => setPrivacy(true)} />
    {section === "quotes" ? <main className="shell workspace">
      <SavedQuotes quotes={quotes} select={setSelected} />
    </main> : <main>
      <div className="hero">
        <div className="shell hero-grid">
          <div className="intro">
            <div className="intro-copy">
              <h1>TRON Energy<br/><em>for USDT.</em></h1>
              <p>Compare one-hour energy rental costs for your TRC-20 transfers.</p>
            </div>
            <div className="sculpture">
              <img src="/energy.webp" alt="" fetchPriority="high" width="1536" height="1024" />
            </div>
          </div>
          <Rental settings={settings} draft={draft} setDraft={setDraft} submit={review} onRate={() => setRates(true)} />
        </div>
      </div>
      <Information />
    </main>}
    <footer><div className="shell footer-inner">
      <Brand />
      <div className="footer-links">
        <button className="ops-link" onClick={() => setPrivacy(true)}>Privacy</button>
        <a className="ops-link" href="#faq">FAQ</a>
      </div>
    </div></footer>
    {rates && <Rates settings={settings} apply={setSettings} close={() => setRates(false)} />}
    {privacy && <Modal title="Your privacy" onClose={() => setPrivacy(false)}>
      <div className="privacy-copy">
        <h3>Public addresses only</h3>
        <p className="description">The calculator checks the format and checksum of a TRON address in your browser. It never asks for a private key or recovery phrase.</p>
        <h3>Stored on this device</h3>
        <p className="description">Saved quotes include any address you enter. You can delete individual quotes or clear this site’s data in your browser. Downloaded files stay on your device until you remove them.</p>
        <p className="note">The hosting provider may process normal web request logs. Web30 does not send your calculator inputs to a server.</p>
      </div>
    </Modal>}
    {selected && <QuoteSheet key={selected.id} item={selected} saved={quotes.some(q => q.id === selected.id)} error={error}
      close={close} update={remove => update(selected, remove)} reuse={() => reuse(selected)} />}
  </div>;
}
