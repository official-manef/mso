import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const config = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

test("both Vercel roots serve only the static demo with identical routes and embedding policy", () => {
  const project = config("../vercel.json");
  const root = config("../../../vercel.json");
  assert.equal(project.framework, null);
  assert.equal(project.installCommand, "bun install --frozen-lockfile --ignore-scripts");
  assert.equal(project.buildCommand, "MSO_DEMO_MODE=1 bun run build");
  assert.equal(project.outputDirectory, "build");
  assert.deepEqual(root, {
    ...project,
    installCommand: "cd frontend/svelte && " + project.installCommand,
    buildCommand: "cd frontend/svelte && " + project.buildCommand,
    outputDirectory: "frontend/svelte/" + project.outputDirectory,
  });
});
