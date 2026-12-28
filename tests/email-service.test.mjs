import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const emailApi = require(path.join(ROOT, "JS", "email-service.js"));

/* ==========================================================================
   1. Input & Email Validation Tests
   ========================================================================== */
test("isValidEmail accepts standard valid emails and rejects malformed ones", () => {
  const valid = [
    "alex@example.com",
    "first.last+tag@sub.domain.org",
    "  trimmed@company.co.uk  ",
    "dev_123@my-domain.io",
  ];
  for (const addr of valid) {
    assert.equal(emailApi.isValidEmail(addr), true, `Expected valid: ${addr}`);
  }

  const invalid = [
    "",
    "   ",
    null,
    undefined,
    12345,
    "not-an-email",
    "missing@tld",
    "double@@example.com",
    "space in@example.com",
    "a..b@example.com",
    ".leading@example.com",
    "trailing.@example.com",
    "user@.example.com",
    "user@example..com",
    "user@-bad.com",
    "user@bad-.com",
    "user@example.123",
    "user@example.c",
    "a".repeat(65) + "@example.com",
    "user@" + "a".repeat(250) + ".com",
  ];
  for (const addr of invalid) {
    assert.equal(
      emailApi.isValidEmail(addr),
      false,
      `Expected invalid: ${String(addr)}`
    );
  }
});

test("validateContactFields enforces required fields, lengths, newline normalization, and null safety", () => {
  const empty = emailApi.validateContactFields(null);
  assert.equal(empty.valid, false);
  assert.ok(empty.errors.name);
  assert.ok(empty.errors.email);
  assert.ok(empty.errors.message);

  const short = emailApi.validateContactFields({
    name: "A",
    email: "bad..email@test.com",
    message: "Too short",
  });
  assert.equal(short.valid, false);
  assert.match(short.errors.name, /at least 2/);
  assert.match(short.errors.email, /valid email/);
  assert.match(short.errors.message, /at least 10/);

  const valid = emailApi.validateContactFields({
    name: "  Alex Mercer  ",
    email: "  alex@example.com ",
    message: "  Hello Amin,\r\ntesting the Quick Message form!  ",
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.sanitized.name, "Alex Mercer");
  assert.equal(valid.sanitized.email, "alex@example.com");
  assert.equal(
    valid.sanitized.message,
    "Hello Amin,\ntesting the Quick Message form!"
  );
});

/* ==========================================================================
   2. Request Encoding & Defaults (Zero CORS Preflight + 30s Timeout)
   ========================================================================== */
const VALID_PAYLOAD = {
  name: "Alex Mercer",
  email: "alex@example.com",
  message: "Hello Amin, checking your portfolio Quick Message delivery!",
  honey: "",
};

test("default send uses CORS-simple URLSearchParams POST without Content-Type preflight header and 30s timeout", async () => {
  assert.equal(emailApi.DEFAULT_EMAIL_CONFIG.requestFormat, "form");
  assert.equal(emailApi.DEFAULT_EMAIL_CONFIG.timeoutMs, 30000);

  const calls = [];
  const sender = emailApi.createEmailSender({
    endpoint: "https://mock.local/ajax/test",
    recipient: "theaminak@gmail.com",
    isOnlineImpl: () => true,
    isFileProtocolImpl: () => false,
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return {
        ok: true,
        status: 200,
        async text() {
          return JSON.stringify({
            success: "true",
            message: "The email was sent successfully.",
          });
        },
      };
    },
  });

  const result = await sender.send(VALID_PAYLOAD);
  assert.equal(result.ok, true);
  assert.equal(result.code, "SENT");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.headers.Accept, "application/json");
  assert.equal(
    calls[0].init.headers["Content-Type"],
    undefined,
    "Default form mode should not send custom Content-Type so browsers skip OPTIONS preflight"
  );
  assert.ok(calls[0].init.body instanceof URLSearchParams);
  assert.equal(calls[0].init.body.get("name"), "Alex Mercer");
  assert.equal(calls[0].init.body.get("email"), "alex@example.com");
  assert.equal(calls[0].init.body.get("_replyto"), "alex@example.com");
  assert.equal(calls[0].init.body.get("_captcha"), "false");
  assert.match(result.mailtoHref, /^mailto:theaminak@gmail\.com\?subject=/);
});

test("requestFormat:'json' sends application/json POST when configured", async () => {
  const calls = [];
  const sender = emailApi.createEmailSender({
    endpoint: "https://mock.local/api/contact",
    requestFormat: "json",
    isOnlineImpl: () => true,
    isFileProtocolImpl: () => false,
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return {
        ok: true,
        status: 200,
        async json() {
          return { ok: true };
        },
      };
    },
  });

  const result = await sender.send(VALID_PAYLOAD);
  assert.equal(result.ok, true);
  assert.equal(calls[0].init.headers["Content-Type"], "application/json");
  assert.equal(JSON.parse(calls[0].init.body).name, "Alex Mercer");
});

/* ==========================================================================
   3. Provider Errors, File Protocol, HTML Responses, Timeout & Offline
   ========================================================================== */
test("handles activation required, web server required, and file:// protocol honestly", async () => {
  // file:// protocol skips network call immediately
  let fetchCalled = false;
  const fileSender = emailApi.createEmailSender({
    isOnlineImpl: () => true,
    isFileProtocolImpl: () => true,
    fetchImpl: async () => {
      fetchCalled = true;
      throw new Error("should not call fetch on file://");
    },
  });
  const fileRes = await fileSender.send(VALID_PAYLOAD);
  assert.equal(fileRes.ok, false);
  assert.equal(fileRes.code, "FILE_PROTOCOL");
  assert.equal(fileRes.badge, "WEB SERVER REQUIRED");
  assert.equal(fileRes.retryable, false);
  assert.equal(fetchCalled, false);
  assert.ok(fileRes.mailtoHref);
  assert.ok(fileRes.plainDraft);

  // Provider "web server" rejection
  const webServerSender = emailApi.createEmailSender({
    isOnlineImpl: () => true,
    isFileProtocolImpl: () => false,
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({
          success: "false",
          message:
            "Make sure you open this page through a web server, FormSubmit will not work in pages browsed as HTML files.",
        });
      },
    }),
  });
  const wsRes = await webServerSender.send(VALID_PAYLOAD);
  assert.equal(wsRes.ok, false);
  assert.equal(wsRes.code, "WEB_SERVER_REQUIRED");
  assert.equal(wsRes.retryable, false);

  // Provider activation required
  const activationSender = emailApi.createEmailSender({
    isOnlineImpl: () => true,
    isFileProtocolImpl: () => false,
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({
          success: "false",
          message:
            "This form needs Activation. We've sent you an email containing an 'Activate Form' link.",
        });
      },
    }),
  });
  const actRes = await activationSender.send(VALID_PAYLOAD);
  assert.equal(actRes.ok, false);
  assert.equal(actRes.code, "ACTIVATION_REQUIRED");
  assert.equal(actRes.badge, "ACTIVATION PENDING");
  assert.equal(actRes.retryable, true);
});

test("handles HTTP 500, HTTP 524 HTML timeout, HTTP 429, non-object JSON, network error, offline, and AbortError", async () => {
  // Cloudflare 524 HTML error never leaks raw HTML into UI message
  const s524 = emailApi.createEmailSender({
    isOnlineImpl: () => true,
    isFileProtocolImpl: () => false,
    fetchImpl: async () => ({
      ok: false,
      status: 524,
      async text() {
        return "<!DOCTYPE html><html><title>524 A Timeout Occurred</title></html>";
      },
    }),
  });
  const r524 = await s524.send(VALID_PAYLOAD);
  assert.equal(r524.ok, false);
  assert.equal(r524.code, "PROVIDER_UNAVAILABLE");
  assert.equal(r524.retryable, true);
  assert.doesNotMatch(r524.message, /<html|<!DOCTYPE/i);

  // Non-object JSON responses (array, string, null) never crash or falsely succeed
  for (const bodyText of ["[]", '"ok"', "123", "null", "not-json"]) {
    const sOdd = emailApi.createEmailSender({
      isOnlineImpl: () => true,
      isFileProtocolImpl: () => false,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        async text() {
          return bodyText;
        },
      }),
    });
    const res = await sOdd.send(VALID_PAYLOAD);
    assert.equal(res.ok, false, `Expected failure for body: ${bodyText}`);
  }

  // HTTP 429
  const s429 = emailApi.createEmailSender({
    isOnlineImpl: () => true,
    isFileProtocolImpl: () => false,
    fetchImpl: async () => ({
      ok: false,
      status: 429,
      async text() {
        return "{}";
      },
    }),
  });
  const r429 = await s429.send(VALID_PAYLOAD);
  assert.equal(r429.ok, false);
  assert.equal(r429.code, "RATE_LIMITED");
  assert.equal(r429.retryable, true);

  // Network error
  const sNet = emailApi.createEmailSender({
    isOnlineImpl: () => true,
    isFileProtocolImpl: () => false,
    fetchImpl: async () => {
      throw new TypeError("Failed to fetch");
    },
  });
  const rNet = await sNet.send(VALID_PAYLOAD);
  assert.equal(rNet.ok, false);
  assert.equal(rNet.code, "NETWORK_ERROR");
  assert.equal(rNet.retryable, true);

  // Offline
  const sOffline = emailApi.createEmailSender({
    isOnlineImpl: () => false,
    isFileProtocolImpl: () => false,
    fetchImpl: async () => {
      throw new Error("should not call fetch offline");
    },
  });
  const rOffline = await sOffline.send(VALID_PAYLOAD);
  assert.equal(rOffline.ok, false);
  assert.equal(rOffline.code, "OFFLINE");
  assert.equal(rOffline.retryable, true);

  // AbortController timeout
  const sTimeout = emailApi.createEmailSender({
    timeoutMs: 30,
    isOnlineImpl: () => true,
    isFileProtocolImpl: () => false,
    fetchImpl: (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      }),
  });
  const rTimeout = await sTimeout.send(VALID_PAYLOAD);
  assert.equal(rTimeout.ok, false);
  assert.equal(rTimeout.code, "TIMEOUT");
  assert.equal(rTimeout.badge, "TIMED OUT");
  assert.equal(rTimeout.retryable, true);
});

/* ==========================================================================
   4. Duplicate Prevention, Retry After Failure & Honeypot
   ========================================================================== */
test("prevents concurrent and cooldown duplicates, sets non-retryable badge, allows retry after failure, and blocks honeypot", async () => {
  let fetchCount = 0;
  let now = 1000;
  let releaseFirst;

  const sender = emailApi.createEmailSender({
    duplicateCooldownMs: 60000,
    nowImpl: () => now,
    isOnlineImpl: () => true,
    isFileProtocolImpl: () => false,
    fetchImpl: () => {
      fetchCount += 1;
      return new Promise((resolve) => {
        releaseFirst = () =>
          resolve({
            ok: true,
            status: 200,
            async text() {
              return JSON.stringify({ success: "true" });
            },
          });
      });
    },
  });

  const firstPromise = sender.send(VALID_PAYLOAD);
  assert.equal(sender.isBusy(), true);
  const concurrentRes = await sender.send(VALID_PAYLOAD);
  assert.equal(concurrentRes.ok, false);
  assert.equal(concurrentRes.code, "IN_FLIGHT");
  assert.equal(fetchCount, 1);

  releaseFirst();
  const firstRes = await firstPromise;
  assert.equal(firstRes.ok, true);
  assert.equal(sender.isBusy(), false);

  // Duplicate within cooldown
  now += 5000;
  const dupRes = await sender.send(VALID_PAYLOAD);
  assert.equal(dupRes.ok, false);
  assert.equal(dupRes.code, "DUPLICATE_SUBMISSION");
  assert.equal(dupRes.badge, "ALREADY SENT");
  assert.equal(dupRes.retryable, false);
  assert.equal(fetchCount, 1);

  // Allowed after cooldown expires
  now += 61000;
  const thirdPromise = sender.send(VALID_PAYLOAD);
  releaseFirst();
  const thirdRes = await thirdPromise;
  assert.equal(thirdRes.ok, true);
  assert.equal(fetchCount, 2);

  // Honeypot trap blocks without hitting fetch
  const spamRes = await sender.send({
    ...VALID_PAYLOAD,
    message: "Different message text from an automated bot",
    honey: "http://spam.example",
  });
  assert.equal(spamRes.ok, false);
  assert.equal(spamRes.code, "SPAM_BLOCKED");
  assert.equal(spamRes.retryable, false);
  assert.equal(fetchCount, 2);

  // Failed delivery must NOT trigger duplicate block so immediate retry succeeds
  let failOnce = true;
  const retrySender = emailApi.createEmailSender({
    isOnlineImpl: () => true,
    isFileProtocolImpl: () => false,
    fetchImpl: async () => {
      if (failOnce) {
        failOnce = false;
        return { ok: false, status: 503, async text() { return ""; } };
      }
      return {
        ok: true,
        status: 200,
        async text() {
          return JSON.stringify({ success: "true" });
        },
      };
    },
  });
  const failedAttempt = await retrySender.send(VALID_PAYLOAD);
  assert.equal(failedAttempt.ok, false);
  assert.equal(failedAttempt.retryable, true);
  const retryAttempt = await retrySender.send(VALID_PAYLOAD);
  assert.equal(retryAttempt.ok, true);
});

/* ==========================================================================
   5. Project-Wide Asset, Anchor, Form Markup & CSS Integrity Tests
   ========================================================================== */
test("all local HTML, CSS, and JS asset references resolve to existing files", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(ROOT, "CSS", "style.css"), "utf8");
  const js = fs.readFileSync(path.join(ROOT, "JS", "script.js"), "utf8");

  const htmlRefs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((m) => m[1])
    .filter(
      (r) => !r.startsWith("http") && !r.startsWith("mailto:") && !r.startsWith("#")
    );

  const jsSvgRefs = [...js.matchAll(/"(SVG\/[^"]+)"/g)].map((m) => m[1]);

  for (const ref of [...htmlRefs, ...jsSvgRefs]) {
    assert.equal(
      fs.existsSync(path.join(ROOT, ref)),
      true,
      `Missing local asset referenced in HTML/JS: ${ref}`
    );
  }

  const cssUrls = [...css.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.ok(cssUrls.length >= 4, "Expected @font-face URLs in CSS/style.css");
  for (const u of cssUrls) {
    assert.equal(
      fs.existsSync(path.resolve(ROOT, "CSS", u)),
      true,
      `Missing CSS asset: ${u}`
    );
  }
});

test("Quick Message form attributes, anchors, external link security, and global [hidden] rule are intact", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(ROOT, "CSS", "style.css"), "utf8");

  // Form progressive enhancement attributes
  assert.match(
    html,
    /id="contact-form"[\s\S]*?action="https:\/\/formsubmit\.co\/theaminak@gmail\.com"[\s\S]*?method="POST"/
  );

  // Every internal #anchor matches an existing id="..."
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const anchors = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
  assert.ok(anchors.length > 0);
  for (const target of anchors) {
    assert.equal(ids.has(target), true, `Broken internal anchor: #${target}`);
  }

  // No dead href="#" links remain
  assert.equal(/href="#"/.test(html), false, 'Found dead href="#" link');

  // Every target="_blank" link has rel="noopener noreferrer"
  const blankLinks = [...html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)].map(
    (m) => m[0]
  );
  assert.ok(blankLinks.length > 0);
  for (const tag of blankLinks) {
    assert.match(
      tag,
      /rel="noopener noreferrer"/,
      `Missing rel="noopener noreferrer" on: ${tag}`
    );
  }

  // [hidden] must override author display rules like .contact-form { display: flex }
  assert.match(css, /\[hidden\]\s*\{\s*display:\s*none\s*!important;/);
});
