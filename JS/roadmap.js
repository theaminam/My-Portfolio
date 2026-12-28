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
    tagline: "Backend Development with Node.js",
    summary:
      "Structured backend learning path moving from Node.js runtime internals and core modules to Express REST APIs, databases, authentication, and practical projects.",
    method: "Build, break, improve",
    liveProjects: 2,
    openToCollaborate: true,
    focus: Object.freeze({
      id: "nodejs-backend",
      title: "Node.js",
      subtitle: "Primary Learning Focus — Backend Engineering",
      phases: Object.freeze([
        Object.freeze({
          id: "foundations",
          order: "01",
          title: "Runtime & Foundations",
          topics: Object.freeze([
            Object.freeze({
              id: "node-runtime-architecture",
              title: "Introduction to Node.js & Runtime Architecture",
              detail:
                "V8 engine, libuv, single-threaded non-blocking I/O, and server-side JavaScript execution.",
            }),
            Object.freeze({
              id: "js-backend-fundamentals",
              title: "Backend JavaScript Fundamentals",
              detail:
                "Closures, scope, ES6+ patterns, structured data handling, and clean error semantics.",
            }),
            Object.freeze({
              id: "module-systems",
              title: "Node.js Modules (CommonJS & ES Modules)",
              detail:
                "require/module.exports vs import/export, module resolution, and modular code structure.",
            }),
            Object.freeze({
              id: "npm-package-management",
              title: "npm, package.json & Dependency Management",
              detail:
                "Semantic versioning, lockfiles, npm scripts, runtime vs dev dependencies, and audits.",
            }),
          ]),
        }),
        Object.freeze({
          id: "core-async",
          order: "02",
          title: "Core Modules & Async",
          topics: Object.freeze([
            Object.freeze({
              id: "core-node-modules",
              title: "Core Node.js Modules",
              detail:
                "Working with built-in modules including events, os, url, crypto, buffers, and streams.",
            }),
            Object.freeze({
              id: "async-event-loop",
              title: "Asynchronous Programming & the Event Loop",
              detail:
                "Callbacks, Promises, async/await, microtasks vs timers, and non-blocking concurrency.",
            }),
            Object.freeze({
              id: "fs-and-path-apis",
              title: "File System & Path APIs",
              detail:
                "Cross-platform paths with path, async fs/promises I/O, and streaming larger files safely.",
            }),
            Object.freeze({
              id: "http-servers",
              title: "HTTP Module & Building HTTP Servers",
              detail:
                "Handling requests/responses, status codes, headers, routing, and JSON with node:http.",
            }),
          ]),
        }),
        Object.freeze({
          id: "express-apis",
          order: "03",
          title: "Express.js & REST APIs",
          topics: Object.freeze([
            Object.freeze({
              id: "express-rest-apis",
              title: "Express.js & REST API Development",
              detail:
                "Resource-oriented routing, HTTP verbs, params/queries, validation, and predictable JSON APIs.",
            }),
            Object.freeze({
              id: "middleware-req-res",
              title: "Middleware & Request/Response Handling",
              detail:
                "Custom middleware chains, body parsing, CORS headers, rate limiting, and modular routers.",
            }),
            Object.freeze({
              id: "error-handling-debugging",
              title: "Error Handling & Debugging",
              detail:
                "Centralized error middleware, async error propagation, structured logging, and debugging.",
            }),
            Object.freeze({
              id: "env-and-configuration",
              title: "Environment Variables & Configuration",
              detail:
                "Managing .env secrets securely, validating startup config, and dev/prod separation.",
            }),
          ]),
        }),
        Object.freeze({
          id: "data-auth-projects",
          order: "04",
          title: "Data, Auth & Projects",
          topics: Object.freeze([
            Object.freeze({
              id: "database-integration",
              title: "Database Integration",
              detail:
                "Data modeling, parameterized queries, migrations, connection pooling, and CRUD persistence.",
            }),
            Object.freeze({
              id: "auth-and-authorization",
              title: "Authentication & Authorization",
              detail:
                "Password hashing, JWT/session workflows, protected middleware, and role-based access.",
            }),
            Object.freeze({
              id: "backend-projects",
              title: "Backend Project Development",
              detail:
                "Designing, testing, and shipping complete Node.js APIs with real-world reliability.",
            }),
          ]),
        }),
      ]),
    }),
  });

  function getTotalTopicCount() {
    return ROADMAP.focus.phases.reduce(
      (sum, phase) => sum + phase.topics.length,
      0
    );
  }

  function getPhases(filterId) {
    if (!filterId || filterId === "all") {
      return ROADMAP.focus.phases;
    }
    return ROADMAP.focus.phases.filter((phase) => phase.id === filterId);
  }

  function getAllTopics() {
    const list = [];
    ROADMAP.focus.phases.forEach((phase) => {
      phase.topics.forEach((topic) => {
        list.push(
          Object.assign({}, topic, {
            phaseId: phase.id,
            phaseOrder: phase.order,
            phaseTitle: phase.title,
          })
        );
      });
    });
    return list;
  }

  function buildRoadmapCodeData() {
    const totalTopics = getTotalTopicCount();
    const phaseTitles = ROADMAP.focus.phases.map((p) => p.title);
    const shortTrack = "Node.js Backend";

    const raw = [
      "const roadmap = {",
      `  focus: "${ROADMAP.primaryFocus}",`,
      `  track: "${shortTrack}",`,
      `  phases: [`,
      ...phaseTitles.map(
        (title, idx) =>
          `    "${title}"${idx < phaseTitles.length - 1 ? "," : ""}`
      ),
      "  ],",
      `  topics: ${totalTopics},`,
      `  method: "${ROADMAP.method}"`,
      "};",
    ].join("\n");

    const lines = [
      [
        { cls: "tok-kw", text: "const" },
        { text: " roadmap " },
        { cls: "tok-op", text: "=" },
        { text: " {" },
      ],
      [
        { text: "  focus" },
        { cls: "tok-op", text: ":" },
        { text: " " },
        { cls: "tok-str", text: `"${ROADMAP.primaryFocus}"` },
        { text: "," },
      ],
      [
        { text: "  track" },
        { cls: "tok-op", text: ":" },
        { text: " " },
        { cls: "tok-str", text: `"${shortTrack}"` },
        { text: "," },
      ],
      [
        { text: "  phases" },
        { cls: "tok-op", text: ":" },
        { text: " [" },
      ],
      ...phaseTitles.map((title, idx) => [
        { text: "    " },
        { cls: "tok-str", text: `"${title}"` },
        { text: idx < phaseTitles.length - 1 ? "," : "" },
      ]),
      [{ text: "  ]," }],
      [
        { text: "  topics" },
        { cls: "tok-op", text: ":" },
        { text: " " },
        { cls: "tok-bool", text: String(totalTopics) },
        { text: "," },
      ],
      [
        { text: "  method" },
        { cls: "tok-op", text: ":" },
        { text: " " },
        { cls: "tok-str", text: `"${ROADMAP.method}"` },
      ],
      [{ text: "};" }],
    ];

    const output = `Focus: ${ROADMAP.primaryFocus} — ${ROADMAP.focus.phases.length} phases, ${totalTopics} backend milestones (${phaseTitles.join(" -> ")}).`;

    return { raw, lines, output };
  }

  return {
    ROADMAP,
    getTotalTopicCount,
    getPhases,
    getAllTopics,
    buildRoadmapCodeData,
  };
});
