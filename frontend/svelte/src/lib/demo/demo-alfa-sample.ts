// Synthetic examples only. Nothing here connects a model, browser profile, or peer.
import { EPOCH } from "./demo-fixtures.ts";
import type { AssistantMessage, ThreadRecord } from "../assistant/assistant-types.ts";

export const SAMPLE_MODEL = "demo/alfa";
export const SAMPLE_PROFILES = [
  { id: "demo-reviewer", name: "Demo Reviewer", prompt: "Compare the sample launch note with its source list.",
    result: "Sample review: the draft names its source and its two reference links are listed.",
    reports: ["demo_review_sources", "demo_check_links"] },
  { id: "demo-editor", name: "Demo Editor", prompt: "Edit the sample headline and the release checklist.",
    result: "Sample edit: the headline is shorter and the release checklist has a clear next step.",
    reports: ["demo_read_outline", "demo_edit_headline", "demo_check_checklist"] },
] as const;

export function sampleThread(): ThreadRecord {
  const start = EPOCH, id = "demo-launch-review";
  const chat = [
    { role: "user" as const, text: "How would two agents review a launch note?" },
    { role: "assistant" as const, text: "Here is a worked example: a reviewer checks the sources, then an editor tightens the copy. Open the reports below to inspect each step. No live agent ran." },
  ];
  const messages: AssistantMessage[] = chat.map((turn, i) => ({
    ...turn, id: `sample-chat-${i}`, createdAt: start + i * 1000,
    ...(i === 1 ? { updatedAt: start + 1000, status: "completed", model: SAMPLE_MODEL } : {}),
  }));
  SAMPLE_PROFILES.forEach((profile, index) => {
    const time = start + (index + 1) * 60_000;
    const recipient = { kind: "agent" as const, id: profile.id, label: profile.name };
    const run = `sample-run-${index + 1}`;
    messages.push(
      { id: `${run}-request`, role: "user", recipient, text: profile.prompt, createdAt: time },
      { id: `${run}-response`, role: "assistant", recipient, profileName: profile.name,
        text: profile.result, status: "completed", taskId: run, createdAt: time + 1000, updatedAt: time + 1400,
        model: SAMPLE_MODEL, toolCalls: profile.reports.map((name, n) => ({ name, id: `${run}-step-${n}`, status: "done" })),
      },
    );
  });
  return { id, title: "Demo: launch review", createdAt: start, updatedAt: start + 122_000, messages, history: chat };
}
