(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.PortfolioEmail = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const DEFAULT_EMAIL_CONFIG = Object.freeze({
    provider: "auto", // "auto" | "formspree" | "web3forms" | "formsubmit" | "custom"
    endpoint: "https://formspree.io/f/mgaydkwp",
    recipient: "theaminak@gmail.com",
    accessKey: "",
    requestFormat: "form", // "form" (CORS-simple URLSearchParams for FormSubmit) | "json"
    timeoutMs: 30000,
    duplicateCooldownMs: 60000,
  });

  function normalizeText(value) {
    if (typeof value !== "string") return "";
    return value.replace(/\r\n/g, "\n").trim();
  }

  function extractSafeHost(endpoint) {
    if (typeof endpoint !== "string" || !endpoint.trim()) return "unknown";
    try {
      return new URL(endpoint).host || "unknown";
    } catch {
      return "invalid-url";
    }
  }

  function detectProvider(endpoint, explicitProvider) {
    const explicit = normalizeText(explicitProvider).toLowerCase();
    if (explicit && explicit !== "auto") {
      return explicit;
    }

    const host = extractSafeHost(endpoint).toLowerCase();
    if (host.includes("formspree.io")) return "formspree";
    if (host.includes("web3forms.com")) return "web3forms";
    if (host.includes("formsubmit.co")) return "formsubmit";
    return "custom";
  }

  /**
   * Strict, practical email validator rejecting whitespace, consecutive dots,
   * leading/trailing dots, missing TLD, or RFC-invalid lengths.
   */
  function isValidEmail(rawEmail) {
    if (typeof rawEmail !== "string") return false;
    const email = rawEmail.trim();
    if (!email || email.length > 254) return false;
    if (/\s/.test(email)) return false;

    const parts = email.split("@");
    if (parts.length !== 2) return false;

    const [local, domain] = parts;
    if (!local || !domain || local.length > 64 || domain.length > 253) {
      return false;
    }
    if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) {
      return false;
    }
    if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) {
      return false;
    }
    if (
      domain.startsWith(".") ||
      domain.endsWith(".") ||
      domain.includes("..")
    ) {
      return false;
    }

    const labels = domain.split(".");
    if (labels.length < 2) return false;

    for (const label of labels) {
      if (
        !label ||
        label.length > 63 ||
        label.startsWith("-") ||
        label.endsWith("-") ||
        !/^[A-Za-z0-9-]+$/.test(label)
      ) {
        return false;
      }
    }

    const tld = labels[labels.length - 1];
    return /^[A-Za-z]{2,63}$/.test(tld);
  }

  function normalizeSingleLine(value) {
    return normalizeText(value).replace(/\s+/g, " ");
  }

  function validateNameValue(rawName) {
    const val = normalizeSingleLine(rawName);
    if (!val) return "Please enter your name.";
    if (val.length < 2) return "Name should be at least 2 characters.";
    if (val.length > 80) return "Name must be 80 characters or fewer.";
    return "";
  }

  function validateEmailValue(rawEmail) {
    const val = normalizeText(rawEmail);
    if (!val) return "Please enter your email.";
    if (!isValidEmail(val)) return "Please enter a valid email address.";
    return "";
  }

  function validateMessageValue(rawMessage) {
    const val = normalizeText(rawMessage);
    if (!val) return "Please write a short message.";
    if (val.length < 10) return "Message should be at least 10 characters.";
    if (val.length > 500) return "Message must be 500 characters or fewer.";
    return "";
  }

  function validateContactFields(fields) {
    const source = fields && typeof fields === "object" ? fields : {};
    const name = normalizeSingleLine(source.name);
    const email = normalizeText(source.email);
    const message = normalizeText(source.message);
    const honey = normalizeText(source.honey);

    const errors = {
      name: validateNameValue(name),
      email: validateEmailValue(email),
      message: validateMessageValue(message),
    };

    const valid = !errors.name && !errors.email && !errors.message;
    return {
      valid,
      errors,
      sanitized: { name, email, message, honey },
    };
  }

  function buildMailtoHref(recipient, sanitized) {
    const to = recipient || DEFAULT_EMAIL_CONFIG.recipient;
    const safe = sanitized && typeof sanitized === "object" ? sanitized : {};
    const senderName = normalizeSingleLine(safe.name) || "Visitor";
    const senderEmail = normalizeText(safe.email);
    const senderMsg = normalizeText(safe.message);

    const subject = `Portfolio message from ${senderName}`;
    const signature = senderEmail
      ? `${senderName} (${senderEmail})`
      : senderName;
    const body = `Hi Amin,\n\n${senderMsg}\n\n— ${signature}`;
    return `mailto:${to}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;
  }

  function formatPlainDraft(recipient, sanitized) {
    const to = recipient || DEFAULT_EMAIL_CONFIG.recipient;
    const safe = sanitized && typeof sanitized === "object" ? sanitized : {};
    const senderName = normalizeSingleLine(safe.name) || "Visitor";
    const senderEmail = normalizeText(safe.email);
    const senderMsg = normalizeText(safe.message);

    const subject = `Portfolio message from ${senderName}`;
    const signature = senderEmail
      ? `${senderName} (${senderEmail})`
      : senderName;
    const body = `Hi Amin,\n\n${senderMsg}\n\n— ${signature}`;
    return `To: ${to}\nSubject: ${subject}\n\n${body}`;
  }

  function fingerprintPayload(sanitized) {
    return [
      sanitized.name.toLowerCase(),
      sanitized.email.toLowerCase(),
      sanitized.message.replace(/\s+/g, " ").toLowerCase(),
    ].join("|");
  }

  function isPlainObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  function looksLikeHtml(str) {
    return /<\s*(!doctype|html|head|body|title|h1|p|div)\b/i.test(str);
  }

  function extractProviderMessage(obj) {
    if (!obj) return "";

    if (typeof obj.message === "string" && obj.message.trim()) {
      return obj.message.trim();
    }

    if (isPlainObject(obj.error) && typeof obj.error.message === "string") {
      return obj.error.message.trim();
    }

    // Formspree returns { error: "...", errors: [{ field, message }] }
    if (Array.isArray(obj.errors) && obj.errors.length > 0) {
      const parts = obj.errors
        .map((item) =>
          item && typeof item.message === "string" ? item.message.trim() : ""
        )
        .filter(Boolean);
      if (parts.length > 0) {
        return parts.join(" ");
      }
    }

    if (typeof obj.error === "string" && obj.error.trim()) {
      return obj.error.trim();
    }

    return "";
  }

  async function parseResponseBody(response) {
    if (!response) return null;

    if (typeof response.text === "function") {
      try {
        const text = await response.text();
        if (!text) return null;
        try {
          return JSON.parse(text);
        } catch {
          return looksLikeHtml(text) ? null : { message: text.trim() };
        }
      } catch {
        return null;
      }
    }

    if (typeof response.json === "function") {
      try {
        return await response.json();
      } catch {
        return null;
      }
    }

    return null;
  }

  function interpretProviderResponse(httpOk, status, data) {
    const obj = isPlainObject(data) ? data : null;
    const rawMsg = extractProviderMessage(obj);
    const safeMsg = rawMsg && !looksLikeHtml(rawMsg) ? rawMsg : "";
    const lowerMsg = safeMsg.toLowerCase();

    if (
      lowerMsg.includes("web server") ||
      lowerMsg.includes("browsed as html")
    ) {
      return {
        ok: false,
        code: "WEB_SERVER_REQUIRED",
        badge: "WEB SERVER REQUIRED",
        retryable: false,
        message:
          "Direct form delivery only works when opened over HTTP/HTTPS (such as the live site). Use the email app or copy fallback below.",
      };
    }

    if (
      lowerMsg.includes("activation") ||
      lowerMsg.includes("activate") ||
      lowerMsg.includes("confirm your email")
    ) {
      return {
        ok: false,
        code: "ACTIVATION_REQUIRED",
        badge: "ACTIVATION PENDING",
        retryable: true,
        message:
          "Email delivery is awaiting one-time inbox activation by the site owner. Please use the email app or copy fallback below.",
      };
    }

    if (status === 400 || status === 422) {
      return {
        ok: false,
        code: "BAD_REQUEST",
        badge: "INVALID REQUEST",
        retryable: false,
        message:
          safeMsg && safeMsg.length <= 180
            ? safeMsg
            : "The email service rejected the form fields. Please check your input or use the direct email fallback below.",
      };
    }

    if (status === 401) {
      return {
        ok: false,
        code: "UNAUTHORIZED",
        badge: "AUTH ERROR",
        retryable: false,
        message:
          "Email service authentication failed. Please use the direct email app or copy fallback below.",
      };
    }

    if (status === 403) {
      return {
        ok: false,
        code: "FORBIDDEN",
        badge: "ACCESS DENIED",
        retryable: false,
        message:
          "The email provider blocked this request. Please use the direct email app or copy fallback below.",
      };
    }

    if (status === 404) {
      return {
        ok: false,
        code: "ENDPOINT_NOT_FOUND",
        badge: "MISCONFIGURED",
        retryable: false,
        message:
          "The configured email endpoint could not be found. Please use the direct email app or copy fallback below.",
      };
    }

    if (status === 429) {
      return {
        ok: false,
        code: "RATE_LIMITED",
        badge: "RATE LIMITED",
        retryable: true,
        message:
          "Too many requests right now. Please wait a moment and try again, or use the direct email fallback below.",
      };
    }

    if (status === 500) {
      return {
        ok: false,
        code: "SERVER_ERROR",
        badge: "SERVER ERROR",
        retryable: true,
        message:
          safeMsg && safeMsg.length <= 180
            ? safeMsg
            : "The email server encountered an internal error. Please try again or use the direct email fallback below.",
      };
    }

    if (
      status === 502 ||
      status === 503 ||
      status === 504 ||
      status === 522 ||
      status === 524
    ) {
      return {
        ok: false,
        code: "PROVIDER_UNAVAILABLE",
        badge: "SERVICE UNAVAILABLE",
        retryable: true,
        message:
          "The email provider is temporarily unreachable or overloaded. Please try again in a moment, or use the direct email fallback below.",
      };
    }

    const explicitFalse =
      obj !== null &&
      (obj.success === false ||
        obj.success === "false" ||
        obj.ok === false);

    const explicitTrue =
      obj !== null &&
      (obj.success === true ||
        obj.success === "true" ||
        obj.ok === true);

    if (!httpOk || explicitFalse || !explicitTrue) {
      return {
        ok: false,
        code: httpOk ? "PROVIDER_REJECTED" : "HTTP_ERROR",
        badge: "DELIVERY FAILED",
        retryable: true,
        message:
          safeMsg && safeMsg.length <= 180
            ? safeMsg
            : "We could not deliver your message right now. Please try again or use the direct email fallback below.",
      };
    }

    return {
      ok: true,
      code: "SENT",
      badge: "MESSAGE SENT",
      retryable: false,
      message: "Message sent! Thanks for reaching out.",
    };
  }

  function buildRequestInit(config, provider, sanitized, signal) {
    const subject = `Portfolio message from ${sanitized.name}`;

    if (provider === "formspree") {
      return {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          name: sanitized.name,
          email: sanitized.email,
          message: sanitized.message,
          _subject: subject,
        }),
        signal,
      };
    }

    if (provider === "web3forms") {
      return {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          access_key: config.accessKey,
          name: sanitized.name,
          email: sanitized.email,
          subject,
          from_name: "Amin Portfolio",
          message: sanitized.message,
          botcheck: false,
        }),
        signal,
      };
    }

    if (provider === "custom") {
      return {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          name: sanitized.name,
          email: sanitized.email,
          subject,
          message: sanitized.message,
        }),
        signal,
      };
    }

    // FormSubmit adapter: default "form" format uses CORS-safelisted
    // application/x-www-form-urlencoded + Accept: application/json (no OPTIONS preflight).
    const formSubmitFields = {
      name: sanitized.name,
      email: sanitized.email,
      _replyto: sanitized.email,
      _subject: subject,
      message: sanitized.message,
      _template: "table",
      _captcha: "false",
      _honey: "",
    };

    if (config.requestFormat === "json") {
      return {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(formSubmitFields),
        signal,
      };
    }

    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(formSubmitFields)) {
      params.append(key, value);
    }

    return {
      method: "POST",
      headers: {
        Accept: "application/json",
      },
      body: params,
      signal,
    };
  }

  function createEmailSender(options) {
    const config = Object.assign({}, DEFAULT_EMAIL_CONFIG, options || {});
    const provider = detectProvider(config.endpoint, config.provider);
    const endpointHost = extractSafeHost(config.endpoint);
    const fetchImpl =
      config.fetchImpl ||
      (typeof fetch === "function" ? fetch.bind(globalThis) : null);
    const nowImpl = config.nowImpl || (() => Date.now());
    const isOnlineImpl =
      config.isOnlineImpl ||
      (() =>
        typeof navigator === "undefined" || navigator.onLine !== false);
    const isFileProtocolImpl =
      config.isFileProtocolImpl ||
      (() =>
        typeof window !== "undefined" &&
        window.location &&
        window.location.protocol === "file:");

    let inFlight = false;
    let lastSentFingerprint = "";
    let lastSentAt = 0;

    function isBusy() {
      return inFlight;
    }

    function resetDuplicateGuard() {
      lastSentFingerprint = "";
      lastSentAt = 0;
    }

    function withMeta(payload, extra) {
      return Object.assign(
        {
          provider,
          endpointHost,
        },
        payload,
        extra || {}
      );
    }

    async function send(rawFields) {
      if (inFlight) {
        return withMeta({
          ok: false,
          code: "IN_FLIGHT",
          badge: "SENDING",
          retryable: false,
          message: "Your message is already being sent. Please wait.",
        });
      }

      const validation = validateContactFields(rawFields);
      if (!validation.valid) {
        return withMeta({
          ok: false,
          code: "VALIDATION_ERROR",
          badge: "CHECK FIELDS",
          retryable: false,
          errors: validation.errors,
          message: "Please fix the highlighted form fields.",
        });
      }

      const { sanitized } = validation;
      const mailtoHref = buildMailtoHref(config.recipient, sanitized);
      const plainDraft = formatPlainDraft(config.recipient, sanitized);

      // Honeypot check: silently stop automated bots without sending
      if (sanitized.honey) {
        return withMeta({
          ok: false,
          code: "SPAM_BLOCKED",
          badge: "BLOCKED",
          retryable: false,
          message: "Submission could not be processed.",
          mailtoHref,
          plainDraft,
        });
      }

      // Duplicate submission protection within cooldown window
      const fp = fingerprintPayload(sanitized);
      const elapsed = nowImpl() - lastSentAt;
      if (
        lastSentFingerprint &&
        fp === lastSentFingerprint &&
        elapsed >= 0 &&
        elapsed < config.duplicateCooldownMs
      ) {
        return withMeta({
          ok: false,
          code: "DUPLICATE_SUBMISSION",
          badge: "ALREADY SENT",
          retryable: false,
          message:
            "This exact message was just sent. Edit your message or wait a moment before sending again.",
          mailtoHref,
          plainDraft,
        });
      }

      if (isFileProtocolImpl()) {
        return withMeta({
          ok: false,
          code: "FILE_PROTOCOL",
          badge: "WEB SERVER REQUIRED",
          retryable: false,
          message:
            "Direct form sending requires opening this site via a web server (HTTP/HTTPS), not as a local file. Use the email app or copy fallback below.",
          mailtoHref,
          plainDraft,
        });
      }

      if (provider === "web3forms" && !normalizeText(config.accessKey)) {
        return withMeta({
          ok: false,
          code: "CONFIG_ERROR",
          badge: "MISCONFIGURED",
          retryable: false,
          message:
            "Email service configuration is incomplete (missing public form key). Please use the direct email app or copy fallback below.",
          mailtoHref,
          plainDraft,
        });
      }

      if (!isOnlineImpl()) {
        return withMeta({
          ok: false,
          code: "OFFLINE",
          badge: "OFFLINE",
          retryable: true,
          message:
            "You appear to be offline. Reconnect and try again, or copy your message below.",
          mailtoHref,
          plainDraft,
        });
      }

      if (!fetchImpl || !config.endpoint) {
        return withMeta({
          ok: false,
          code: "UNAVAILABLE",
          badge: "UNAVAILABLE",
          retryable: false,
          message:
            "Direct email delivery is unavailable in this environment. Use the email app or copy fallback below.",
          mailtoHref,
          plainDraft,
        });
      }

      inFlight = true;
      const controller =
        typeof AbortController === "function" ? new AbortController() : null;
      const hasValidTimeout =
        Number.isFinite(config.timeoutMs) && config.timeoutMs > 0;
      const timerId =
        controller && hasValidTimeout
          ? setTimeout(() => controller.abort(), config.timeoutMs)
          : null;

      try {
        const init = buildRequestInit(
          config,
          provider,
          sanitized,
          controller ? controller.signal : undefined
        );

        const response = await fetchImpl(config.endpoint, init);
        const data = await parseResponseBody(response);

        const verdict = interpretProviderResponse(
          Boolean(response && response.ok),
          response ? response.status : 0,
          data
        );

        if (verdict.ok) {
          lastSentFingerprint = fp;
          lastSentAt = nowImpl();
        }

        return withMeta(verdict, {
          status: response ? response.status : 0,
          mailtoHref,
          plainDraft,
        });
      } catch (err) {
        const isAbort = Boolean(err && err.name === "AbortError");
        return withMeta({
          ok: false,
          code: isAbort ? "TIMEOUT" : "NETWORK_ERROR",
          badge: isAbort ? "TIMED OUT" : "NETWORK ERROR",
          retryable: true,
          message: isAbort
            ? "The email server took too long to respond. Please try again or use the fallback options below."
            : "Could not reach the email service (provider unreachable, CORS error, or blocked by a browser shield). Try again or use the direct email fallback below.",
          mailtoHref,
          plainDraft,
        });
      } finally {
        if (timerId !== null) clearTimeout(timerId);
        inFlight = false;
      }
    }

    return {
      send,
      isBusy,
      resetDuplicateGuard,
      provider,
      endpointHost,
      config,
    };
  }

  return {
    DEFAULT_EMAIL_CONFIG,
    normalizeText,
    extractSafeHost,
    detectProvider,
    isValidEmail,
    validateNameValue,
    validateEmailValue,
    validateMessageValue,
    validateContactFields,
    buildMailtoHref,
    formatPlainDraft,
    interpretProviderResponse,
    createEmailSender,
  };
});
