"use client";

import { useState } from "react";
import {
  Activity, BookOpen, Cable, ChartLine, Code2, Coins, FileCheck2,
  Landmark, Layers3, Link2, Users, Wallet, Zap, type LucideIcon,
} from "lucide-react";

const categories = [
  { id: "wallets", label: "Wallets & tokens" },
  { id: "network", label: "Network data" },
  { id: "markets", label: "Markets" },
  { id: "guides", label: "Issuer & developer guides" },
] as const;

type Category = typeof categories[number]["id"];
type Tool = {
  category: Category;
  title: string;
  detail: string;
  provider: string;
  url: string;
  icon: LucideIcon;
};

const tools: Tool[] = [
  {
    category: "wallets", title: "Wallet lookup", provider: "TRONSCAN", icon: Wallet,
    detail: "Search a public address or transaction hash to review balances and activity.",
    url: "https://tronscan.org/",
  },
  {
    category: "wallets", title: "USDT transfers", provider: "TRONSCAN", icon: Activity,
    detail: "Browse TRC-20 USDT transfers by sender, recipient and amount.",
    url: "https://tronscan.org/token20/TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t/transfers",
  },
  {
    category: "wallets", title: "Largest USDT holders", provider: "TRONSCAN", icon: Users,
    detail: "Explore the holder rankings and see how supply is distributed across addresses.",
    url: "https://tronscan.org/token20/TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t/holders",
  },
  {
    category: "network", title: "Energy consumption", provider: "TRONSCAN", icon: Zap,
    detail: "Follow daily Energy use across TRON smart contracts on the network chart.",
    url: "https://tronscan.org/data/charts/network/energy-consumption",
  },
  {
    category: "network", title: "Bandwidth data", provider: "TRONSCAN Docs", icon: Cable,
    detail: "Find the daily Bandwidth data fields for usage covered by staking and by burning TRX.",
    url: "https://docs.tronscan.org/en/api/statistics/netstatistic",
  },
  {
    category: "network", title: "TRX supply", provider: "TRONSCAN", icon: Coins,
    detail: "View changes in the supply of TRON’s native token over time.",
    url: "https://tronscan.org/data/charts/trx/supply",
  },
  {
    category: "markets", title: "TRX market price", provider: "CoinMarketCap", icon: ChartLine,
    detail: "Check the TRX price in USD alongside its chart and trading volume.",
    url: "https://coinmarketcap.com/currencies/tron/",
  },
  {
    category: "markets", title: "Stablecoins on TRON", provider: "DefiLlama", icon: Layers3,
    detail: "Compare stablecoin supplies on TRON and how their share changes over time.",
    url: "https://defillama.com/stablecoins/tron",
  },
  {
    category: "markets", title: "Tether transparency", provider: "Tether", icon: Landmark,
    detail: "Read Tether’s published reserve reports and token circulation figures.",
    url: "https://tether.to/en/transparency/",
  },
  {
    category: "guides", title: "Verify the USDT contract", provider: "Tether", icon: FileCheck2,
    detail: "Find the TRC-20 contract address for USD₮ in the issuer’s protocol directory.",
    url: "https://tether.to/en/supported-protocols/",
  },
  {
    category: "guides", title: "TRON resource model", provider: "TRON Developers", icon: BookOpen,
    detail: "Learn how accounts get Energy and Bandwidth, and how each resource is spent.",
    url: "https://developers.tron.network/docs/resource-model",
  },
  {
    category: "guides", title: "TronGrid API setup", provider: "TRON Developers", icon: Code2,
    detail: "Find the mainnet and testnet endpoints and the API key setup for TronGrid.",
    url: "https://developers.tron.network/reference/select-network",
  },
];

export function ToolDirectory() {
  const [filter, setFilter] = useState<Category | "all">("all");
  const visible = filter === "all" ? tools : tools.filter(tool => tool.category === filter);
  return (
    <section id="tools" className="tool-directory" aria-labelledby="directory-title">
      <div className="shell">
        <div className="section-intro">
          <h2 id="directory-title">TRON tools &amp; data</h2>
          <p>Explore wallets, network activity and market data. Each card opens the provider in a new tab.</p>
        </div>
        <div className="directory-filters" role="group" aria-label="Filter tools by topic">
          {[{ id: "all", label: "All tools" } as const, ...categories].map(item => (
            <button type="button" key={item.id} aria-pressed={filter === item.id}
              aria-controls="directory-cards" onClick={() => setFilter(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <ul id="directory-cards" className="directory-grid">
          {visible.map(({ title, detail, provider, url, category, icon: Icon }) => (
            <li key={url}>
              <a className={"directory-card directory-" + category} href={url} target="_blank" rel="noopener noreferrer"
                aria-label={title + " · " + provider + " (opens in a new tab)"}>
                <div className="directory-card-head">
                  <span className="directory-icon"><Icon aria-hidden="true" /></span>
                  <h3>{title}</h3>
                </div>
                <p>{detail}</p>
                <span className="directory-source"><Link2 aria-hidden="true" />{provider}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
