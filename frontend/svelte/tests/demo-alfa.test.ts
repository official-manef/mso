import assert from "node:assert/strict";
import test from "node:test";
import { createDemoFetch } from "../src/lib/demo/demo-adapter.ts";
import { streamAssistant } from "../src/lib/assistant/assistant-api.ts";
import { assignmentCounts } from "../src/lib/assistant/assistant-observations.ts";
import { readInspector, runSavedProfile } from "../src/lib/assistant/assistant-cockpit-api.ts";
import { deleteThreadRecord, listThreads, loadThreadById, renameThreadRecord, saveThreadRecord } from "../src/lib/assistant/assistant-threads-api.ts";

const bridge = { surface: "web" as const, apiBaseOrigin: null };
const signal = () => new AbortController().signal;
function workspace() {
  let requests = 0;
  const offline = createDemoFetch(async () => { requests++; throw Error("Unexpected network"); });
  return { offline, noNetwork: () => assert.equal(requests, 0) };
}

test("fresh Alfa demo has a labeled two-assignment/five-report sample and no invented live sessions", async () => {
  const { offline, noNetwork } = workspace();
  const { threads, status } = await listThreads(signal(), offline, bridge);
  assert.equal(status, "ready"); assert.deepEqual(threads.map(t => t.title), ["Demo: launch review"]);
  const first = await loadThreadById(threads[0]!.id, signal(), offline, bridge);
  assert.ok(first); assert.deepEqual(assignmentCounts(first.messages), { assignments: 2, reports: 5 });
  assert.ok(first.messages.every(x => !x.taskId || x.taskId.startsWith("sample-")));
  assert.equal(first.history.length, 2);
  const info = await readInspector(signal(), offline, bridge);
  assert.deepEqual(info.profiles.map(p => p.name), ["Demo Reviewer", "Demo Editor"]);
  assert.equal(info.tools.length, 5); assert.equal(info.toolsScope, "read");
  assert.equal(info.sessionsStatus, "ready"); assert.deepEqual(info.sessions, []);
  assert.equal(info.cockpit?.model?.provider, "demo"); assert.deepEqual(info.cockpit?.localAgents, []);
  noNetwork();
});

test("two local chat turns parse through the real SSE consumer; output is labeled and never echoes the prompt", async () => {
  const { offline, noNetwork } = workspace(); const secretMarker = "example-private-marker";
  const replies: string[] = [];
  for (const messages of [
    [{ role: "user" as const, text: secretMarker }],
    [{ role: "user" as const, text: secretMarker }, { role: "assistant" as const, text: "One." }, { role: "user" as const, text: "Continue" }],
  ]) {
    let reply = "", done = 0;
    await streamAssistant({ messages, model: "demo/alfa" }, { onText: s => { reply += s; }, onDone: () => done++ }, signal(), offline, bridge);
    assert.equal(done, 1); assert.match(reply, /Offline demo:/); assert.ok(!reply.includes(secretMarker)); replies.push(reply);
  }
  assert.notEqual(replies[0], replies[1]);
  noNetwork();
});

test("profile runs return illustrative steps for confirmed examples; peers and tools cannot dispatch", async () => {
  const { offline, noNetwork } = workspace();
  const run = (id: string, rev = 1) => runSavedProfile({ profileId: id, profileRevision: rev, prompt: "Show an example" }, signal(), offline, bridge);
  const a = await run("demo-reviewer"), b = await run("demo-editor");
  assert.deepEqual([a.toolCalls.length, b.toolCalls.length], [2, 3]); assert.notEqual(a.runId, b.runId);
  assert.match(a.text, /fixed offline example/); assert.ok([...a.toolCalls, ...b.toolCalls].every(t => t.name.startsWith("demo_")));
  await assert.rejects(run("live")); await assert.rejects(run("demo-reviewer", 999));
  const peers = await (await offline("/api/v1/alfa/peers")).json();
  assert.deepEqual(peers, { peers: [{ id: "demo-unpaired", alias: "Unpaired", available: false }] });
  for (const path of ["/api/v1/alfa/peers", "/api/v1/a2a", "/api/v1/agent-tools", "/api/v1/agent-profiles/browser"]) {
    assert.equal((await offline(path, { method: "POST", body: JSON.stringify({ action: "send" }) })).status, 501, path);
  }
  const resources = await (await offline("/api/v1/agent-sessions?view=resources")).json();
  assert.equal(resources.resources.length, 1); // the existing resource example is unaffected
  noNetwork();
});

test("chats remain editable only in their own in-memory instance; missing or oversized input fails", async () => {
  const a = workspace(), b = workspace(), ctx = [a.offline, bridge] as const;
  const record = { id: "thread_test", title: "Only in A", createdAt: 1,
    history: [], messages: [{ id: "mock", role: "user" as const, text: "example" }] };
  assert.ok(await saveThreadRecord(record, signal(), ...ctx));
  assert.equal((await listThreads(signal(), ...ctx)).threads.length, 2);
  assert.equal((await renameThreadRecord(record.id, "Renamed", signal(), ...ctx))?.title, "Renamed");
  assert.equal((await loadThreadById(record.id, signal(), ...ctx))?.messages[0]?.text, "example");
  assert.equal(await loadThreadById(record.id, signal(), b.offline, bridge), null);
  assert.ok(await deleteThreadRecord(record.id, signal(), ...ctx));
  assert.equal((await listThreads(signal(), ...ctx)).threads.length, 1);
  assert.equal((await a.offline("/api/threads", { method: "POST", body: JSON.stringify({ ...record, messages: Array(161).fill(0) }) })).status, 413);
  a.noNetwork(); b.noNetwork();
});
