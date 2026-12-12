"use client";

import type { Command, Snapshot } from "@/lib/rentals";
import { Web30 } from "./web30";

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

export default function Home() {
  return <Web30 request={callApi} />;
}
