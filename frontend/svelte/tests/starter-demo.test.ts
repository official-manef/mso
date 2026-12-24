import assert from "node:assert/strict";
import test from "node:test";
import { demoProfile, starterHealth } from "../tooling/starter/health.mjs";

const meta = { mode: "demo", sha: "abc", buildSha: "abc" };
const payload = { ok: true, stack: "Rust + Axum", version: "1.0.0" };
const path = "/api/backend/health";

test("a demo preview requires a real demo artifact and no cockpit proxy", () => {
  demoProfile(meta, undefined);
  assert.throws(() => demoProfile({ ...meta, mode: "production" }, undefined));
  assert.throws(() => demoProfile({ ...meta, buildSha: "different" }, undefined));
  assert.throws(() => demoProfile(meta, "http://127.0.0.1:9999"));
});

async function check(method: string, url: string, request: typeof fetch) {
  let status = 0;
  let data;
  const res = {
    writeHead(code: number, headers: Record<string, string>) {
      status = code;
      assert.equal(headers["cache-control"], "no-store");
    },
    end(body: string) { data = JSON.parse(body); },
  };
  await starterHealth(request)({ method, url, headers: { cookie: "fixture" } }, res, () => { status = -1; });
  return { status, data };
}

test("only GET health reaches the starter, with filtered input and output", async () => {
  let calls = 0;
  const request: typeof fetch = async (input, init) => {
    calls++;
    assert.equal(input, "http://127.0.0.1:8788/health");
    assert.equal(init?.redirect, "error");
    assert.equal(init?.credentials, "omit");
    assert.equal(init?.headers, undefined);
    const value = JSON.stringify({ ...payload, extra: true });
    return new Response(value, { headers: { "content-length": String(value.length) } });
  };
  assert.equal((await check("GET", "/api/health", request)).status, -1);
  assert.equal((await check("POST", path, request)).status, 405);
  assert.equal(calls, 0);
  assert.deepEqual(await check("GET", path + "?test=1", request), { status: 200, data: payload });
  assert.equal(calls, 1);
});

test("the preview rejects invalid, unbounded or unavailable responses", async () => {
  for (const response of [
    Response.json(payload), new Response("{}", { headers: { "content-length": "2" } }),
    new Response("x".repeat(1200), { headers: { "content-length": "1200" } }),
    new Response("private", { status: 500 }),
  ]) {
    assert.equal((await check("GET", path, async () => response)).status, 502);
  }
  const result = await check("GET", path, async () => { throw new Error("private"); });
  assert.deepEqual(result, { status: 502, data: { error: "Start the local Rust demo API." } });
});
