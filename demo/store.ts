// Browser-only demo. Intentionally isolated from the hosted API and all account data.
import {
  initialSettings, priceFor, orderStatus,
  type Command, type Snapshot, type Order, type Settings,
} from "../lib/rentals";

const storageKey = "web30.local-sandbox.v1";
type Data = { orders: Order[]; settings: Settings };
let temporary: string | undefined;

function read(): Data {
  try {
    const stored = temporary ?? localStorage.getItem(storageKey);
    if (stored) {
      const data = JSON.parse(stored);
      if (Array.isArray(data?.orders) && Number.isSafeInteger(data?.settings?.revision)) return data;
    }
  } catch { /* File viewers and private browser tabs may restrict storage. */ }
  return { settings: { ...initialSettings }, orders: [] };
}

function save(data: Data) {
  const serialized = JSON.stringify(data);
  try {
    localStorage.setItem(storageKey, serialized);
    temporary = undefined;
  } catch {
    temporary = serialized;
  }
}

function spent(orders: Order[]) {
  return orders.reduce((total, order) => total + (order.delivered ? order.cost : 0), 0);
}

function apply(data: Data, command: Command, now: number) {
  const { settings, orders } = data;
  const used = spent(orders);
  if (command.action === "settings") {
    const next = command.settings;
    if (next.revision !== settings.revision || next.supply_budget < used ||
        ![next.small_price, next.large_price].every(n => Number.isSafeInteger(n) && n >= 1 && n <= 1000000) ||
        !Number.isSafeInteger(next.supply_budget) || next.supply_budget > 100000000) {
      throw new Error("Check the current budget and prices, then try again.");
    }
    data.settings = { ...next, revision: settings.revision + 1 };
    return;
  }

  const order = orders.find(item => item.id === command.id);
  if (command.action === "create") {
    if (order) return;
    if (settings.paused || settings.revision !== command.revision) {
      throw new Error("Availability or pricing changed. Check the updated quote.");
    }
    const { wallet, recipient, pack, quantity } = command.draft;
    orders.unshift({
      id: command.id, wallet, recipient: recipient || null, package: pack, quantity,
      price: priceFor(settings, pack) * quantity, cost: (pack === 65000 ? 220 : 440) * quantity,
      created: now, paid: null, delivered: null, refunded: null, cancelled: null,
    });
    return;
  }

  if (!order) throw new Error("This order could not be found.");
  const status = orderStatus(order, now);
  const available = settings.supply_budget - used;
  if (status === "Awaiting payment") {
    if (command.action === "cancel") order.cancelled = now;
    if (command.action === "pay") {
      order.paid = now;
      if (!command.fail && order.cost <= available) order.delivered = now + 3500;
    }
  } else if (status === "Needs review") {
    if (command.action === "refund") order.refunded = now;
    if (command.action === "retry") {
      if (order.cost > available) throw new Error("Increase the simulated supplier budget before retrying.");
      order.delivered = now + 3500;
    }
  }
}

export async function localRequest(command?: Command): Promise<Snapshot> {
  const data = read();
  const now = Date.now();
  if (command) {
    apply(data, command, now);
    save(data);
  }
  return { ...data, guest: true, serverTime: now, spent: spent(data.orders) };
}
