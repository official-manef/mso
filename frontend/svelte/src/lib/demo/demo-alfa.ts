import { json } from "./demo-fs.ts";
import { SAMPLE_PROFILES, sampleThread } from "./demo-alfa-sample.ts";
import type { ThreadSummary } from "../assistant/assistant-types.ts";

type Input = Record<string, unknown>;
type Thread = ThreadSummary & { messages: unknown[]; history: unknown[] };
const unavailable = () => json({ error: "This action is not available in the offline demo.", demo: true }, 501);
const absent = () => json({ error: "Demo chat not found." }, 404);
const invalid = () => json({ error: "Invalid demo input." }, 400);
const compact = ({ id, title, createdAt, updatedAt }: Thread): ThreadSummary => ({ id, title, createdAt, updatedAt });
const validId = (v: unknown): v is string => typeof v === "string" && /^[a-z\d][a-z\d_-]{0,95}$/i.test(v);
const titleOf = (v: unknown) => typeof v === "string" ? v.trim().slice(0, 120) : "";
const profiles = SAMPLE_PROFILES.map(p => ({ id: p.id, enabled: true, revision: 1, config: {
  name: p.name, runtime: "mso-readonly", model: { provider: "demo", model: "alfa" },
  instructions: "This profile returns a fixed example in your browser. It does not run a real agent.",
  tools: [...p.reports],
} }));
const tools = SAMPLE_PROFILES.flatMap(p => p.reports.map(name => ({
  name, scope: "read", description: "Illustrative report in the offline sample; no host tool is called.",
})));

export function createDemoAlfa() {
  const example = sampleThread();
  const threads = new Map<string, Thread>([[example.id, example]]);
  let nextRun = 0;
  // Everything is scoped to this createDemoFetch instance. Closing/reloading the page resets it.
  async function threadRequest(method: string, query: URLSearchParams, read: () => Promise<Input>) {
    const id = query.get("id");
    if (method === "GET") return id === null ? json({ threads: [...threads.values()].map(compact).sort((a, b) => b.updatedAt - a.updatedAt) })
      : threads.has(id) ? json(threads.get(id)) : absent();
    if (method === "DELETE") return id && threads.delete(id) ? json({ ok: true }) : absent();
    if (method !== "POST" && method !== "PATCH") return unavailable();
    const body = await read(), title = titleOf(body.title);
    if (!validId(body.id) || !title) return invalid();
    const prev = threads.get(body.id), now = Date.now();
    if (method === "PATCH") {
      if (!prev) return absent();
      const updated = { ...prev, title, updatedAt: now };
      threads.set(body.id, updated);
      return json({ thread: compact(updated) });
    }
    if (!Array.isArray(body.messages) || !Array.isArray(body.history)) return invalid();
    if (body.messages.length > 160 || body.history.length > 160 || JSON.stringify(body).length > 262144)
      return json({ error: "Demo chat is too large." }, 413);
    if (!prev && threads.size >= 24) return json({ error: "Demo chat limit reached." }, 409);
    threads.set(body.id, { id: body.id, title, messages: body.messages, history: body.history,
      createdAt: prev?.createdAt ?? now, updatedAt: now });
    return json({ ok: true });
  }
  return async (path: string, method: string, query: URLSearchParams, read: () => Promise<Input>): Promise<Response | null> => {
    switch (path) {
      case "/api/threads": return threadRequest(method, query, read);
      case "/api/assistant": {
        if (method !== "POST") return unavailable();
        const body = await read();
        if (!Array.isArray(body.messages) || !body.messages.length) return invalid();
        const reply = body.messages.length > 1
          ? "Offline demo: open Inspector for this chat, or try @Demo Editor for a simulated copy review. No live agent was contacted."
          : "Offline demo: choose “Demo: launch review” in Chats to see two sample assignments and five reports. You can also try @Demo Reviewer. Your message stays in this browser.";
        return new Response(`event: delta\ndata: ${JSON.stringify(reply)}\n\nevent: done\ndata: {}\n\n`,
          { headers: { "content-type": "text/event-stream", "cache-control": "no-store" } });
      }
      case "/api/v1/agent-profiles": return method === "GET" ? json({ store: { profiles } }) : unavailable();
      case "/api/v1/agent-tools": return method === "GET" ? json({ maxScope: "read", tools }) : unavailable();
      case "/api/v1/alfa/cockpit": return method === "GET" ? json({
        model: { provider: "demo", model: "alfa" }, localAgents: [], projects: { total: 0 }, sessions: [],
      }) : unavailable();
      case "/api/v1/alfa/peers": return method === "GET" ? json({
        peers: [{ id: "demo-unpaired", alias: "Unpaired", available: false }],
      }) : unavailable();
      case "/api/v1/agent-sessions": return method === "GET" && !query.has("view") ? json({ sessions: [] }) : null;
      case "/api/v1/agent-profiles/run": {
        if (method !== "POST") return unavailable();
        const body = await read(), profile = SAMPLE_PROFILES.find(p => p.id === body.profileId);
        if (!profile || body.profileRevision !== 1 || typeof body.prompt !== "string" || !body.prompt.trim()) return invalid();
        const runId = `demo-local-run-${++nextRun}`;
        return json({ runId, profileId: profile.id, profileRevision: 1, status: "completed", rounds: 1,
          text: `${profile.result} This is a fixed offline example, not a live agent result.`,
          toolCalls: profile.reports.map(name => ({ name, ok: true })) });
      }
      default: return null;
    }
  };
}
