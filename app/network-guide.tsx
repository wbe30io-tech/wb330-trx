"use client";

import { useState } from "react";
import { BookOpen, Cable, Check, ClipboardCheck, Layers3, Plus, Wallet, Zap } from "lucide-react";
import { count, formatTRX, priceFor, type Pack, type Settings } from "@/lib/rentals";
import { Modal, TronMark } from "./shared";

const resourceModel = "https://developers.tron.network/docs/resource-model";
const transferCosts = "https://developers.tron.network/docs/smart-contract-errors#trc-20-transfer-energy-examples";

const guides = [
  {
    id: "energy", title: "Energy", art: "/energy-guide.webp", Icon: Zap, metric: "Contract execution",
    summary: "A USDT transfer runs a smart contract. Energy covers the work that contract performs.",
    details: [
      ["Where it comes from", "A TRON account can obtain Energy by staking TRX or receiving delegated Energy. A rental supplies Energy to the address that will send USDT."],
      ["What to check", "Look at the sending wallet’s available Energy and the estimate for the transfer. TRON can burn TRX to cover a shortfall."],
    ],
    source: resourceModel, sourceLabel: "TRON resource model",
  },
  {
    id: "bandwidth", title: "Bandwidth", art: "/bandwidth.webp", Icon: Cable, metric: "Transaction size",
    summary: "Every transaction uses Bandwidth. The amount depends on how many bytes the transaction contains.",
    details: [
      ["How it is measured", "Each byte of transaction data uses one Bandwidth point. A token transfer draws on both Bandwidth and Energy."],
      ["What to check", "Look up the Bandwidth available to the sender. The rental calculator prices Energy only. A Bandwidth shortfall can add a separate cost in TRX."],
    ],
    source: "https://developers.tron.network/docs/paying-for-resources", sourceLabel: "How TRON charges for resources",
  },
  {
    id: "transfers", title: "USDT transfers", art: "/transfer.webp", Icon: Wallet, metric: "TRC-20 tokens",
    summary: "The USDT balance at the receiving address can change the Energy your sending wallet needs.",
    details: [
      ["Why balances matter", "When a recipient starts with zero USDT, the contract records a new positive balance. That storage change usually requires more Energy."],
      ["How to plan", "Check the recipient’s current USDT balance on TRON. Compare a package below, then review the latest Energy estimate in the sending wallet before confirming a transfer."],
    ],
    source: transferCosts, sourceLabel: "TRON transfer examples",
  },
] as const;

export function ResourceGuide() {
  const [topic, setTopic] = useState<(typeof guides)[number] | null>(null);
  return <section className="shell resource-section" id="resources" aria-labelledby="resource-title">
    <div className="section-intro">
      <div className="section-title"><h2 id="resource-title">TRON resource guide</h2></div>
      <p>See what a rental covers and which costs to check in your wallet.</p>
    </div>
    <div className="resource-grid">
      {guides.map(guide => <article className={"resource-card topic-" + guide.id} key={guide.id}>
        <div className="resource-art"><img src={guide.art} width="640" height="383" loading="lazy" decoding="async" alt="" /></div>
        <div className="resource-body">
          <span className="resource-metric"><guide.Icon aria-hidden="true" />{guide.metric}</span>
          <h3>{guide.title}</h3>
          <p>{guide.summary}</p>
          <button type="button" className="guide-open" aria-haspopup="dialog"
            aria-label={"Read the " + guide.title + " guide"} onClick={() => setTopic(guide)}>
            Read guide <span><Plus aria-hidden="true" /></span>
          </button>
        </div>
      </article>)}
    </div>
    {topic && <Modal title={topic.title} onClose={() => setTopic(null)}>
      <div className={"guide-reader topic-" + topic.id}>
        <div className="reader-art"><img src={topic.art} width="640" height="270" alt="" /></div>
        <p className="reader-summary">{topic.summary}</p>
        {topic.details.map(([heading, copy]) => <div className="reader-item" key={heading}><h3>{heading}</h3><p>{copy}</p></div>)}
        <a className="doc-link" href={topic.source} target="_blank" rel="noopener noreferrer"><BookOpen aria-hidden="true" />{topic.sourceLabel}</a>
      </div>
    </Modal>}
  </section>;
}

const cases = [
  { pack: 65000, label: "Holds USDT", detail: "The recipient already has a positive USDT balance. Use the smaller package as a starting point." },
  { pack: 131000, label: "Zero USDT", detail: "The transfer creates a positive USDT balance for the recipient. Allow extra Energy for the additional contract work." },
] as const;

export type TransferPlanningProps = {
  settings: Settings;
  choose: (pack: Pack) => void;
};

export function TransferPlanning({ settings, choose }: TransferPlanningProps) {
  const [selectedPack, setSelectedPack] = useState<Pack>(65000);
  const selection = cases.find(item => item.pack === selectedPack)!;
  return <section className="shell planning-section" id="how-it-works" aria-labelledby="planning-title">
    <div className="section-intro">
      <div className="section-title"><h2 id="planning-title">Plan a transfer</h2></div>
      <p>Compare two recipient balances at your current package rates.</p>
    </div>
    <div className="planning-grid">
      <article className="case-panel">
        <div className="planning-heading"><span className="panel-symbol coral"><Layers3 aria-hidden="true" /></span><h3>Compare packages</h3></div>
        <fieldset className="scenario-field">
          <legend>Recipient’s balance on TRON</legend>
          <div className="scenario-options">
            {cases.map(item => <button type="button" key={item.pack} aria-pressed={selection.pack === item.pack}
              onClick={() => setSelectedPack(item.pack)}>
              <span className="scenario-radio" aria-hidden="true" />{item.label}
            </button>)}
          </div>
        </fieldset>
        <div className="scenario-result" aria-live="polite" aria-atomic="true">
          <div className="scenario-figures">
            <div><span>Package size</span><strong>{count(selection.pack)} <small>Energy</small></strong></div>
            <div><span>One-hour estimate</span><strong>{formatTRX(priceFor(settings, selection.pack))} <small>TRX</small></strong></div>
          </div>
          <p>{selection.detail}</p>
        </div>
        <a className="use-package" href="#calculator" onClick={() => choose(selection.pack)}><Zap aria-hidden="true" />Use this package</a>
      </article>
      <article className="check-panel">
        <div className="planning-heading"><span className="panel-symbol neutral"><ClipboardCheck aria-hidden="true" /></span><h3>Before you send</h3></div>
        <ul className="transfer-checks">
          <li><Check aria-hidden="true" /><div><h4>Confirm the network</h4><p>Choose TRON (TRC-20) and check that the receiving wallet supports USDT on this network.</p></div></li>
          <li><Check aria-hidden="true" /><div><h4>Check the sender’s resources</h4><p>Look up available Energy and Bandwidth on the address that will send the tokens.</p></div></li>
          <li><Check aria-hidden="true" /><div><h4>Review the final estimate</h4><p>Your wallet shows the current resource estimate before you authorize a transfer.</p></div></li>
        </ul>
        <a className="resource-source" href="https://tronscan.io/?lang=en" target="_blank" rel="noopener noreferrer"><TronMark />Open TRONSCAN</a>
      </article>
    </div>
  </section>;
}
