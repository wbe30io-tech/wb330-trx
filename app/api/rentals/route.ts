import { env } from "cloudflare:workers";
import { z } from "zod";
import { QUOTE_MS, type Order, type Settings, initialSettings, priceFor, validWallet } from "@/lib/rentals";

export const dynamic = "force-dynamic";
const orderId = z.string().regex(/^[a-f0-9]{32}$/);
const amount = z.number().int().positive().max(1_000_000);
const revision = z.number().int().nonnegative();
const commandSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"), id: orderId, revision,
    draft: z.object({
      wallet: z.string().trim().length(34),
      recipient: z.string().trim().max(34),
      pack: z.union([z.literal(65000), z.literal(131000)]),
      quantity: z.number().int().min(1).max(10),
    }),
  }),
  z.object({ action: z.literal("settings"), settings: z.object({
    small_price: amount, large_price: amount, paused: z.union([z.literal(0), z.literal(1)]),
    supply_budget: z.number().int().min(0).max(100_000_000), revision,
  }) }),
  z.object({ action: z.literal("pay"), id: orderId, fail: z.boolean() }),
  z.object({ action: z.literal("cancel"), id: orderId }),
  z.object({ action: z.literal("retry"), id: orderId }),
  z.object({ action: z.literal("refund"), id: orderId }),
]);

const selectSettings = "SELECT small_price, large_price, paused, supply_budget, revision FROM sandbox_settings WHERE owner = ?";
const selectOrders = `SELECT id, wallet, recipient, package, quantity, price, cost,
  created, paid, delivered, refunded, cancelled FROM sandbox_orders WHERE owner = ?`;
const spent = "SELECT COALESCE(SUM(cost), 0) AS total FROM sandbox_orders WHERE owner = ? AND delivered IS NOT NULL";

async function viewer(request: Request) {
  const id = request.headers.get("oai-authenticated-user-id");
  if (id && !id.startsWith("guest:")) return id;
  const key = request.headers.get("x-web30-guest");
  if (!key || !/^[0-9a-f]{64}$/.test(key)) return null;
  // Guest scopes never overlap with existing account IDs. Store only the digest.
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return "guest:" + Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}
function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}
function error(message: string, status = 400) {
  return reply({ error: message }, status);
}

async function snapshot(owner: string) {
  const db = env.DB;
  const [settings, orders, cost] = await db.batch<Record<string, unknown>>([
    db.prepare(selectSettings).bind(owner),
    db.prepare(selectOrders + " ORDER BY created DESC").bind(owner),
    db.prepare(spent).bind(owner),
  ]);
  return reply({
    guest: owner.startsWith("guest:"),
    settings: settings.results[0] ?? initialSettings, orders: orders.results, spent: cost.results[0].total,
    serverTime: Date.now(),
  });
}

export async function GET(request: Request) {
  const owner = await viewer(request);
  if (!owner) return error("Reload Web30 to open a guest sandbox.", 401);
  return snapshot(owner);
}

export async function POST(request: Request) {
  const owner = await viewer(request);
  if (!owner) return error("Reload Web30 to open a guest sandbox.", 401);
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      request.headers.get("x-web30-sandbox") !== "1" ||
      request.headers.get("sec-fetch-site") === "cross-site") {
    return error("Use the Web30 sandbox to submit an order.", 403);
  }
  const raw = await request.text();
  if (raw.length > 1800) return error("Request too large.", 413);
  let parsed: unknown;
  try { parsed = JSON.parse(raw); }
  catch { return error("Invalid request."); }
  const result = commandSchema.safeParse(parsed);
  if (!result.success) return error("Check your address, package and amounts.");
  const cmd = result.data;
  const db = env.DB;
  const now = Date.now();
  if (cmd.action === "create" || cmd.action === "settings") {
    await db.prepare("INSERT OR IGNORE INTO sandbox_settings (owner) VALUES (?)").bind(owner).run();
  }
  if (cmd.action === "settings") {
    const cfg = cmd.settings;
    const saved = await db.prepare(`UPDATE sandbox_settings SET small_price = ?, large_price = ?,
        paused = ?, supply_budget = ?, revision = revision + 1
        WHERE owner = ? AND revision = ? AND ? >= (${spent})`)
      .bind(cfg.small_price, cfg.large_price, cfg.paused, cfg.supply_budget,
        owner, cfg.revision, cfg.supply_budget, owner).run();
    if (!saved.meta.changes) return error("Check the current budget and prices, then try again.", 409);
    return snapshot(owner);
  }

  if (cmd.action === "create") {
    const { wallet, recipient, pack, quantity } = cmd.draft;
    if (!await validWallet(wallet) || (recipient && !await validWallet(recipient))) {
      return error("Enter a valid TRON address, including its checksum.");
    }
    if (recipient === wallet) return error("Choose a different USDT recipient.");
    const settings = await db.prepare(selectSettings).bind(owner).first<Settings>();
    if (!settings) return error("Reload to open the sandbox.", 409);
    // The supplier is simulated. No payment destination, chain call or signing key exists here.
    const price = priceFor(settings, pack) * quantity;
    const cost = (pack === 65000 ? 220 : 440) * quantity;
    const saved = await db.prepare(`INSERT OR IGNORE INTO sandbox_orders
      (id, owner, wallet, recipient, package, quantity, price, cost, created)
      SELECT ?, owner, ?, ?, ?, ?, ?, ?, ? FROM sandbox_settings
      WHERE owner = ? AND paused = 0 AND revision = ? AND revision = ?`)
      .bind(cmd.id, wallet, recipient || null, pack, quantity, price, cost, now,
        owner, cmd.revision, settings.revision).run();
    if (!saved.meta.changes) {
      const existing = await db.prepare(selectOrders + " AND id = ?").bind(owner, cmd.id).first<Order>();
      if (!existing || existing.wallet !== wallet || (existing.recipient ?? "") !== recipient ||
          existing.package !== pack || existing.quantity !== quantity) {
        return error("Availability or pricing changed. Check the updated quote.", 409);
      }
    }
    return snapshot(owner);
  }

  // Conditional writes make repeated confirmations and competing resolutions harmless.
  const available = `(SELECT supply_budget FROM sandbox_settings WHERE owner = ?) - (${spent})`;
  const simulatedDelivery = now + 3500;
  let changed;
  if (cmd.action === "pay") {
    changed = await db.prepare(`UPDATE sandbox_orders SET paid = ?,
        delivered = CASE WHEN ? = 0 AND cost <= ${available} THEN ? ELSE NULL END
        WHERE id = ? AND owner = ? AND paid IS NULL AND cancelled IS NULL AND created > ?`)
      .bind(now, Number(cmd.fail), owner, owner, simulatedDelivery, cmd.id, owner, now - QUOTE_MS).run();
  } else if (cmd.action === "cancel") {
    changed = await db.prepare(`UPDATE sandbox_orders SET cancelled = ?
        WHERE id = ? AND owner = ? AND paid IS NULL AND cancelled IS NULL AND created > ?`)
      .bind(now, cmd.id, owner, now - QUOTE_MS).run();
  } else if (cmd.action === "refund") {
    changed = await db.prepare(`UPDATE sandbox_orders SET refunded = ?
        WHERE id = ? AND owner = ? AND paid IS NOT NULL AND delivered IS NULL AND refunded IS NULL`)
      .bind(now, cmd.id, owner).run();
  } else {
    changed = await db.prepare(`UPDATE sandbox_orders SET delivered = ?
        WHERE id = ? AND owner = ? AND paid IS NOT NULL AND delivered IS NULL
        AND refunded IS NULL AND cost <= ${available}`)
      .bind(simulatedDelivery, cmd.id, owner, owner, owner).run();
  }
  if (!changed.meta.changes) {
    const order = await db.prepare(selectOrders + " AND id = ?").bind(owner, cmd.id).first<Order>();
    if (!order) return error("This order could not be found.", 404);
    if (cmd.action === "retry" && !order.delivered && !order.refunded && order.paid) {
      return error("Increase the simulated supplier budget before retrying.", 409);
    }
  }
  return snapshot(owner);
}
