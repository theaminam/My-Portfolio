(() => {
  "use strict";

  document.documentElement.classList.add("js-enabled");

  /* ========================================================================
     1. Toast Notification System & Reliable Clipboard Helper
     ======================================================================== */
  const toastRegion = document.getElementById("toast-region");
  let activeToastTimer = null;
  let activeToastRemoveTimer = null;

  function clearActiveToast() {
    if (activeToastTimer) {
      window.clearTimeout(activeToastTimer);
      activeToastTimer = null;
    }
    if (activeToastRemoveTimer) {
      window.clearTimeout(activeToastRemoveTimer);
      activeToastRemoveTimer = null;
    }
    if (toastRegion) {
      toastRegion.replaceChildren();
    }
  }

  function showToast(message, variant = "default") {
    if (!toastRegion) return;

    clearActiveToast();

    const toast = document.createElement("button");
    toast.type = "button";
    toast.className = variant === "error" ? "toast toast--error" : "toast";
    toast.setAttribute("role", variant === "error" ? "alert" : "status");
    toast.textContent = message;
    toast.title = "Click to dismiss";
    toast.addEventListener("click", clearActiveToast);
    toastRegion.appendChild(toast);

    activeToastTimer = window.setTimeout(() => {
      activeToastTimer = null;
      toast.classList.add("is-leaving");
      activeToastRemoveTimer = window.setTimeout(() => {
        activeToastRemoveTimer = null;
        if (toast.parentNode) toast.remove();
      }, 180);
    }, 3000);
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }

    const helper = document.createElement("textarea");
    helper.value = text;
    helper.className = "sr-honeypot";
    helper.setAttribute("readonly", "");
    document.body.appendChild(helper);
    helper.select();
    const ok = document.execCommand("copy");
    helper.remove();
    if (!ok) {
      throw new Error("Clipboard copy command failed");
    }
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

  /* ========================================================================
     3. Active Navigation Scroll Spy (with Top/Bottom Edge Accuracy)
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

  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      if (link.dataset.navSection) {
        setActiveNav(link.dataset.navSection);
      }
    });
  });

  if ("IntersectionObserver" in window && sections.length > 0) {
    const navObserver = new IntersectionObserver(
      (entries) => {
        const atBottom =
          window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - 24;
        if (atBottom) {
          setActiveNav(sections[sections.length - 1].id);
          return;
        }
        if (window.scrollY < 80) {
          setActiveNav(sections[0].id);
          return;
        }
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          setActiveNav(visible[0].target.id);
        }
      },
      {
        rootMargin: "-20% 0px -50% 0px",
        threshold: [0.1, 0.35, 0.6],
      }
    );

    sections.forEach((section) => navObserver.observe(section));
  }

  const syncScrollStates = () => {
    if (siteHeader) {
      siteHeader.classList.toggle("is-scrolled", window.scrollY > 10);
    }
    if (sections.length === 0) return;

    if (window.scrollY < 80) {
      setActiveNav(sections[0].id);
    } else if (
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 24
    ) {
      setActiveNav(sections[sections.length - 1].id);
    }
  };
  syncScrollStates();
  window.addEventListener("scroll", syncScrollStates, { passive: true });

  /* ========================================================================
     4. Interactive Code Window (Tabs + Keyboard Nav, Copy, Simulated Run)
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

  const roadmapApi = window.PortfolioRoadmap;
  const primaryFocus = roadmapApi
    ? roadmapApi.ROADMAP.primaryFocus
    : "Node.js";

  const roadmapCodeData = roadmapApi
    ? roadmapApi.buildRoadmapCodeData()
    : {
        raw: `const roadmap = {\n  focus: "Node.js",\n  track: "Backend Development with Node.js",\n  method: "Build, break, improve"\n};`,
        lines: [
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
            { cls: "tok-str", text: '"Node.js"' },
            { text: "," },
          ],
          [
            { text: "  track" },
            { cls: "tok-op", text: ":" },
            { text: " " },
            { cls: "tok-str", text: '"Backend Development with Node.js"' },
            { text: "," },
          ],
          [
            { text: "  method" },
            { cls: "tok-op", text: ":" },
            { text: " " },
            { cls: "tok-str", text: '"Build, break, improve"' },
          ],
          [{ text: "};" }],
        ],
        output: "Focus: Node.js — Backend development learning path active.",
      };

  const CODE_SNIPPETS = {
    developer: {
      raw: `const developer = {\n  name: "Amin",\n  role: "Full-stack developer",\n  focus: "${primaryFocus}",\n  skills: ["HTML", "CSS", "JavaScript"],\n  tools: ["Git", "GitHub"],\n  learning: true\n};`,
      lines: [
        [
          { cls: "tok-kw", text: "const" },
          { text: " developer " },
          { cls: "tok-op", text: "=" },
          { text: " {" },
        ],
        [
          { text: "  name" },
          { cls: "tok-op", text: ":" },
          { text: " " },
          { cls: "tok-str", text: '"Amin"' },
          { text: "," },
        ],
        [
          { text: "  role" },
          { cls: "tok-op", text: ":" },
          { text: " " },
          { cls: "tok-str", text: '"Full-stack developer"' },
          { text: "," },
        ],
        [
          { text: "  focus" },
          { cls: "tok-op", text: ":" },
          { text: " " },
          { cls: "tok-str", text: `"${primaryFocus}"` },
          { text: "," },
        ],
        [
          { text: "  skills" },
          { cls: "tok-op", text: ":" },
          { text: " [" },
          { cls: "tok-str", text: '"HTML"' },
          { text: ", " },
          { cls: "tok-str", text: '"CSS"' },
          { text: ", " },
          { cls: "tok-str", text: '"JavaScript"' },
          { text: "]," },
        ],
        [
          { text: "  tools" },
          { cls: "tok-op", text: ":" },
          { text: " [" },
          { cls: "tok-str", text: '"Git"' },
          { text: ", " },
          { cls: "tok-str", text: '"GitHub"' },
          { text: "]," },
        ],
        [
          { text: "  learning" },
          { cls: "tok-op", text: ":" },
          { text: " " },
          { cls: "tok-bool", text: "true" },
        ],
        [{ text: "};" }],
      ],
      output: `Amin Abbasi — current focus: ${primaryFocus}! Core stack: HTML, CSS, JavaScript, Git, GitHub (learning: true)`,
    },
    roadmap: roadmapCodeData,
  };

  function renderCodeSnippet(targetEl, lines) {
    const fragment = document.createDocumentFragment();
    lines.forEach((tokens, idx) => {
      const lineEl = document.createElement("span");
      lineEl.className = "code-line";

      const lnEl = document.createElement("span");
      lnEl.className = "ln";
      lnEl.textContent = String(idx + 1).padStart(2, "0");
      lineEl.appendChild(lnEl);

      tokens.forEach((tok) => {
        if (tok.cls) {
          const span = document.createElement("span");
          span.className = tok.cls;
          span.textContent = tok.text;
          lineEl.appendChild(span);
        } else {
          lineEl.appendChild(document.createTextNode(tok.text));
        }
      });

      fragment.appendChild(lineEl);
    });
    targetEl.replaceChildren(fragment);
  }

  let activeCodeTab = "developer";
  let copyCodeTimer = null;

  function activateCodeTab(tab, shouldFocus = false) {
    const key = tab.dataset.codeTab;
    if (!CODE_SNIPPETS[key] || !codeDisplay) return;

    activeCodeTab = key;
    renderCodeSnippet(codeDisplay, CODE_SNIPPETS[key].lines);

    codeTabs.forEach((item) => {
      const selected = item === tab;
      item.classList.toggle("is-active", selected);
      item.setAttribute("aria-selected", String(selected));
      item.setAttribute("tabindex", selected ? "0" : "-1");
    });

    if (codePanel) {
      codePanel.setAttribute("aria-labelledby", tab.id);
    }

    if (codeOutput && !codeOutput.hidden && terminalText) {
      terminalText.textContent = CODE_SNIPPETS[key].output;
    }

    if (shouldFocus) {
      tab.focus();
    }
  }

  codeTabs.forEach((tab, index) => {
    tab.setAttribute("tabindex", tab.classList.contains("is-active") ? "0" : "-1");
    tab.addEventListener("click", () => activateCodeTab(tab));
    tab.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        activateCodeTab(codeTabs[(index + 1) % codeTabs.length], true);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        activateCodeTab(
          codeTabs[(index - 1 + codeTabs.length) % codeTabs.length],
          true
        );
      } else if (event.key === "Home") {
        event.preventDefault();
        activateCodeTab(codeTabs[0], true);
      } else if (event.key === "End") {
        event.preventDefault();
        activateCodeTab(codeTabs[codeTabs.length - 1], true);
      }
    });
  });

  if (copyCodeBtn) {
    copyCodeBtn.addEventListener("click", async () => {
      try {
        await copyToClipboard(CODE_SNIPPETS[activeCodeTab].raw);
        if (copyCodeTimer) window.clearTimeout(copyCodeTimer);
        copyCodeBtn.textContent = "Copied!";
        showToast("Code snippet copied to clipboard");
        copyCodeTimer = window.setTimeout(() => {
          copyCodeBtn.textContent = "Copy";
          copyCodeTimer = null;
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
     4b. Synchronized Node.js Focus & Roadmap Panel (Single Source: roadmap.js)
     ======================================================================== */
  if (roadmapApi) {
    const { ROADMAP } = roadmapApi;
    const totalTopics = roadmapApi.getTotalTopicCount();

    document.querySelectorAll("[data-focus-value]").forEach((el) => {
      el.textContent = ROADMAP.primaryFocus;
    });
    document.querySelectorAll("[data-focus-tagline]").forEach((el) => {
      el.textContent = ROADMAP.tagline;
    });
    document.querySelectorAll("[data-focus-summary]").forEach((el) => {
      el.textContent = ROADMAP.summary;
    });

    const phaseCountEl = document.getElementById("roadmap-phase-count");
    const topicCountEl = document.getElementById("roadmap-topic-count");
    if (phaseCountEl) {
      phaseCountEl.textContent = `${ROADMAP.focus.phases.length} Phases`;
    }
    if (topicCountEl) {
      topicCountEl.textContent = `${totalTopics} Topics`;
    }

    const roadmapFiltersEl = document.getElementById("roadmap-filters");
    const roadmapGridEl = document.getElementById("roadmap-phases-grid");

    function renderRoadmapPhases(filterId) {
      if (!roadmapGridEl) return;
      const phases = roadmapApi.getPhases(filterId);
      const frag = document.createDocumentFragment();
      let runningTopicNum = 0;

      // Compute starting topic offset so numbering stays accurate when filtering
      const phaseStartOffsets = {};
      ROADMAP.focus.phases.forEach((p) => {
        phaseStartOffsets[p.id] = runningTopicNum;
        runningTopicNum += p.topics.length;
      });

      phases.forEach((phase) => {
        const card = document.createElement("article");
        card.className = "roadmap-phase-card";
        card.dataset.phaseId = phase.id;

        const head = document.createElement("div");
        head.className = "roadmap-phase-head";

        const titleWrap = document.createElement("div");
        titleWrap.className = "roadmap-phase-title-wrap";

        const orderEl = document.createElement("span");
        orderEl.className = "roadmap-phase-order";
        orderEl.textContent = phase.order;

        const titleEl = document.createElement("h4");
        titleEl.className = "roadmap-phase-title";
        titleEl.textContent = phase.title;

        titleWrap.append(orderEl, titleEl);

        const countEl = document.createElement("span");
        countEl.className = "roadmap-phase-count";
        countEl.textContent = `${phase.topics.length} topics`;

        head.append(titleWrap, countEl);

        const list = document.createElement("ol");
        list.className = "roadmap-topic-list";

        const startIdx = phaseStartOffsets[phase.id] || 0;
        phase.topics.forEach((topic, idx) => {
          const item = document.createElement("li");
          item.className = "roadmap-topic-item";
          item.dataset.topicId = topic.id;

          const numEl = document.createElement("span");
          numEl.className = "roadmap-topic-num";
          numEl.textContent = String(startIdx + idx + 1).padStart(2, "0");

          const body = document.createElement("div");
          body.className = "roadmap-topic-body";

          const tTitle = document.createElement("span");
          tTitle.className = "roadmap-topic-title";
          tTitle.textContent = topic.title;

          const tDetail = document.createElement("span");
          tDetail.className = "roadmap-topic-detail";
          tDetail.textContent = topic.detail;

          body.append(tTitle, tDetail);
          item.append(numEl, body);
          list.appendChild(item);
        });

        card.append(head, list);
        frag.appendChild(card);
      });

      roadmapGridEl.classList.toggle("is-single", phases.length === 1);
      roadmapGridEl.replaceChildren(frag);
    }

    if (roadmapFiltersEl) {
      const filterFrag = document.createDocumentFragment();

      const createFilterPill = (id, label, count, active) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = active ? "filter-pill is-active" : "filter-pill";
        btn.dataset.roadmapPhase = id;
        btn.setAttribute("aria-pressed", String(active));

        const countSpan = document.createElement("span");
        countSpan.className = "pill-count";
        countSpan.textContent = String(count);

        btn.append(document.createTextNode(label + " "), countSpan);
        return btn;
      };

      filterFrag.appendChild(
        createFilterPill("all", "All Phases", totalTopics, true)
      );

      ROADMAP.focus.phases.forEach((phase) => {
        filterFrag.appendChild(
          createFilterPill(
            phase.id,
            `${phase.order} ${phase.title}`,
            phase.topics.length,
            false
          )
        );
      });

      roadmapFiltersEl.replaceChildren(filterFrag);

      roadmapFiltersEl.addEventListener("click", (event) => {
        const pill = event.target.closest("[data-roadmap-phase]");
        if (!pill) return;

        const phaseId = pill.dataset.roadmapPhase;
        roadmapFiltersEl
          .querySelectorAll("[data-roadmap-phase]")
          .forEach((btn) => {
            const active = btn === pill;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-pressed", String(active));
          });

        renderRoadmapPhases(phaseId);
      });
    }

    renderRoadmapPhases("all");
  }

  /* ========================================================================
     5. Project Filters & Accessible Details Modal (with Focus Trap)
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
        "Accessible navigation drawer, project filters, modal dialog, and direct email contact form",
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
  const modalCard = modalBackdrop
    ? modalBackdrop.querySelector(".modal-card")
    : null;
  const modalCloseBtn = document.getElementById("modal-close-btn");
  const modalStatus = document.getElementById("modal-status");
  const modalTitle = document.getElementById("modal-title");
  const modalDesc = document.getElementById("modal-desc");
  const modalHighlights = document.getElementById("modal-highlights");
  const modalTags = document.getElementById("modal-tags");
  const modalLiveLink = document.getElementById("modal-live-link");
  const modalRepoLink = document.getElementById("modal-repo-link");

  let lastFocusedTrigger = null;
  const backgroundLandmarks = [
    document.querySelector(".site-header"),
    document.getElementById("main-content"),
    document.querySelector(".site-footer"),
  ].filter(Boolean);

  function setBackgroundInert(isInert) {
    backgroundLandmarks.forEach((el) => {
      if ("inert" in el) {
        el.inert = isInert;
      }
      if (isInert) {
        el.setAttribute("aria-hidden", "true");
      } else {
        el.removeAttribute("aria-hidden");
      }
    });
  }

  function getFocusableElements(container) {
    if (!container) return [];
    return Array.from(
      container.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => !el.hidden && el.offsetParent !== null);
  }

  function openProjectModal(projectId, triggerEl) {
    const data = PROJECT_DETAILS[projectId];
    if (!data || !modalBackdrop) return;

    setMenuOpen(false);
    lastFocusedTrigger = triggerEl || document.activeElement;

    modalStatus.textContent = data.status;
    modalTitle.textContent = data.title;
    modalDesc.textContent = data.description;

    modalHighlights.replaceChildren(
      ...data.highlights.map((item) => {
        const li = document.createElement("li");
        li.textContent = item;
        return li;
      })
    );

    modalTags.replaceChildren(
      ...data.tags.map((tagText) => {
        const li = document.createElement("li");
        li.className = "tag";
        li.textContent = tagText;
        return li;
      })
    );

    modalLiveLink.href = data.liveUrl;
    modalRepoLink.href = data.repoUrl;

    modalBackdrop.hidden = false;
    document.body.classList.add("is-modal-open");
    setBackgroundInert(true);
    if (modalCloseBtn) modalCloseBtn.focus();
  }

  function closeProjectModal() {
    if (!modalBackdrop || modalBackdrop.hidden) return;
    modalBackdrop.hidden = true;
    document.body.classList.remove("is-modal-open");
    setBackgroundInert(false);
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
      if (modalBackdrop.hidden) return;

      if (event.key === "Escape") {
        closeProjectModal();
        return;
      }

      if (event.key === "Tab" && modalCard) {
        const focusables = getFocusableElements(modalCard);
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey) {
          if (
            document.activeElement === first ||
            !modalCard.contains(document.activeElement)
          ) {
            event.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !modalCard.contains(document.activeElement)
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  }

  /* ========================================================================
     6. Copy Email Button (Race-Safe)
     ======================================================================== */
  const copyEmailBtn = document.getElementById("copy-email-btn");
  let copyEmailTimer = null;

  if (copyEmailBtn) {
    copyEmailBtn.addEventListener("click", async () => {
      const email = copyEmailBtn.dataset.copyValue || "theaminak@gmail.com";
      try {
        await copyToClipboard(email);
        if (copyEmailTimer) window.clearTimeout(copyEmailTimer);
        copyEmailBtn.textContent = "Copied!";
        showToast("Copied " + email);
        copyEmailTimer = window.setTimeout(() => {
          copyEmailBtn.textContent = "Copy";
          copyEmailTimer = null;
        }, 1800);
      } catch {
        showToast("Could not copy email address", "error");
      }
    });
  }

  /* ========================================================================
     7. Direct Email Contact Form (AJAX Delivery + Validation + Fallbacks)
     ======================================================================== */
  const contactForm = document.getElementById("contact-form");
  const nameInput = document.getElementById("contact-name");
  const emailInput = document.getElementById("contact-email");
  const messageInput = document.getElementById("contact-message");
  const honeyInput = document.getElementById("contact-honey");
  const messageCount = document.getElementById("message-count");
  const submitBtn = document.getElementById("form-submit-btn");
  const resetBtn = document.getElementById("form-reset-btn");
  const formStatusNote = document.getElementById("form-status-note");
  const formErrorPanel = document.getElementById("form-error");
  const formErrorBadge = document.getElementById("form-error-badge");
  const formErrorMessage = document.getElementById("form-error-message");
  const retrySendBtn = document.getElementById("retry-send-btn");
  const formSuccess = document.getElementById("form-success");
  const formSuccessDetail = document.getElementById("form-success-detail");
  const mailtoFallbackLink = document.getElementById("mailto-fallback-link");
  const copyDraftBtn = document.getElementById("copy-draft-btn");
  const newMessageBtn = document.getElementById("new-message-btn");

  const emailApi = window.PortfolioEmail;

  if (contactForm && nameInput && emailInput && messageInput) {
    const defaultRecipient =
      contactForm.dataset.recipientEmail || "theaminak@gmail.com";

    const emailSender = emailApi
      ? emailApi.createEmailSender({
          provider: contactForm.dataset.emailProvider || "auto",
          endpoint:
            contactForm.dataset.emailEndpoint ||
            emailApi.DEFAULT_EMAIL_CONFIG.endpoint,
          recipient: defaultRecipient,
          accessKey: contactForm.dataset.emailAccessKey || "",
          requestFormat: contactForm.dataset.emailFormat || "form",
        })
      : null;

    let lastDraftPlainText = "";
    let hasAttemptedSubmit = false;
    let slowNoticeTimer = null;
    let suppressBlurValidation = false;
    let suppressBlurTimer = null;

    function clearBlurSuppression() {
      suppressBlurValidation = false;
      if (suppressBlurTimer) {
        window.clearTimeout(suppressBlurTimer);
        suppressBlurTimer = null;
      }
    }

    [resetBtn, submitBtn].forEach((actionBtn) => {
      if (!actionBtn) return;
      actionBtn.addEventListener("pointerdown", () => {
        suppressBlurValidation = true;
        if (suppressBlurTimer) window.clearTimeout(suppressBlurTimer);
        suppressBlurTimer = window.setTimeout(clearBlurSuppression, 800);
      });
      actionBtn.addEventListener("pointerup", () => {
        window.setTimeout(clearBlurSuppression, 0);
      });
      actionBtn.addEventListener("pointercancel", clearBlurSuppression);
    });

    function shouldSkipBlur(event) {
      if (suppressBlurValidation) return true;
      const next = event && event.relatedTarget;
      return Boolean(next && (next === resetBtn || next === submitBtn));
    }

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

    function clearDeliveryError() {
      if (formErrorPanel) {
        formErrorPanel.hidden = true;
        formErrorPanel.classList.remove("form-error-panel--info");
      }
    }

    function showDeliveryError(result) {
      const isInfoNotice =
        result.code === "DUPLICATE_SUBMISSION" ||
        result.code === "ACTIVATION_REQUIRED" ||
        result.code === "FILE_PROTOCOL" ||
        result.code === "WEB_SERVER_REQUIRED";

      if (formErrorBadge) {
        formErrorBadge.textContent = result.badge || "DELIVERY FAILED";
      }
      if (formErrorMessage) {
        formErrorMessage.textContent =
          result.message || "We could not deliver your message right now.";
      }
      if (mailtoFallbackLink && result.mailtoHref) {
        mailtoFallbackLink.href = result.mailtoHref;
      }
      if (result.plainDraft) {
        lastDraftPlainText = result.plainDraft;
      }
      if (retrySendBtn) {
        retrySendBtn.hidden = result.retryable === false;
      }
      if (formErrorPanel) {
        formErrorPanel.classList.toggle("form-error-panel--info", isInfoNotice);
        formErrorPanel.hidden = false;
      }
    }

    function setFormLoading(loading) {
      if (slowNoticeTimer) {
        window.clearTimeout(slowNoticeTimer);
        slowNoticeTimer = null;
      }
      if (formStatusNote) {
        formStatusNote.hidden = true;
      }

      contactForm.setAttribute("aria-busy", String(loading));
      nameInput.disabled = loading;
      emailInput.disabled = loading;
      messageInput.disabled = loading;
      if (resetBtn) resetBtn.disabled = loading;
      if (retrySendBtn) retrySendBtn.disabled = loading;

      if (submitBtn) {
        submitBtn.disabled = loading;
        submitBtn.classList.toggle("is-loading", loading);
        if (loading) {
          submitBtn.textContent = "Sending...";
          slowNoticeTimer = window.setTimeout(() => {
            if (emailSender && emailSender.isBusy()) {
              submitBtn.textContent = "Still sending...";
              if (formStatusNote) formStatusNote.hidden = false;
            }
          }, 4000);
        } else {
          const arrow = document.createElement("span");
          arrow.setAttribute("aria-hidden", "true");
          arrow.textContent = "\u2192";
          submitBtn.replaceChildren(
            document.createTextNode("Send Message "),
            arrow
          );
        }
      }
    }

    function validateSingleField(fieldName) {
      if (!emailApi) {
        if (fieldName === "name") {
          const msg = nameInput.value.trim().length < 2 ? "Please enter your name." : "";
          setFieldError(nameInput, "name-error", msg);
          return !msg;
        }
        if (fieldName === "email") {
          const val = emailInput.value.trim();
          const msg = !val || !val.includes("@") ? "Please enter a valid email address." : "";
          setFieldError(emailInput, "email-error", msg);
          return !msg;
        }
        if (fieldName === "message") {
          const msg = messageInput.value.trim().length < 10 ? "Message should be at least 10 characters." : "";
          setFieldError(messageInput, "message-error", msg);
          return !msg;
        }
        return true;
      }

      if (fieldName === "name") {
        const msg = emailApi.validateNameValue(nameInput.value);
        setFieldError(nameInput, "name-error", msg);
        return !msg;
      }
      if (fieldName === "email") {
        const msg = emailApi.validateEmailValue(emailInput.value);
        setFieldError(emailInput, "email-error", msg);
        return !msg;
      }
      if (fieldName === "message") {
        const msg = emailApi.validateMessageValue(messageInput.value);
        setFieldError(messageInput, "message-error", msg);
        return !msg;
      }
      return true;
    }

    function updateCharCounter(overrideLen) {
      if (!messageCount) return;
      const len =
        typeof overrideLen === "number"
          ? overrideLen
          : messageInput.value.replace(/\r\n/g, "\n").length;
      messageCount.textContent = `${len} / 500`;
      messageCount.classList.toggle("is-near-limit", len >= 450);
    }

    // Sync counter immediately on load and browser bfcache restore
    updateCharCounter();
    window.addEventListener("pageshow", () => updateCharCounter());

    nameInput.addEventListener("blur", (event) => {
      if (shouldSkipBlur(event)) return;
      if (hasAttemptedSubmit || nameInput.dataset.dirty === "true") {
        validateSingleField("name");
      }
    });

    emailInput.addEventListener("blur", (event) => {
      if (shouldSkipBlur(event)) return;
      if (hasAttemptedSubmit || emailInput.dataset.dirty === "true") {
        validateSingleField("email");
      }
    });

    messageInput.addEventListener("blur", (event) => {
      if (shouldSkipBlur(event)) return;
      if (hasAttemptedSubmit || messageInput.dataset.dirty === "true") {
        validateSingleField("message");
      }
    });

    nameInput.addEventListener("input", () => {
      nameInput.dataset.dirty = "true";
      clearDeliveryError();
      if (nameInput.getAttribute("aria-invalid") === "true") {
        validateSingleField("name");
      }
    });

    emailInput.addEventListener("input", () => {
      emailInput.dataset.dirty = "true";
      clearDeliveryError();
      if (emailInput.getAttribute("aria-invalid") === "true") {
        validateSingleField("email");
      }
    });

    messageInput.addEventListener("input", () => {
      messageInput.dataset.dirty = "true";
      clearDeliveryError();
      updateCharCounter();
      if (messageInput.getAttribute("aria-invalid") === "true") {
        validateSingleField("message");
      }
    });

    messageInput.addEventListener("change", () => updateCharCounter());

    contactForm.addEventListener("reset", (event) => {
      if (emailSender && emailSender.isBusy()) {
        event.preventDefault();
        return;
      }
      hasAttemptedSubmit = false;
      lastDraftPlainText = "";
      delete nameInput.dataset.dirty;
      delete emailInput.dataset.dirty;
      delete messageInput.dataset.dirty;
      setFieldError(nameInput, "name-error", "");
      setFieldError(emailInput, "email-error", "");
      setFieldError(messageInput, "message-error", "");
      if (mailtoFallbackLink) {
        mailtoFallbackLink.href = `mailto:${defaultRecipient}`;
      }
      clearDeliveryError();
      updateCharCounter(0);
    });

    async function handleSend() {
      if (emailSender && emailSender.isBusy()) return;

      hasAttemptedSubmit = true;
      clearDeliveryError();

      const validName = validateSingleField("name");
      const validEmail = validateSingleField("email");
      const validMessage = validateSingleField("message");

      if (!validName || !validEmail || !validMessage) {
        const firstInvalid = contactForm.querySelector('[aria-invalid="true"]');
        if (firstInvalid) firstInvalid.focus();
        showToast("Please fix the highlighted form fields", "error");
        return;
      }

      if (!emailSender) {
        const senderName = nameInput.value.trim();
        const senderEmail = emailInput.value.trim();
        const senderMessage = messageInput.value.trim();
        const subject = `Portfolio message from ${senderName}`;
        const body = `Hi Amin,\n\n${senderMessage}\n\n— ${senderName} (${senderEmail})`;
        showDeliveryError({
          code: "UNAVAILABLE",
          badge: "UNAVAILABLE",
          retryable: false,
          message:
            "Direct email service failed to load. Use the email app or copy fallback below.",
          mailtoHref: `mailto:${defaultRecipient}?subject=${encodeURIComponent(
            subject
          )}&body=${encodeURIComponent(body)}`,
          plainDraft: `To: ${defaultRecipient}\nSubject: ${subject}\n\n${body}`,
        });
        showToast("Email service unavailable — fallback ready", "error");
        return;
      }

      setFormLoading(true);
      let result;

      try {
        result = await emailSender.send({
          name: nameInput.value,
          email: emailInput.value,
          message: messageInput.value,
          honey: honeyInput ? honeyInput.value : "",
        });
      } finally {
        setFormLoading(false);
      }

      if (result.ok) {
        const senderEmail = emailInput.value.trim();
        if (formSuccessDetail) {
          formSuccessDetail.textContent = `Your message was sent successfully. I'll get back to you at ${senderEmail}.`;
        }
        contactForm.hidden = true;
        if (formSuccess) {
          formSuccess.hidden = false;
          formSuccess.focus();
        }
        showToast("Message sent successfully!");
        return;
      }

      if (result.code === "VALIDATION_ERROR" && result.errors) {
        setFieldError(nameInput, "name-error", result.errors.name);
        setFieldError(emailInput, "email-error", result.errors.email);
        setFieldError(messageInput, "message-error", result.errors.message);
        showToast(result.message, "error");
        return;
      }

      // Honest error reporting — never show success when delivery failed
      if (
        result.code !== "DUPLICATE_SUBMISSION" &&
        result.code !== "IN_FLIGHT" &&
        result.code !== "SPAM_BLOCKED"
      ) {
        const statusPart = result.status ? `, HTTP ${result.status}` : "";
        const providerPart = result.provider
          ? `, provider=${result.provider}`
          : "";
        const hostPart = result.endpointHost
          ? `, host=${result.endpointHost}`
          : "";
        console.error(
          `[ContactForm] Delivery failed (${result.code}${statusPart}${providerPart}${hostPart})`
        );
      }
      showDeliveryError(result);
      showToast(
        result.code === "DUPLICATE_SUBMISSION"
          ? "Message was already sent recently"
          : result.code === "ACTIVATION_REQUIRED"
            ? "Owner activation pending — fallback ready"
            : result.code === "TIMEOUT"
              ? "Email service timed out — fallback ready"
              : result.code === "NETWORK_ERROR"
                ? "Could not reach email service — fallback ready"
                : "Failed to send message — fallback options ready",
        "error"
      );
    }

    contactForm.addEventListener("submit", (event) => {
      event.preventDefault();
      handleSend();
    });

    if (retrySendBtn) {
      retrySendBtn.addEventListener("click", () => {
        handleSend();
      });
    }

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
     8. Back to Top, Off-Screen Ticker Pause & Reliable Scroll Reveal
     ======================================================================== */
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const backToTopBtn = document.getElementById("back-to-top");
  if (backToTopBtn) {
    backToTopBtn.addEventListener("click", () => {
      window.scrollTo({
        top: 0,
        behavior: reducedMotion ? "auto" : "smooth",
      });
    });
  }

  const tickerBand = document.querySelector(".ticker-band");
  if (tickerBand && !reducedMotion && "IntersectionObserver" in window) {
    const tickerObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          tickerBand.classList.toggle("is-paused", !entry.isIntersecting);
        });
      },
      { threshold: 0 }
    );
    tickerObserver.observe(tickerBand);
  }

  const revealItems = Array.from(document.querySelectorAll(".reveal"));

  function revealRemainingAtBottom() {
    if (
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 40
    ) {
      revealItems.forEach((el) => el.classList.add("is-visible"));
    }
  }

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
      { rootMargin: "0px 0px 40px 0px", threshold: 0.01 }
    );

    revealItems.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight + 40) {
        el.classList.add("is-visible");
      } else {
        revealObserver.observe(el);
      }
    });

    window.addEventListener("scroll", revealRemainingAtBottom, {
      passive: true,
    });
  }
})();
