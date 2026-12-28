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
      `Expected invalid: ${addr}`
    );
  }
});

test("validateContactFields enforces required fields, lengths, and sanitization", () => {
  const empty = emailApi.validateContactFields({});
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
    message: "  Hello Amin, testing the contact form!  ",
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.sanitized.name, "Alex Mercer");
  assert.equal(valid.sanitized.email, "alex@example.com");
  assert.equal(
    valid.sanitized.message,
    "Hello Amin, testing the contact form!"
  );
});

/* ==========================================================================
   2. Mocked Email Delivery — Success, Error, Timeout, Offline, Duplicate
   ========================================================================== */
const VALID_PAYLOAD = {
  name: "Alex Mercer",
  email: "alex@example.com",
  message: "Hello Amin, checking your portfolio email delivery!",
  honey: "",
};

test("send delivers JSON POST with proper headers and confirms success", async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: true,
      status: 200,
      async json() {
        return { success: "true", message: "The email was sent successfully." };
      },
    };
  };

  const sender = emailApi.createEmailSender({
    endpoint: "https://mock.local/ajax/test",
    recipient: "theaminak@gmail.com",
    fetchImpl: mockFetch,
    isOnlineImpl: () => true,
  });

  const result = await sender.send(VALID_PAYLOAD);
  assert.equal(result.ok, true);
  assert.equal(result.code, "SENT");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://mock.local/ajax/test");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.headers.Accept, "application/json");
  assert.equal(calls[0].init.headers["Content-Type"], "application/json");

  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.name, "Alex Mercer");
  assert.equal(body.email, "alex@example.com");
  assert.equal(body._replyto, "alex@example.com");
  assert.equal(body._captcha, "false");
  assert.match(result.mailtoHref, /^mailto:theaminak@gmail\.com\?subject=/);
});

test("send never reports success when provider returns activation required or success:false", async () => {
  const activationSender = emailApi.createEmailSender({
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      async json() {
        return {
          success: "false",
          message:
            "This form needs Activation. We've sent you an email containing an 'Activate Form' link.",
        };
      },
    }),
    isOnlineImpl: () => true,
  });

  const activationRes = await activationSender.send(VALID_PAYLOAD);
  assert.equal(activationRes.ok, false);
  assert.equal(activationRes.code, "ACTIVATION_REQUIRED");
  assert.match(activationRes.message, /activation/i);

  const rejectedSender = emailApi.createEmailSender({
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      async json() {
        return { success: false, message: "Rejected by provider" };
      },
    }),
    isOnlineImpl: () => true,
  });

  const rejectedRes = await rejectedSender.send(VALID_PAYLOAD);
  assert.equal(rejectedRes.ok, false);
  assert.equal(rejectedRes.code, "PROVIDER_REJECTED");
});

test("send handles HTTP 500, HTTP 429, malformed JSON, network error, offline, and timeout", async () => {
  // HTTP 500
  const s500 = emailApi.createEmailSender({
    fetchImpl: async () => ({
      ok: false,
      status: 500,
      async json() {
        return { message: "Internal Server Error" };
      },
    }),
    isOnlineImpl: () => true,
  });
  const r500 = await s500.send(VALID_PAYLOAD);
  assert.equal(r500.ok, false);
  assert.equal(r500.code, "HTTP_ERROR");

  // HTTP 429
  const s429 = emailApi.createEmailSender({
    fetchImpl: async () => ({
      ok: false,
      status: 429,
      async json() {
        return {};
      },
    }),
    isOnlineImpl: () => true,
  });
  const r429 = await s429.send(VALID_PAYLOAD);
  assert.equal(r429.ok, false);
  assert.equal(r429.code, "RATE_LIMITED");

  // Non-JSON response body with HTTP 200 must NOT falsely succeed
  const sBadJson = emailApi.createEmailSender({
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      async json() {
        throw new SyntaxError("Unexpected token <");
      },
    }),
    isOnlineImpl: () => true,
  });
  const rBadJson = await sBadJson.send(VALID_PAYLOAD);
  assert.equal(rBadJson.ok, false);

  // Network failure
  const sNet = emailApi.createEmailSender({
    fetchImpl: async () => {
      throw new TypeError("Failed to fetch");
    },
    isOnlineImpl: () => true,
  });
  const rNet = await sNet.send(VALID_PAYLOAD);
  assert.equal(rNet.ok, false);
  assert.equal(rNet.code, "NETWORK_ERROR");

  // Offline skips network call entirely
  let fetchCalled = false;
  const sOffline = emailApi.createEmailSender({
    fetchImpl: async () => {
      fetchCalled = true;
      throw new Error("should not call");
    },
    isOnlineImpl: () => false,
  });
  const rOffline = await sOffline.send(VALID_PAYLOAD);
  assert.equal(rOffline.ok, false);
  assert.equal(rOffline.code, "OFFLINE");
  assert.equal(fetchCalled, false);

  // Timeout via AbortController
  const sTimeout = emailApi.createEmailSender({
    timeoutMs: 30,
    fetchImpl: (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      }),
    isOnlineImpl: () => true,
  });
  const rTimeout = await sTimeout.send(VALID_PAYLOAD);
  assert.equal(rTimeout.ok, false);
  assert.equal(rTimeout.code, "TIMEOUT");
});

test("prevents concurrent duplicate submissions, enforces cooldown, allows retry after failure, and blocks honeypot", async () => {
  let fetchCount = 0;
  let now = 1000;
  let releaseFirst;

  const sender = emailApi.createEmailSender({
    duplicateCooldownMs: 60000,
    nowImpl: () => now,
    isOnlineImpl: () => true,
    fetchImpl: () => {
      fetchCount += 1;
      return new Promise((resolve) => {
        releaseFirst = () =>
          resolve({
            ok: true,
            status: 200,
            async json() {
              return { success: "true" };
            },
          });
      });
    },
  });

  // Concurrent double submit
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

  // Immediate identical re-send is blocked by duplicate guard
  now += 5000;
  const dupRes = await sender.send(VALID_PAYLOAD);
  assert.equal(dupRes.ok, false);
  assert.equal(dupRes.code, "DUPLICATE_SUBMISSION");
  assert.equal(fetchCount, 1);

  // After cooldown expires, resending is allowed
  now += 61000;
  const thirdPromise = sender.send(VALID_PAYLOAD);
  releaseFirst();
  const thirdRes = await thirdPromise;
  assert.equal(thirdRes.ok, true);
  assert.equal(fetchCount, 2);

  // Honeypot trap blocks without hitting fetch
  const spamRes = await sender.send({
    ...VALID_PAYLOAD,
    message: "Different message text from a bot",
    honey: "http://spam.example",
  });
  assert.equal(spamRes.ok, false);
  assert.equal(spamRes.code, "SPAM_BLOCKED");
  assert.equal(fetchCount, 2);

  // Failed delivery must NOT block immediate retry
  let failOnce = true;
  const retrySender = emailApi.createEmailSender({
    isOnlineImpl: () => true,
    fetchImpl: async () => {
      if (failOnce) {
        failOnce = false;
        return { ok: false, status: 503, async json() { return {}; } };
      }
      return { ok: true, status: 200, async json() { return { success: "true" }; } };
    },
  });
  const failedAttempt = await retrySender.send(VALID_PAYLOAD);
  assert.equal(failedAttempt.ok, false);
  const retryAttempt = await retrySender.send(VALID_PAYLOAD);
  assert.equal(retryAttempt.ok, true);
});

/* ==========================================================================
   3. Project-Wide Asset, Anchor, Security & CSS Integrity Tests
   ========================================================================== */
test("all local HTML, CSS, and JS asset references resolve to existing files", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(ROOT, "CSS", "style.css"), "utf8");
  const js = fs.readFileSync(path.join(ROOT, "JS", "script.js"), "utf8");

  const htmlRefs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((r) => !r.startsWith("http") && !r.startsWith("mailto:") && !r.startsWith("#"));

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

test("HTML anchors, external link security, and global [hidden] rule are intact", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(ROOT, "CSS", "style.css"), "utf8");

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
