(() => {
  "use strict";

  document.documentElement.classList.add("js-enabled");

  /* ========================================================================
     1. Toast Notification System
     ======================================================================== */
  const toastRegion = document.getElementById("toast-region");
  let activeToastTimer = null;

  function showToast(message, variant = "default") {
    if (!toastRegion) return;

    if (activeToastTimer) {
      window.clearTimeout(activeToastTimer);
      activeToastTimer = null;
    }

    toastRegion.innerHTML = "";

    const toast = document.createElement("div");
    toast.className =
      variant === "error" ? "toast toast--error" : "toast";
    toast.textContent = message;
    toastRegion.appendChild(toast);

    activeToastTimer = window.setTimeout(() => {
      toast.classList.add("is-leaving");
      window.setTimeout(() => {
        if (toast.parentNode) toast.remove();
      }, 180);
    }, 2800);
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }

    const helper = document.createElement("textarea");
    helper.value = text;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.left = "-9999px";
    document.body.appendChild(helper);
    helper.select();
    const ok = document.execCommand("copy");
    helper.remove();
    return ok;
  }

  /* ========================================================================
     2. Header Scroll State & Accessible Mobile Drawer
     ======================================================================== */
  const siteHeader = document.querySelector(".site-header");
  const menuBtn = document.getElementById("menu-btn");
  const siteNav = document.getElementById("site-nav");
  const menuIcon = menuBtn ? menuBtn.querySelector(".menu-icon") : null;

  function setMenuOpen(isOpen) {
    if (!menuBtn || !siteNav) return;

    menuBtn.classList.toggle("is-open", isOpen);
    siteNav.classList.toggle("is-open", isOpen);
    menuBtn.setAttribute("aria-expanded", String(isOpen));
    menuBtn.setAttribute(
      "aria-label",
      isOpen ? "Close navigation menu" : "Open navigation menu"
    );

    if (menuIcon) {
      menuIcon.src = isOpen
        ? "SVG/xmark-solid-full.svg"
        : "SVG/bars-solid-full.svg";
    }
  }

  if (menuBtn && siteNav) {
    menuBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      setMenuOpen(!siteNav.classList.contains("is-open"));
    });

    siteNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setMenuOpen(false));
    });

    document.addEventListener("click", (event) => {
      if (
        siteNav.classList.contains("is-open") &&
        !siteNav.contains(event.target) &&
        !menuBtn.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && siteNav.classList.contains("is-open")) {
        setMenuOpen(false);
        menuBtn.focus();
      }
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 860 && siteNav.classList.contains("is-open")) {
        setMenuOpen(false);
      }
    });
  }

  if (siteHeader) {
    const syncHeaderShadow = () => {
      siteHeader.classList.toggle("is-scrolled", window.scrollY > 10);
    };
    syncHeaderShadow();
    window.addEventListener("scroll", syncHeaderShadow, { passive: true });
  }

  /* ========================================================================
     3. Active Navigation Scroll Spy
     ======================================================================== */
  const navLinks = Array.from(document.querySelectorAll("[data-nav-section]"));
  const sections = navLinks
    .map((link) => document.getElementById(link.dataset.navSection))
    .filter(Boolean);

  function setActiveNav(sectionId) {
    navLinks.forEach((link) => {
      const active = link.dataset.navSection === sectionId;
      link.classList.toggle("is-active", active);
      if (active) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  if ("IntersectionObserver" in window && sections.length > 0) {
    const navObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          setActiveNav(visible[0].target.id);
        }
      },
      {
        rootMargin: "-25% 0px -55% 0px",
        threshold: [0.1, 0.35, 0.6],
      }
    );

    sections.forEach((section) => navObserver.observe(section));
  }

  /* ========================================================================
     4. Interactive Code Window (Tabs, Copy, Simulated Run)
     ======================================================================== */
  const codeDisplay = document.getElementById("code-display");
  const codePanel = document.getElementById("code-panel");
  const codeTabs = Array.from(document.querySelectorAll("[data-code-tab]"));
  const copyCodeBtn = document.getElementById("copy-code-btn");
  const runCodeBtn = document.getElementById("run-code-btn");
  const codeOutput = document.getElementById("code-output");
  const terminalText = codeOutput
    ? codeOutput.querySelector(".terminal-text")
    : null;

  const CODE_SNIPPETS = {
    developer: {
      raw: `const developer = {\n  name: "Amin",\n  role: "Full-stack developer",\n  skills: ["HTML", "CSS", "JavaScript"],\n  tools: ["Git", "GitHub"],\n  learning: true\n};`,
      html: `<span class="code-line"><span class="ln">01</span><span class="tok-kw">const</span> developer <span class="tok-op">=</span> {</span>
<span class="code-line"><span class="ln">02</span>  name<span class="tok-op">:</span> <span class="tok-str">"Amin"</span>,</span>
<span class="code-line"><span class="ln">03</span>  role<span class="tok-op">:</span> <span class="tok-str">"Full-stack developer"</span>,</span>
<span class="code-line"><span class="ln">04</span>  skills<span class="tok-op">:</span> [<span class="tok-str">"HTML"</span>, <span class="tok-str">"CSS"</span>, <span class="tok-str">"JavaScript"</span>],</span>
<span class="code-line"><span class="ln">05</span>  tools<span class="tok-op">:</span> [<span class="tok-str">"Git"</span>, <span class="tok-str">"GitHub"</span>],</span>
<span class="code-line"><span class="ln">06</span>  learning<span class="tok-op">:</span> <span class="tok-bool">true</span></span>
<span class="code-line"><span class="ln">07</span>};</span>`,
      output:
        'Amin Abbasi — ready to build! Stack: HTML, CSS, JavaScript, Git, GitHub (learning: true)',
    },
    roadmap: {
      raw: `{\n  "focus": "Clean responsive UI & JS",\n  "method": "Build, break, improve",\n  "liveProjects": 2,\n  "openToCollaborate": true\n}`,
      html: `<span class="code-line"><span class="ln">01</span>{</span>
<span class="code-line"><span class="ln">02</span>  <span class="tok-key">"focus"</span><span class="tok-op">:</span> <span class="tok-str">"Clean responsive UI &amp; JS"</span>,</span>
<span class="code-line"><span class="ln">03</span>  <span class="tok-key">"method"</span><span class="tok-op">:</span> <span class="tok-str">"Build, break, improve"</span>,</span>
<span class="code-line"><span class="ln">04</span>  <span class="tok-key">"liveProjects"</span><span class="tok-op">:</span> <span class="tok-bool">2</span>,</span>
<span class="code-line"><span class="ln">05</span>  <span class="tok-key">"openToCollaborate"</span><span class="tok-op">:</span> <span class="tok-bool">true</span></span>
<span class="code-line"><span class="ln">06</span>}</span>`,
      output:
        'Roadmap loaded: 2 live projects deployed — always building the next experiment.',
    },
  };

  let activeCodeTab = "developer";

  codeTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const key = tab.dataset.codeTab;
      if (!CODE_SNIPPETS[key] || !codeDisplay) return;

      activeCodeTab = key;
      codeDisplay.innerHTML = CODE_SNIPPETS[key].html;

      codeTabs.forEach((item) => {
        const selected = item === tab;
        item.classList.toggle("is-active", selected);
        item.setAttribute("aria-selected", String(selected));
      });

      if (codePanel) {
        codePanel.setAttribute("aria-labelledby", tab.id);
      }

      if (codeOutput && !codeOutput.hidden && terminalText) {
        terminalText.textContent = CODE_SNIPPETS[key].output;
      }
    });
  });

  if (copyCodeBtn) {
    copyCodeBtn.addEventListener("click", async () => {
      try {
        await copyToClipboard(CODE_SNIPPETS[activeCodeTab].raw);
        copyCodeBtn.textContent = "Copied!";
        showToast("Code snippet copied to clipboard");
        window.setTimeout(() => {
          copyCodeBtn.textContent = "Copy";
        }, 1600);
      } catch {
        showToast("Unable to copy snippet", "error");
      }
    });
  }

  if (runCodeBtn && codeOutput && terminalText) {
    runCodeBtn.addEventListener("click", () => {
      codeOutput.hidden = false;
      terminalText.textContent = CODE_SNIPPETS[activeCodeTab].output;
      showToast("Executed " + activeCodeTab + " preview");
    });
  }

  /* ========================================================================
     5. Project Filters & Accessible Details Modal
     ======================================================================== */
  const filterPills = Array.from(
    document.querySelectorAll("[data-project-filter]")
  );
  const projectCards = Array.from(
    document.querySelectorAll(".project-card[data-status]")
  );

  filterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const filter = pill.dataset.projectFilter;

      filterPills.forEach((btn) => {
        const active = btn === pill;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      });

      projectCards.forEach((card) => {
        const matches = filter === "all" || card.dataset.status === filter;
        card.hidden = !matches;
        if (matches) {
          card.classList.add("is-visible");
        }
      });
    });
  });

  const PROJECT_DETAILS = {
    portfolio: {
      title: "Portfolio",
      status: "LIVE PROJECT",
      description:
        "My personal developer portfolio built from scratch with semantic HTML, a custom Neo-Brutalist CSS design system, and vanilla JavaScript — no heavy frameworks required.",
      highlights: [
        "Responsive Neo-Brutalist layout tuned for mobile, tablet, and desktop",
        "Interactive code preview window with tabs, clipboard copy, and live output",
        "Accessible navigation drawer, project filters, modal dialog, and validated contact composer",
      ],
      tags: ["HTML5", "CSS3", "JavaScript", "GitHub Pages"],
      liveUrl: "https://theaminam.github.io/My-Portfolio/",
      repoUrl: "https://github.com/theaminam/My-Portfolio",
    },
    "color-generator": {
      title: "Random Color Generator",
      status: "LIVE PROJECT",
      description:
        "A lightweight browser utility that generates fresh random colors on demand — built to practice clean DOM updates, color formatting, and responsive micro-interactions.",
      highlights: [
        "Instant color generation using pure vanilla JavaScript",
        "Clean, distraction-free UI designed for rapid color exploration",
        "Deployed directly as a fast static app on GitHub Pages",
      ],
      tags: ["HTML5", "CSS3", "JavaScript", "DOM API"],
      liveUrl: "https://theaminam.github.io/random-color-generator/",
      repoUrl: "https://github.com/theaminam/random-color-generator",
    },
  };

  const modalBackdrop = document.getElementById("project-modal");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  const modalStatus = document.getElementById("modal-status");
  const modalTitle = document.getElementById("modal-title");
  const modalDesc = document.getElementById("modal-desc");
  const modalHighlights = document.getElementById("modal-highlights");
  const modalTags = document.getElementById("modal-tags");
  const modalLiveLink = document.getElementById("modal-live-link");
  const modalRepoLink = document.getElementById("modal-repo-link");

  let lastFocusedTrigger = null;

  function openProjectModal(projectId, triggerEl) {
    const data = PROJECT_DETAILS[projectId];
    if (!data || !modalBackdrop) return;

    lastFocusedTrigger = triggerEl || document.activeElement;

    modalStatus.textContent = data.status;
    modalTitle.textContent = data.title;
    modalDesc.textContent = data.description;

    modalHighlights.innerHTML = "";
    data.highlights.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      modalHighlights.appendChild(li);
    });

    modalTags.innerHTML = "";
    data.tags.forEach((tagText) => {
      const li = document.createElement("li");
      li.className = "tag";
      li.textContent = tagText;
      modalTags.appendChild(li);
    });

    modalLiveLink.href = data.liveUrl;
    modalRepoLink.href = data.repoUrl;

    modalBackdrop.hidden = false;
    document.body.classList.add("is-modal-open");
    if (modalCloseBtn) modalCloseBtn.focus();
  }

  function closeProjectModal() {
    if (!modalBackdrop || modalBackdrop.hidden) return;
    modalBackdrop.hidden = true;
    document.body.classList.remove("is-modal-open");
    if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === "function") {
      lastFocusedTrigger.focus();
    }
  }

  document.querySelectorAll("[data-open-project]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openProjectModal(btn.dataset.openProject, btn);
    });
  });

  if (modalCloseBtn) {
    modalCloseBtn.addEventListener("click", closeProjectModal);
  }

  if (modalBackdrop) {
    modalBackdrop.addEventListener("click", (event) => {
      if (event.target === modalBackdrop) {
        closeProjectModal();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !modalBackdrop.hidden) {
        closeProjectModal();
      }
    });
  }

  /* ========================================================================
     6. Copy Email Button
     ======================================================================== */
  const copyEmailBtn = document.getElementById("copy-email-btn");

  if (copyEmailBtn) {
    copyEmailBtn.addEventListener("click", async () => {
      const email = copyEmailBtn.dataset.copyValue || "theaminak@gmail.com";
      try {
        await copyToClipboard(email);
        copyEmailBtn.textContent = "Copied!";
        showToast("Copied " + email);
        window.setTimeout(() => {
          copyEmailBtn.textContent = "Copy";
        }, 1800);
      } catch {
        showToast("Could not copy email address", "error");
      }
    });
  }

  /* ========================================================================
     7. Contact Form Validation & Mailto / Clipboard Composer
     ======================================================================== */
  const contactForm = document.getElementById("contact-form");
  const nameInput = document.getElementById("contact-name");
  const emailInput = document.getElementById("contact-email");
  const messageInput = document.getElementById("contact-message");
  const messageCount = document.getElementById("message-count");
  const submitBtn = document.getElementById("form-submit-btn");
  const formSuccess = document.getElementById("form-success");
  const mailtoFallbackLink = document.getElementById("mailto-fallback-link");
  const copyDraftBtn = document.getElementById("copy-draft-btn");
  const newMessageBtn = document.getElementById("new-message-btn");

  let lastDraftPlainText = "";
  let hasAttemptedSubmit = false;

  function setFieldError(input, errorId, message) {
    const errorEl = document.getElementById(errorId);
    if (!input || !errorEl) return;

    if (message) {
      input.setAttribute("aria-invalid", "true");
      errorEl.textContent = message;
      errorEl.hidden = false;
    } else {
      input.removeAttribute("aria-invalid");
      errorEl.textContent = "";
      errorEl.hidden = true;
    }
  }

  function validateName() {
    const val = nameInput.value.trim();
    if (!val) {
      setFieldError(nameInput, "name-error", "Please enter your name.");
      return false;
    }
    if (val.length < 2) {
      setFieldError(
        nameInput,
        "name-error",
        "Name should be at least 2 characters."
      );
      return false;
    }
    setFieldError(nameInput, "name-error", "");
    return true;
  }

  function validateEmail() {
    const val = emailInput.value.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!val) {
      setFieldError(emailInput, "email-error", "Please enter your email.");
      return false;
    }
    if (!emailPattern.test(val)) {
      setFieldError(
        emailInput,
        "email-error",
        "Please enter a valid email address."
      );
      return false;
    }
    setFieldError(emailInput, "email-error", "");
    return true;
  }

  function validateMessage() {
    const val = messageInput.value.trim();
    if (!val) {
      setFieldError(
        messageInput,
        "message-error",
        "Please write a short message."
      );
      return false;
    }
    if (val.length < 10) {
      setFieldError(
        messageInput,
        "message-error",
        "Message should be at least 10 characters."
      );
      return false;
    }
    setFieldError(messageInput, "message-error", "");
    return true;
  }

  function updateCharCounter() {
    if (!messageInput || !messageCount) return;
    messageCount.textContent = `${messageInput.value.length} / 500`;
  }

  if (contactForm && nameInput && emailInput && messageInput) {
    nameInput.addEventListener("blur", () => {
      if (hasAttemptedSubmit || nameInput.dataset.dirty === "true") {
        validateName();
      }
    });

    emailInput.addEventListener("blur", () => {
      if (hasAttemptedSubmit || emailInput.dataset.dirty === "true") {
        validateEmail();
      }
    });

    messageInput.addEventListener("blur", () => {
      if (hasAttemptedSubmit || messageInput.dataset.dirty === "true") {
        validateMessage();
      }
    });

    nameInput.addEventListener("input", () => {
      nameInput.dataset.dirty = "true";
      if (nameInput.getAttribute("aria-invalid") === "true") validateName();
    });

    emailInput.addEventListener("input", () => {
      emailInput.dataset.dirty = "true";
      if (emailInput.getAttribute("aria-invalid") === "true") validateEmail();
    });

    messageInput.addEventListener("input", () => {
      messageInput.dataset.dirty = "true";
      updateCharCounter();
      if (messageInput.getAttribute("aria-invalid") === "true") {
        validateMessage();
      }
    });

    contactForm.addEventListener("reset", () => {
      hasAttemptedSubmit = false;
      delete nameInput.dataset.dirty;
      delete emailInput.dataset.dirty;
      delete messageInput.dataset.dirty;
      setFieldError(nameInput, "name-error", "");
      setFieldError(emailInput, "email-error", "");
      setFieldError(messageInput, "message-error", "");
      window.setTimeout(updateCharCounter, 0);
    });

    contactForm.addEventListener("submit", (event) => {
      event.preventDefault();
      hasAttemptedSubmit = true;

      const validName = validateName();
      const validEmail = validateEmail();
      const validMessage = validateMessage();

      if (!validName || !validEmail || !validMessage) {
        const firstInvalid = contactForm.querySelector('[aria-invalid="true"]');
        if (firstInvalid) firstInvalid.focus();
        showToast("Please fix the highlighted form fields", "error");
        return;
      }

      const senderName = nameInput.value.trim();
      const senderEmail = emailInput.value.trim();
      const senderMessage = messageInput.value.trim();

      const subject = `Portfolio message from ${senderName}`;
      const body = `Hi Amin,\n\n${senderMessage}\n\n— ${senderName} (${senderEmail})`;
      const mailtoHref = `mailto:theaminak@gmail.com?subject=${encodeURIComponent(
        subject
      )}&body=${encodeURIComponent(body)}`;

      lastDraftPlainText = `To: theaminak@gmail.com\nSubject: ${subject}\n\n${body}`;

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.classList.add("is-loading");
        submitBtn.textContent = "Preparing...";
      }

      window.setTimeout(() => {
        if (mailtoFallbackLink) {
          mailtoFallbackLink.href = mailtoHref;
        }

        contactForm.hidden = true;
        if (formSuccess) formSuccess.hidden = false;

        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.classList.remove("is-loading");
          submitBtn.innerHTML = 'Prepare Email <span aria-hidden="true">&rarr;</span>';
        }

        showToast("Email draft ready to send");
      }, 220);
    });

    if (copyDraftBtn) {
      copyDraftBtn.addEventListener("click", async () => {
        if (!lastDraftPlainText) return;
        try {
          await copyToClipboard(lastDraftPlainText);
          showToast("Formatted message copied to clipboard");
        } catch {
          showToast("Unable to copy message", "error");
        }
      });
    }

    if (newMessageBtn) {
      newMessageBtn.addEventListener("click", () => {
        contactForm.reset();
        contactForm.hidden = false;
        if (formSuccess) formSuccess.hidden = true;
        nameInput.focus();
      });
    }
  }

  /* ========================================================================
     8. Back to Top & Subtle Scroll Reveal
     ======================================================================== */
  const backToTopBtn = document.getElementById("back-to-top");
  if (backToTopBtn) {
    backToTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  const revealItems = Array.from(document.querySelectorAll(".reveal"));
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  if (reducedMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach((el) => el.classList.add("is-visible"));
  } else {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );

    revealItems.forEach((el) => revealObserver.observe(el));
  }
})();
