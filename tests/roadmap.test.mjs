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

test("ROADMAP keeps existing 4-key structure with Node.js backend topics inside focus", () => {
  const { ROADMAP } = roadmapApi;
  assert.equal(ROADMAP.primaryFocus, "Node.js");
  assert.equal(ROADMAP.method, "Build, break, improve");
  assert.equal(ROADMAP.liveProjects, 2);
  assert.equal(ROADMAP.openToCollaborate, true);
  assert.ok(Array.isArray(ROADMAP.focus) && ROADMAP.focus.length === 6);

  const combined = ROADMAP.focus.join(" | ");
  const expectedKeywords = [
    /Node\.js Runtime & Architecture/i,
    /CommonJS.*ES Modules.*npm/i,
    /Core Modules.*FS.*Path.*Event Loop/i,
    /HTTP Servers.*Express.*REST APIs/i,
    /Middleware.*Error Handling/i,
    /Databases.*Auth.*Authorization/i,
  ];
  for (const re of expectedKeywords) {
    assert.match(combined, re, `Missing expected Node.js focus topic: ${re}`);
  }
});

test("buildRoadmapCodeData produces valid JSON matching existing roadmap keys", () => {
  const codeData = roadmapApi.buildRoadmapCodeData();
  const parsed = JSON.parse(codeData.raw);

  assert.deepEqual(Object.keys(parsed), [
    "focus",
    "method",
    "liveProjects",
    "openToCollaborate",
  ]);
  assert.equal(parsed.focus.length, 6);
  assert.equal(parsed.method, "Build, break, improve");
  assert.equal(parsed.liveProjects, 2);
  assert.equal(parsed.openToCollaborate, true);
  assert.ok(Array.isArray(codeData.lines) && codeData.lines.length === 13);
  assert.match(codeData.output, /Focus on Node\.js/);
});

test("HTML has no extra roadmap section and stays synchronized with Node.js focus", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(ROOT, "CSS", "style.css"), "utf8");
  const roadmapJs = fs.readFileSync(path.join(ROOT, "JS", "roadmap.js"), "utf8");

  // Confirm no added roadmap section or unused roadmap panel styles remain
  assert.equal(html.includes('id="nodejs-roadmap"'), false);
  assert.equal(css.includes(".roadmap-panel"), false);

  // Confirm existing Focus areas updated to Node.js without stale Web UI
  assert.doesNotMatch(html, />Web UI</);
  assert.match(html, /data-focus-value>Node\.js</);
  assert.match(html, /id="tab-roadmap"[\s\S]*?>\s*roadmap\.js\s*</);

  // Confirm roadmap.js loads before script.js and has zero innerHTML
  assert.ok(
    html.indexOf('src="JS/roadmap.js"') < html.indexOf('src="JS/script.js"')
  );
  assert.equal(/\.innerHTML\b/.test(roadmapJs), false);
});
