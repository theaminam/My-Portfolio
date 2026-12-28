(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.PortfolioRoadmap = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const ROADMAP = Object.freeze({
    primaryFocus: "Node.js",
    summary:
      "Focusing on backend development with Node.js — runtime architecture, modules & npm, Event Loop, HTTP servers, Express REST APIs, middleware, databases, and authentication.",
    focus: Object.freeze([
      "Node.js Runtime & Architecture",
      "CommonJS, ES Modules & npm",
      "Core Modules, FS, Path & Event Loop",
      "HTTP Servers, Express & REST APIs",
      "Middleware & Error Handling",
      "Databases, Auth & Authorization",
    ]),
    method: "Build, break, improve",
    liveProjects: 2,
    openToCollaborate: true,
  });

  function buildRoadmapCodeData() {
    const focusItems = ROADMAP.focus;

    const raw = [
      "{",
      '  "focus": [',
      ...focusItems.map(
        (item, idx) =>
          `    "${item}"${idx < focusItems.length - 1 ? "," : ""}`
      ),
      "  ],",
      `  "method": "${ROADMAP.method}",`,
      `  "liveProjects": ${ROADMAP.liveProjects},`,
      `  "openToCollaborate": ${ROADMAP.openToCollaborate}`,
      "}",
    ].join("\n");

    const lines = [
      [{ text: "{" }],
      [
        { text: "  " },
        { cls: "tok-key", text: '"focus"' },
        { cls: "tok-op", text: ":" },
        { text: " [" },
      ],
      ...focusItems.map((item, idx) => [
        { text: "    " },
        { cls: "tok-str", text: `"${item}"` },
        { text: idx < focusItems.length - 1 ? "," : "" },
      ]),
      [{ text: "  ]," }],
      [
        { text: "  " },
        { cls: "tok-key", text: '"method"' },
        { cls: "tok-op", text: ":" },
        { text: " " },
        { cls: "tok-str", text: `"${ROADMAP.method}"` },
        { text: "," },
      ],
      [
        { text: "  " },
        { cls: "tok-key", text: '"liveProjects"' },
        { cls: "tok-op", text: ":" },
        { text: " " },
        { cls: "tok-bool", text: String(ROADMAP.liveProjects) },
        { text: "," },
      ],
      [
        { text: "  " },
        { cls: "tok-key", text: '"openToCollaborate"' },
        { cls: "tok-op", text: ":" },
        { text: " " },
        { cls: "tok-bool", text: String(ROADMAP.openToCollaborate) },
      ],
      [{ text: "}" }],
    ];

    const output = `Roadmap loaded: Focus on ${ROADMAP.primaryFocus} (${focusItems.length} backend milestones) — ${ROADMAP.liveProjects} live projects deployed.`;

    return { raw, lines, output };
  }

  return {
    ROADMAP,
    buildRoadmapCodeData,
  };
});
