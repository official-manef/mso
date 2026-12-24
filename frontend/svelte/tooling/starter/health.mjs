import { readFileSync } from "node:fs";

const healthPath = "/api/backend/health";
const expected = { ok: true, stack: "Rust + Axum", version: "1.0.0" };

export function demoProfile(meta, cockpitOrigin) {
  if (meta?.mode !== "demo" || !meta.buildSha || meta.buildSha !== meta.sha || cockpitOrigin) {
    throw new Error("Build the synthetic demo and unset MSO_SVELTE_API_ORIGIN first.");
  }
}

// Check the actual files on disk. A process flag alone does not identify a demo build.
export function requireDemo() {
  const meta = JSON.parse(readFileSync(new URL("../../build/build-meta.json", import.meta.url), "utf8"));
  demoProfile(meta, process.env.MSO_SVELTE_API_ORIGIN);
}

export function starterHealth(request = fetch) {
  return async (req, res, next) => {
    if (req.url?.split("?")[0] !== healthPath) return next();
    const reply = (status, body) => {
      res.writeHead(status, {
        "content-type": "application/json",
        "cache-control": "no-store",
        "x-robots-tag": "noindex",
        ...(status === 405 ? { allow: "GET" } : {}),
      });
      res.end(JSON.stringify(body));
    };
    if (req.method !== "GET") return reply(405, { error: "GET required" });
    try {
      // Only the starter's fixed loopback service. No request headers or search parameters cross over.
      const response = await request("http://127.0.0.1:8788/health", {
        redirect: "error",
        credentials: "omit",
        signal: AbortSignal.timeout(3000),
      });
      const size = Number(response.headers.get("content-length"));
      if (response.status !== 200 || !(size > 0 && size <= 1024)) {
        await response.body?.cancel();
      } else {
        const data = await response.json();
        if (data?.ok === true && data.stack === expected.stack && data.version === expected.version) {
          return reply(200, expected);
        }
      }
    } catch {
      // Keep service errors private.
    }
    reply(502, { error: "Start the local Rust demo API." });
  };
}
