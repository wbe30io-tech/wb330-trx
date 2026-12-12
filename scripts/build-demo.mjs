import { build } from "vite";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";

// Bundle the same rental UI with a separate in-browser simulator. A single HTML file
// can be served by any static host or opened locally, without credentials or a server.
const out = await build({
  configFile: false, publicDir: false, logLevel: "error",
  resolve: { alias: { "@": resolve(".") } },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  oxc: { jsx: { runtime: "automatic" } },
  build: {
    write: false, minify: true, target: "es2020", modulePreload: false,
    lib: { entry: resolve("demo/main.tsx"), name: "Web30Demo", formats: ["iife"] },
  },
});
const chunks = [out].flat().flatMap(item => item.output).filter(item => item.type === "chunk");
if (chunks.length !== 1) throw Error("The demo must have a single JavaScript bundle.");
const inline = async (file, type) => "data:" + type + ";base64," + (await readFile("public/" + file)).toString("base64");
const [logo, art, font, css, license] = await Promise.all([
  inline("favicon.svg", "image/svg+xml"), inline("energy.webp", "image/webp"),
  inline("geist-latin.woff2", "font/woff2"), readFile("app/globals.css", "utf8"),
  readFile("public/geist-LICENSE.txt", "utf8"),
]);
const code = chunks[0].code.replaceAll("/favicon.svg", logo).replaceAll("/energy.webp", art).replace(/<\/script/gi, "<\\/script");
if (code.includes("/api/rentals") || code.includes("X-Web30-Guest") || !code.includes(art)) throw Error("Wrong browser bundle.");
const html = [
  "<!doctype html>", '<html lang="en"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<meta name="theme-color" content="#08090a">',
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; img-src data:; font-src data:; connect-src \'none\'; base-uri \'none\'; form-action \'none\'">',
  "<title>Web30 | TRON Energy Rental</title>",
  '<meta name="description" content="Try energy rental for USDT transfers in the Web30 sandbox. Sample addresses and simulated orders only.">',
  '<link rel="icon" href="' + logo + '">',
  "<style>" + css.replaceAll("/geist-latin.woff2", font) + "\n/* " + license.replaceAll("*/", "* /") + " */</style>",
  '</head><body><div id="root"></div><noscript>Enable JavaScript in your browser to try Web30.</noscript>',
  "<script>" + code + "</script></body></html>",
].join("\n");
await mkdir("public/demo", { recursive: true });
await writeFile("public/demo/index.html", html);
// Immutable content checks for independent hosts use SHA-256 of the raw HTML.
await writeFile("public/demo/Web30.html.gz", gzipSync(html, { level: 9 }));
console.log("Standalone Web30 browser demo ready, " + Buffer.byteLength(html) + " bytes.");
