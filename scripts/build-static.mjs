import { build } from "vite";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { deflateRawSync, crc32 } from "node:zlib";
import { createHash } from "node:crypto";

// Bundle the quote calculator and its local storage adapter. A single HTML file
// can be served by any static host or opened locally, without credentials or a server.
const out = await build({
  configFile: false, publicDir: false, logLevel: "error",
  resolve: { alias: { "@": resolve(".") } },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  oxc: { jsx: { runtime: "automatic" } },
  build: {
    write: false, minify: true, target: "es2020", modulePreload: false,
    lib: { entry: resolve("static/main.tsx"), name: "Web30", formats: ["iife"] },
  },
});
const chunks = [out].flat().flatMap(item => item.output).filter(item => item.type === "chunk");
if (chunks.length !== 1) throw Error("The site must have a single JavaScript bundle.");
const inline = async (file, type) => "data:" + type + ";base64," + (await readFile("public/" + file)).toString("base64");
const artFiles = ["tron-network.webp", "energy-guide.webp", "bandwidth.webp", "transfer.webp"];
const [logo, artwork, font, baseStyles, networkStyles, license] = await Promise.all([
  inline("favicon.svg", "image/svg+xml"),
  Promise.all(artFiles.map(file => inline(file, "image/webp"))),
  inline("geist-latin.woff2", "font/woff2"),
  readFile("app/globals.css", "utf8"), readFile("app/network.css", "utf8"),
  readFile("public/geist-LICENSE.txt", "utf8"),
]);
const css = [baseStyles, networkStyles].join("\n");
let code = chunks[0].code.replaceAll("/favicon.svg", logo).replace(/<\/script/gi, "<\\/script");
for (const [index, file] of artFiles.entries()) {
  const source = "/" + file;
  if (!code.includes(source)) throw Error("Missing browser artwork: " + file);
  code = code.replaceAll(source, artwork[index]);
}
if (code.includes("/api/rentals") || code.includes("X-Web30-Guest")) throw Error("Wrong browser bundle.");
const html = [
  "<!doctype html>", '<html lang="en"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<meta name="theme-color" content="#08090a">',
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; img-src data:; font-src data:; connect-src \'none\'; base-uri \'none\'; form-action \'none\'">',
  "<title>Web30 | TRON Energy Rental</title>",
  '<meta name="description" content="Estimate TRON Energy rental costs for USDT transfers. Compare one-hour packages and save quotes with Web30.">',
  '<link rel="icon" href="' + logo + '">',
  "<style>" + css.replaceAll("/geist-latin.woff2", font) + "\n/* " + license.replaceAll("*/", "* /") + " */</style>",
  '</head><body><div id="root"></div><noscript>Enable JavaScript in your browser to use Web30.</noscript>',
  "<script>" + code + "</script></body></html>",
].join("\n");

// Reproducible direct-upload package. Only the public application is included.
function zipHome(html) {
  const name = Buffer.from("index.html");
  const raw = Buffer.from(html);
  const data = deflateRawSync(raw, { level: 9 });
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(8, 8);
  local.writeUInt16LE(0x21, 12);
  local.writeUInt32LE(crc32(raw), 14);
  local.writeUInt32LE(data.byteLength, 18);
  local.writeUInt32LE(raw.byteLength, 22);
  local.writeUInt16LE(name.length, 26);
  const header = Buffer.alloc(46);
  header.writeUInt32LE(0x02014b50, 0);
  header.writeUInt16LE(20, 4);
  local.copy(header, 6, 4);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(header.length + name.length, 12);
  end.writeUInt32LE(local.length + name.length + data.length, 16);
  return Buffer.concat([local, name, data, header, name, end]);
}
const sha = createHash("sha256").update(html).digest("hex");
const filename = "Web30-" + sha.slice(0, 10) + ".zip";
await Promise.all([mkdir("public/release", { recursive: true }), mkdir("outputs", { recursive: true })]);
await writeFile("outputs/Web30.html", html);
await writeFile("public/release/" + filename, zipHome(html));
const downloads = [
  '<!doctype html><html lang="en"><meta charset="UTF-8"><meta name="robots" content="noindex">',
  '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Web30 | Static release</title>',
  '<body style="color:#fff;background:#090a0b;font:18px system-ui;padding:8%"><h1>Web30</h1><p>TRON Energy Rental</p>',
  '<a style="color:#bdff43" download="' + filename + '" href="/release/' + filename + '">Download Web30 ZIP</a></body></html>',
].join("\n");
await writeFile("public/release/index.html", downloads);
console.log(filename, sha);
