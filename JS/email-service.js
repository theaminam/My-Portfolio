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
    endpoint: "https://formsubmit.co/ajax/theaminak@gmail.com",
    recipient: "theaminak@gmail.com",
    timeoutMs: 12000,
    duplicateCooldownMs: 60000,
  });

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

  function validateNameValue(rawName) {
    const val = typeof rawName === "string" ? rawName.trim() : "";
    if (!val) return "Please enter your name.";
    if (val.length < 2) return "Name should be at least 2 characters.";
    if (val.length > 80) return "Name must be 80 characters or fewer.";
    return "";
  }

  function validateEmailValue(rawEmail) {
    const val = typeof rawEmail === "string" ? rawEmail.trim() : "";
    if (!val) return "Please enter your email.";
    if (!isValidEmail(val)) return "Please enter a valid email address.";
    return "";
  }

  function validateMessageValue(rawMessage) {
    const val = typeof rawMessage === "string" ? rawMessage.trim() : "";
    if (!val) return "Please write a short message.";
    if (val.length < 10) return "Message should be at least 10 characters.";
    if (val.length > 500) return "Message must be 500 characters or fewer.";
    return "";
  }

  function validateContactFields(fields) {
    const source = fields || {};
    const name = typeof source.name === "string" ? source.name.trim() : "";
    const email = typeof source.email === "string" ? source.email.trim() : "";
    const message =
      typeof source.message === "string" ? source.message.trim() : "";
    const honey = typeof source.honey === "string" ? source.honey.trim() : "";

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
    const subject = `Portfolio message from ${sanitized.name}`;
    const body = `Hi Amin,\n\n${sanitized.message}\n\n— ${sanitized.name} (${sanitized.email})`;
    return `mailto:${to}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;
  }

  function formatPlainDraft(recipient, sanitized) {
    const to = recipient || DEFAULT_EMAIL_CONFIG.recipient;
    const subject = `Portfolio message from ${sanitized.name}`;
    const body = `Hi Amin,\n\n${sanitized.message}\n\n— ${sanitized.name} (${sanitized.email})`;
    return `To: ${to}\nSubject: ${subject}\n\n${body}`;
  }

  function fingerprintPayload(sanitized) {
    return [
      sanitized.name.toLowerCase(),
      sanitized.email.toLowerCase(),
      sanitized.message.replace(/\s+/g, " ").toLowerCase(),
    ].join("|");
  }

  function interpretProviderResponse(httpOk, status, data) {
    const rawMsg =
      data && typeof data === "object"
        ? typeof data.message === "string"
          ? data.message
          : data.error && typeof data.error.message === "string"
            ? data.error.message
            : ""
        : "";

    const lowerMsg = rawMsg.toLowerCase();
    const needsActivation =
      lowerMsg.includes("activation") ||
      lowerMsg.includes("activate") ||
      lowerMsg.includes("confirm your email");

    if (needsActivation) {
      return {
        ok: false,
        code: "ACTIVATION_REQUIRED",
        message:
          "Email delivery is awaiting one-time inbox activation by the site owner. Please use the email app or copy fallback below.",
      };
    }

    if (status === 429) {
      return {
        ok: false,
        code: "RATE_LIMITED",
        message:
          "Too many requests right now. Please wait a moment and try again, or email directly.",
      };
    }

    const explicitFalse =
      data &&
      typeof data === "object" &&
      (data.success === false ||
        data.success === "false" ||
        data.ok === false);

    const explicitTrue =
      data &&
      typeof data === "object" &&
      (data.success === true ||
        data.success === "true" ||
        data.ok === true);

    if (!httpOk || explicitFalse || !explicitTrue) {
      return {
        ok: false,
        code: httpOk ? "PROVIDER_REJECTED" : "HTTP_ERROR",
        message:
          rawMsg && rawMsg.length <= 180
            ? rawMsg
            : "We could not deliver your message right now. Please try again or use the direct email fallback below.",
      };
    }

    return {
      ok: true,
      code: "SENT",
      message: "Message sent! Thanks for reaching out.",
    };
  }

  function createEmailSender(options) {
    const config = Object.assign({}, DEFAULT_EMAIL_CONFIG, options || {});
    const fetchImpl =
      config.fetchImpl ||
      (typeof fetch === "function" ? fetch.bind(globalThis) : null);
    const nowImpl = config.nowImpl || (() => Date.now());
    const isOnlineImpl =
      config.isOnlineImpl ||
      (() =>
        typeof navigator === "undefined" || navigator.onLine !== false);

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

    async function send(rawFields) {
      if (inFlight) {
        return {
          ok: false,
          code: "IN_FLIGHT",
          message: "Your message is already being sent. Please wait.",
        };
      }

      const validation = validateContactFields(rawFields);
      if (!validation.valid) {
        return {
          ok: false,
          code: "VALIDATION_ERROR",
          errors: validation.errors,
          message: "Please fix the highlighted form fields.",
        };
      }

      const { sanitized } = validation;
      const mailtoHref = buildMailtoHref(config.recipient, sanitized);
      const plainDraft = formatPlainDraft(config.recipient, sanitized);

      // Honeypot check: silently stop automated bots without sending
      if (sanitized.honey) {
        return {
          ok: false,
          code: "SPAM_BLOCKED",
          message: "Submission could not be processed.",
          mailtoHref,
          plainDraft,
        };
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
        return {
          ok: false,
          code: "DUPLICATE_SUBMISSION",
          message:
            "This exact message was just sent. Edit your message or wait a moment before sending again.",
          mailtoHref,
          plainDraft,
        };
      }

      if (!isOnlineImpl()) {
        return {
          ok: false,
          code: "OFFLINE",
          message:
            "You appear to be offline. Reconnect and try again, or copy your message below.",
          mailtoHref,
          plainDraft,
        };
      }

      if (!fetchImpl || !config.endpoint) {
        return {
          ok: false,
          code: "UNAVAILABLE",
          message:
            "Direct email delivery is unavailable in this environment. Use the email app or copy fallback below.",
          mailtoHref,
          plainDraft,
        };
      }

      inFlight = true;
      const controller =
        typeof AbortController === "function" ? new AbortController() : null;
      const timerId =
        controller && config.timeoutMs > 0
          ? setTimeout(() => controller.abort(), config.timeoutMs)
          : null;

      try {
        const payload = {
          name: sanitized.name,
          email: sanitized.email,
          _replyto: sanitized.email,
          _subject: `Portfolio message from ${sanitized.name}`,
          message: sanitized.message,
          _template: "table",
          _captcha: "false",
          _honey: "",
        };

        const response = await fetchImpl(config.endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
          signal: controller ? controller.signal : undefined,
        });

        let data = null;
        try {
          data = await response.json();
        } catch {
          data = null;
        }

        const verdict = interpretProviderResponse(
          response.ok,
          response.status,
          data
        );

        if (verdict.ok) {
          lastSentFingerprint = fp;
          lastSentAt = nowImpl();
        }

        return Object.assign({}, verdict, {
          status: response.status,
          mailtoHref,
          plainDraft,
        });
      } catch (err) {
        const isAbort = err && err.name === "AbortError";
        return {
          ok: false,
          code: isAbort ? "TIMEOUT" : "NETWORK_ERROR",
          message: isAbort
            ? "The email server took too long to respond. Please try again or use the fallback options below."
            : "Network error while contacting the email service. Please try again or use the fallback options below.",
          mailtoHref,
          plainDraft,
        };
      } finally {
        if (timerId !== null) clearTimeout(timerId);
        inFlight = false;
      }
    }

    return {
      send,
      isBusy,
      resetDuplicateGuard,
      config,
    };
  }

  return {
    DEFAULT_EMAIL_CONFIG,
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
