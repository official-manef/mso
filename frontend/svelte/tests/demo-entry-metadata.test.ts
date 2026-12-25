import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { publicDemoEntryMetadata, writePublicDemoEntryMetadata } from "../tooling/demo-entry-metadata.mjs";

const template = readFileSync(new URL("../src/app.html", import.meta.url), "utf8");
const vite = readFileSync(new URL("../vite.config.js", import.meta.url), "utf8");
const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));

test("demo entry receives an honest static title, description and no-JS link", () => {
  const result = publicDemoEntryMetadata(template, "demo");
  assert.match(result, /<title>MSO: Interactive sample workspace<\/title>/);
  assert.match(result, /name="description" content="[^"]*synthetic sample data[^"]*"/);
  assert.match(result, /property="og:description" content="[^"]*not a live host[^"]*"/);
  assert.match(result, /<noscript>[\s\S]*synthetic sample data[\s\S]*https:\/\/manef.dev\/mso\/install[\s\S]*<\/noscript>/);
  assert.equal((result.match(/name="robots"/g) ?? []).length, 1);
  assert.match(result, /name="robots" content="noindex, nofollow"/);
  assert.match(result, /%sveltekit\.head%/);
  assert.match(result, /%sveltekit\.body%/);
  assert.equal(publicDemoEntryMetadata(result, "demo"), result);
  assert.throws(() => publicDemoEntryMetadata(result.replace('content="noindex, nofollow"', 'content="index, follow"'), "demo"), /noindex/);
});

test("installed mode is byte-identical and does not require a file", () => {
  for (const mode of ["production", "development", "test", undefined]) {
    assert.equal(publicDemoEntryMetadata(template, mode), template);
    assert.doesNotThrow(() => writePublicDemoEntryMetadata("/does-not-exist", mode));
  }
});

test("demo rejects missing noindex, duplicate metadata and malformed HTML", () => {
  assert.throws(() => publicDemoEntryMetadata(template.replace('content="noindex, nofollow"', 'content="index, follow"'), "demo"), /noindex/);
  assert.throws(() => publicDemoEntryMetadata(template.replace("</head>", "<title>Existing</title></head>"), "demo"), /already has/);
  assert.throws(() => publicDemoEntryMetadata(template.replace("</head>", '<meta name="description" content="Existing"></head>'), "demo"), /already has/);
  assert.throws(() => publicDemoEntryMetadata(template.replace("</body>", ""), "demo"), /boundaries/);
});

test("adapter writes only the generated index and only in demo mode", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "mso-demo-head-"));
  try {
    const index = path.join(dir, "index.html");
    const other = path.join(dir, "other.html");
    writeFileSync(index, template); writeFileSync(other, template);
    writePublicDemoEntryMetadata(dir, "production");
    assert.equal(readFileSync(index, "utf8"), template);
    writePublicDemoEntryMetadata(dir, "demo");
    assert.equal(readFileSync(index, "utf8"), publicDemoEntryMetadata(template, "demo"));
    assert.equal(readFileSync(other, "utf8"), template);
    assert.match(vite, /await inner\.adapt\(builder\);\s*writePublicDemoEntryMetadata\(BUILD_DIR, meta\.mode\);/);
    assert.match(vite, /process\.env\.MSO_DEMO_MODE === "1" \? "demo" : mode/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("demo keeps noindex header, CSP and private service exclusion", () => {
  assert.equal(config.routes[0].headers["X-Robots-Tag"], "noindex");
  assert.match(config.routes[0].headers["Content-Security-Policy"], /connect-src 'self';/);
  const fallback = config.routes.find((r: { dest?: string }) => r.dest === "/index.html");
  assert.deepEqual(fallback.methods, ["GET", "HEAD"]);
  const rx = new RegExp("^" + fallback.src + "$");
  for (const route of ["/api", "/api/health", "/mcp", "/oauth", "/.well-known", "/a2a", "/unrecognized"]) assert.equal(rx.test(route), false, route);
});
