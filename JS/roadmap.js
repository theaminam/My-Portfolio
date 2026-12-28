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
    focus: "Node.js Backend Development",
    summary:
      "Focused on Node.js backend development — building APIs, working with databases, and mastering server-side JavaScript.",
    method: "Build, break, improve",
    liveProjects: 2,
    openToCollaborate: true,
  });

  function buildRoadmapCodeData() {
    const raw = [
      "{",
      `  "focus": "${ROADMAP.focus}",`,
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
        { text: " " },
        { cls: "tok-str", text: `"${ROADMAP.focus}"` },
        { text: "," },
      ],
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

    const output = `Roadmap loaded: Focus on ${ROADMAP.focus} — ${ROADMAP.liveProjects} live projects deployed.`;

    return { raw, lines, output };
  }

  return {
    ROADMAP,
    buildRoadmapCodeData,
  };
});
