// Run from the repository root, after installing the locked dependencies:
//   node scripts/build-static.mjs && node scripts/build-cloudflare-worker.mjs
// Publish from the Web30 Cloudflare account:
//   npx wrangler deploy outputs/web30-worker.mjs --name web30-energy --compatibility-date 2026-05-15
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const html = await readFile("outputs/Web30.html", "utf8");
const checksum = createHash("sha256").update(html).digest("hex");
const pageHeaders = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "public, max-age=0, must-revalidate",
  ETag: '"' + checksum + '"',
  "X-Content-Type-Options": "nosniff",
};

// This function is included in the Worker together with the page and its headers.
function servePage(request, page, pageHeaders) {
  const path = new URL(request.url).pathname;
  if (path !== "/" && path !== "/index.html") {
    return new Response(request.method === "HEAD" ? null : "Not found", { status: 404 });
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const validators = (request.headers.get("If-None-Match") || "").split(",");
  if (validators.some(value => value.trim().replace(/^W\//, "") === pageHeaders.ETag || value.trim() === "*")) {
    return new Response(null, { status: 304, headers: pageHeaders });
  }
  return new Response(request.method === "HEAD" ? null : page, { headers: pageHeaders });
}

// Short literals keep the generated module editable in the Cloudflare dashboard.
const parts = html.match(/[\s\S]{1,1500}/gu) || [];
const worker = [
  "// Web30 public site, built from wbe30io-tech/wb330-trx.",
  "const pageHeaders = " + JSON.stringify(pageHeaders, null, 2) + ";",
  "const page = [",
  parts.map(part => "  " + JSON.stringify(part)).join(",\n"),
  '].join("");',
  servePage.toString(),
  "export default { fetch(request) { return servePage(request, page, pageHeaders); } };",
  "",
].join("\n");
await writeFile("outputs/web30-worker.mjs", worker);
console.log("Built outputs/web30-worker.mjs for page SHA-256", checksum);
