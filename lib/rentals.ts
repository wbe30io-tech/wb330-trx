export const LEASE_MS = 60 * 60 * 1000;
export const QUOTE_MS = 10 * 60 * 1000;
export const PACKS = [65_000, 131_000] as const;
export type Pack = (typeof PACKS)[number];

export const sampleWallet = "TM4pKpz9eEyY6bopycRZAXX7vUTL4aB9MK";
export const sampleRecipients: Record<Pack, string> = {
  65000: "TQdjLcfcNpjanSvZ8EehXDq26csd4VvmG3",
  131000: "TGLU4EdFHnkCDnA7EsAqzZXKYb1qdZq6Vi",
};

export type Draft = {
  wallet: string;
  recipient: string;
  pack: Pack;
  quantity: number;
};

export type Order = {
  id: string;
  wallet: string;
  recipient: string | null;
  package: Pack;
  quantity: number;
  price: number;
  cost: number;
  created: number;
  paid: number | null;
  delivered: number | null;
  refunded: number | null;
  cancelled: number | null;
};

export type Settings = {
  small_price: number;
  large_price: number;
  paused: number;
  supply_budget: number;
  revision: number;
};

export type Snapshot = {
  guest: boolean;
  settings: Settings;
  orders: Order[];
  spent: number;
  serverTime: number;
};

export type Command =
  | { action: "create"; draft: Draft; id: string; revision: number }
  | { action: "pay"; id: string; fail: boolean }
  | { action: "retry" | "refund" | "cancel"; id: string }
  | { action: "settings"; settings: Settings };

export const initialSettings: Settings = {
  small_price: 300, large_price: 600, paused: 0, supply_budget: 100000, revision: 0,
};

// Sandbox prices and costs use hundredths of a TRX, never floating point.
export function priceFor(settings: Settings, pack: Pack) {
  return pack === 65000 ? settings.small_price : settings.large_price;
}
export function formatTRX(amount: number) {
  return (amount / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
}
export function count(amount: number) {
  return amount.toLocaleString("en-US");
}
export function orderLabel(id: string) {
  return "W30-" + id.slice(0, 12).toUpperCase();
}
export function shortAddress(wallet: string) {
  return wallet.slice(0, 6) + "…" + wallet.slice(-6);
}

export function orderStatus(order: Order, now: number) {
  if (order.cancelled) return "Cancelled";
  if (order.refunded) return "Refunded";
  if (order.delivered) {
    if (now < order.delivered) return "Delivering";
    return now < order.delivered + LEASE_MS ? "Active" : "Completed";
  }
  if (order.paid) return "Needs review";
  return now >= order.created + QUOTE_MS ? "Expired" : "Awaiting payment";
}

export function formatTime(time: number) {
  return new Date(time).toLocaleString("en-GB", {
    timeZone: "Asia/Kuala_Lumpur", day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
}
export function calendarDay(time: number) {
  return new Date(time + 8 * LEASE_MS).toISOString().slice(0, 10);
}
export function timeLeft(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  return String(minutes).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
}

// Validate TRON Base58Check locally. This does not contact a wallet or check activity.
const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export async function validWallet(address: string) {
  // Some offline file viewers expose getRandomValues but not SubtleCrypto.
  if (!globalThis.crypto?.subtle) return address === sampleWallet || Object.values(sampleRecipients).includes(address);
  if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address)) return false;
  const decoded = new Uint8Array(25);
  for (const digit of address) {
    let carry = alphabet.indexOf(digit);
    for (let n = decoded.length - 1; n >= 0; n--) {
      carry += decoded[n] * 58;
      decoded[n] = carry & 255;
      carry = Math.floor(carry / 256);
    }
    if (carry !== 0) return false;
  }
  if (decoded[0] !== 0x41) return false;
  const first = await crypto.subtle.digest("SHA-256", decoded.slice(0, 21));
  const check = new Uint8Array(await crypto.subtle.digest("SHA-256", first));
  return decoded.slice(21).every((value, index) => value === check[index]);
}

export function dailyReport(orders: Order[], day: string) {
  const rows = orders.flatMap(order => {
    const paid = order.paid && calendarDay(order.paid) === day ? order.price : 0;
    const cost = order.delivered && calendarDay(order.delivered) === day ? order.cost : 0;
    const refund = order.refunded && calendarDay(order.refunded) === day ? order.price : 0;
    return paid || cost || refund ? [{ order, paid, cost, refund, net: paid - cost - refund }] : [];
  });
  return rows;
}
