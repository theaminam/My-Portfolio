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

test("ROADMAP keeps concise Node.js Backend Development focus with exact 4-key structure", () => {
  const { ROADMAP } = roadmapApi;
  assert.equal(ROADMAP.primaryFocus, "Node.js");
  assert.equal(ROADMAP.focus, "Node.js Backend Development");
  assert.equal(ROADMAP.method, "Build, break, improve");
  assert.equal(ROADMAP.liveProjects, 2);
  assert.equal(ROADMAP.openToCollaborate, true);
});

test("buildRoadmapCodeData produces concise 6-line JSON matching existing roadmap keys", () => {
  const codeData = roadmapApi.buildRoadmapCodeData();
  const parsed = JSON.parse(codeData.raw);

  assert.deepEqual(Object.keys(parsed), [
    "focus",
    "method",
    "liveProjects",
    "openToCollaborate",
  ]);
  assert.equal(parsed.focus, "Node.js Backend Development");
  assert.equal(parsed.method, "Build, break, improve");
  assert.equal(parsed.liveProjects, 2);
  assert.equal(parsed.openToCollaborate, true);
  assert.equal(codeData.lines.length, 6);
  assert.match(codeData.output, /Focus on Node\.js Backend Development/);
});

test("HTML has no extra roadmap section and stays synchronized with Node.js focus", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(ROOT, "CSS", "style.css"), "utf8");
  const roadmapJs = fs.readFileSync(path.join(ROOT, "JS", "roadmap.js"), "utf8");

  assert.equal(html.includes('id="nodejs-roadmap"'), false);
  assert.equal(css.includes(".roadmap-panel"), false);
  assert.doesNotMatch(html, />Web UI</);
  assert.match(html, /data-focus-value>Node\.js</);
  assert.match(html, /id="tab-roadmap"[\s\S]*?>\s*roadmap\.js\s*</);
  assert.ok(
    html.indexOf('src="JS/roadmap.js"') < html.indexOf('src="JS/script.js"')
  );
  assert.equal(/\.innerHTML\b/.test(roadmapJs), false);
});
