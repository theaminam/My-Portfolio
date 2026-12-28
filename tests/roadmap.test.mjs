import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const roadmapApi = require(path.join(ROOT, "JS", "roadmap.js"));

test("ROADMAP sets Node.js as the primary learning focus with structured phases and 15 backend topics", () => {
  const { ROADMAP } = roadmapApi;
  assert.equal(ROADMAP.primaryFocus, "Node.js");
  assert.equal(ROADMAP.focus.title, "Node.js");
  assert.equal(ROADMAP.focus.phases.length, 4);
  assert.equal(roadmapApi.getTotalTopicCount(), 15);

  const topics = roadmapApi.getAllTopics();
  assert.equal(topics.length, 15);

  const seenIds = new Set();
  for (const t of topics) {
    assert.ok(t.id && !seenIds.has(t.id), `Duplicate or missing topic id: ${t.id}`);
    seenIds.add(t.id);
    assert.ok(t.title.length >= 5);
    assert.ok(t.detail.length >= 15);
  }

  // Verify core Node.js backend topics are present in logical order
  const combined = topics.map((t) => `${t.title} ${t.detail}`).join(" \n ");
  const expectedKeywords = [
    /runtime architecture/i,
    /javascript fundamentals/i,
    /CommonJS.*ES Modules/i,
    /npm.*package\.json/i,
    /Core Node\.js Modules/i,
    /Event Loop/i,
    /File System.*Path/i,
    /HTTP Module/i,
    /Express\.js.*REST API/i,
    /Middleware/i,
    /Error Handling.*Debugging/i,
    /Environment Variables/i,
    /Database Integration/i,
    /Authentication.*Authorization/i,
    /Backend Project/i,
  ];
  for (const re of expectedKeywords) {
    assert.match(combined, re, `Missing expected Node.js roadmap topic: ${re}`);
  }

  // Ensure no unrelated tracks (AI, data science, frontend frameworks) crept in
  assert.doesNotMatch(
    combined,
    /\b(machine learning|data science|deep learning|react|vue|angular|svelte)\b/i
  );
});

test("getPhases filtering and buildRoadmapCodeData stay synchronized", () => {
  assert.equal(roadmapApi.getPhases("all").length, 4);
  assert.equal(roadmapApi.getPhases("foundations").length, 1);
  assert.equal(roadmapApi.getPhases("foundations")[0].topics.length, 4);
  assert.equal(roadmapApi.getPhases("express-apis")[0].topics.length, 4);
  assert.equal(roadmapApi.getPhases("nonexistent").length, 0);

  const codeData = roadmapApi.buildRoadmapCodeData();
  assert.match(codeData.raw, /focus: "Node\.js"/);
  assert.match(codeData.raw, /topics: 15/);
  assert.ok(Array.isArray(codeData.lines) && codeData.lines.length >= 9);
  assert.match(codeData.output, /Focus: Node\.js/);
  assert.match(codeData.output, /15 backend milestones/);
});

test("HTML and scripts synchronize on Node.js focus without stale Web UI focus or innerHTML sinks", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const roadmapJs = fs.readFileSync(path.join(ROOT, "JS", "roadmap.js"), "utf8");
  const scriptJs = fs.readFileSync(path.join(ROOT, "JS", "script.js"), "utf8");

  // No stale Web UI focus or old roadmap.json focus
  assert.doesNotMatch(html, />Web UI</);
  assert.doesNotMatch(scriptJs, /Clean responsive UI & JS/);

  // roadmap.js loaded before script.js
  const roadmapIdx = html.indexOf('src="JS/roadmap.js"');
  const scriptIdx = html.indexOf('src="JS/script.js"');
  assert.ok(roadmapIdx > 0 && scriptIdx > roadmapIdx);

  // Zero innerHTML sinks in roadmap.js
  assert.equal(/\.innerHTML\b/.test(roadmapJs), false);

  // Hero Focus metric and roadmap tab updated
  assert.match(html, /data-focus-value>Node\.js</);
  assert.match(html, /id="tab-roadmap"[\s\S]*?>\s*roadmap\.js\s*</);
});
